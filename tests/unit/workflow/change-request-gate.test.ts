import { generateKeyPairSync, sign } from "node:crypto";
import { chmodSync, mkdtempSync, renameSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyActiveWriteSet } from "../../../src/workflow/active-work-ledger.js";
import {
  approvalReceiptPayload,
  changeRequestApprovalDigest,
  ChangeRequestGate,
  GitCliEvidenceProvider,
  type ApprovalAuthority,
  type ApprovalReceipt,
  type ApprovalTrust,
  type ChangeRequest,
  type ChangeRequestInput,
  type GitEvidence,
  type GitEvidenceProvider,
} from "../../../src/workflow/change-request-gate.js";

const BASE = "1".repeat(40);
const OTHER_BASE = "2".repeat(40);
const COMMIT = "3".repeat(40);
const OTHER_COMMIT = "4".repeat(40);
const DIFF = "a".repeat(64);
const OTHER_DIFF = "b".repeat(64);
const LIAM_KEYS = generateKeyPairSync("ed25519");
const NIKA_KEYS = generateKeyPairSync("ed25519");
const REVOKED = new Set<string>();

beforeEach(() => REVOKED.clear());

function trust(overrides: Partial<ApprovalTrust> = {}): ApprovalTrust {
  return {
    liam: {
      authority: "liam-authenticated-user-channel",
      keyId: "liam-key-v1",
      publicKey: LIAM_KEYS.publicKey.export({ type: "spki", format: "pem" }).toString(),
    },
    nika: {
      authority: "nika-authenticated-review-service",
      keyId: "nika-key-v1",
      publicKey: NIKA_KEYS.publicKey.export({ type: "spki", format: "pem" }).toString(),
    },
    isReceiptRevoked: (receiptId) => REVOKED.has(receiptId),
    ...overrides,
  };
}

class FakeGitEvidence implements GitEvidenceProvider {
  worktreeDigest = DIFF;
  worktreeBytes = 123;
  worktreePaths = ["src/feature.ts"];
  commitDigests = new Map<string, string>();
  commitBytes = new Map<string, number>();
  commitPaths = new Map<string, string[]>();

  captureWorktree(baseSha: string): GitEvidence {
    return { kind: "worktree", baseSha, diffSha256: this.worktreeDigest, byteLength: this.worktreeBytes, changedPaths: [...this.worktreePaths] };
  }

  captureCommit(baseSha: string, commitSha: string): GitEvidence {
    return {
      kind: "commit",
      baseSha,
      commitSha,
      diffSha256: this.commitDigests.get(commitSha) ?? this.worktreeDigest,
      byteLength: this.commitBytes.get(commitSha) ?? this.worktreeBytes,
      changedPaths: [...(this.commitPaths.get(commitSha) ?? this.worktreePaths)],
    };
  }
}

function input(overrides: Partial<ChangeRequestInput> = {}): ChangeRequestInput {
  return {
    actorIdentity: "ali-dev",
    baseSha: BASE,
    filePaths: ["src/feature.ts"],
    semanticWriteSet: emptyActiveWriteSet({ filesAndModules: ["src/feature.ts"], apiAndEventContracts: ["event:created"] }),
    dependencies: ["CR-prerequisite"],
    tests: ["vitest-12-pass", "tsc-pass"],
    risk: "medium",
    ...overrides,
  };
}

function receipt(identity: "liam" | "nika", request: ChangeRequest, overrides: Partial<ApprovalReceipt> = {}): ApprovalReceipt {
  const authority: ApprovalAuthority = identity === "liam" ? "liam-authenticated-user-channel" : "nika-authenticated-review-service";
  const unsigned: Omit<ApprovalReceipt, "signature"> = {
    receiptId: `${identity}-receipt-1`,
    authority,
    keyId: identity === "liam" ? "liam-key-v1" : "nika-key-v1",
    action: "authorize_change_request",
    requestId: request.requestId,
    requestRevision: request.revision,
    requestDigest: changeRequestApprovalDigest(request),
    baseSha: request.baseSha,
    diffSha256: request.diffSha256,
    approvedAt: 100,
    expiresAt: 200,
    nonce: `${identity}-nonce-1`,
    ...(identity === "nika" ? { technicalPass: true } : {}),
    ...overrides,
  };
  const privateKey = identity === "liam" ? LIAM_KEYS.privateKey : NIKA_KEYS.privateKey;
  return { ...unsigned, signature: sign(null, Buffer.from(approvalReceiptPayload(unsigned)), privateKey).toString("base64url") };
}

function approved(now = 100) {
  const notify = vi.fn();
  const git = new FakeGitEvidence();
  const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", notify, trust(), git, () => now);
  const request = gate.runPreCommitChangeRequestCommand(input(), 0);
  gate.bindDualApproval(request.requestId, 1, receipt("liam", request), receipt("nika", request));
  return { gate, git, notify, request };
}

describe("change request gate", () => {
  it("01 mandatory command captures exact change and immediately notifies Nika", () => {
    const notify = vi.fn();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", notify, trust(), new FakeGitEvidence(), () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    expect(request).toMatchObject({ actorIdentity: "ali-dev", baseSha: BASE, diffSha256: DIFF, risk: "medium", revision: 1 });
    expect(request.requestId).toMatch(/^CR-[0-9a-f]{24}$/);
    expect(gate.snapshot()).toMatchObject({ revision: 1, requests: [{ requestId: request.requestId }], notifications: [{ requestId: request.requestId }] });
    expect(notify).toHaveBeenCalledOnce();
  });

  it.each([
    [{ actorIdentity: "bad actor" }, /GitHub-safe/],
    [{ baseSha: "short" }, /base SHA/],
    [{ filePaths: ["../escape"] }, /file paths/],
    [{ tests: [] }, /test receipts/],
    [{ semanticWriteSet: emptyActiveWriteSet() }, /semantic write-set/],
  ])("02 rejects malformed or incomplete mandatory command %#", (overrides, error) => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    expect(() => gate.runPreCommitChangeRequestCommand(input(overrides), 0)).toThrow(error);
  });

  it("03 compare-and-swap rejects concurrent stale request writer", () => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    gate.runPreCommitChangeRequestCommand(input(), 0);
    expect(() => gate.runPreCommitChangeRequestCommand(input({ actorIdentity: "other-dev" }), 0)).toThrow(/stale change-request revision/);
    expect(gate.snapshot().requests).toHaveLength(1);
  });

  it("04 dual approval binds exact request base and diff", () => {
    const { gate, request } = approved();
    expect(gate.snapshot().approvals[0]).toMatchObject({ requestId: request.requestId, baseSha: BASE, diffSha256: DIFF });
  });

  it.each([
    ["wrong request", (request: ChangeRequest) => receipt("liam", request, { requestId: "CR-wrong" }), /another request/],
    ["wrong base", (request: ChangeRequest) => receipt("liam", request, { baseSha: OTHER_BASE }), /another base/],
    ["wrong diff", (request: ChangeRequest) => receipt("liam", request, { diffSha256: OTHER_DIFF }), /another diff/],
    ["missing technical pass", (request: ChangeRequest) => receipt("nika", request, { technicalPass: false }), /technical PASS/],
    ["expired", (request: ChangeRequest) => receipt("liam", request, { expiresAt: 100 }), /stale or expired/],
  ])("05 dual approval rejects %s", (_label, malicious, error) => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    const liam = _label === "missing technical pass" ? receipt("liam", request) : malicious(request);
    const nika = _label === "missing technical pass" ? malicious(request) : receipt("nika", request);
    expect(() => gate.bindDualApproval(request.requestId, 1, liam, nika)).toThrow(error);
  });

  it("06 commit wrapper denies absent approval", () => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    expect(() => gate.authorizeCommit(commit(request.requestId), 1)).toThrow(/Liam approval plus Nika technical PASS/);
  });

  it("07 commit wrapper denies stale approval", () => {
    const { gate, request } = approved(100);
    expect(() => gate.authorizeCommit(commit(request.requestId, { now: 201 }), 2)).toThrow(/stale or expired/);
  });

  it.each([
    [{ baseSha: OTHER_BASE }, /base does not match/],
    [{ filePaths: ["src/other.ts"] }, /files do not match/],
  ])("08 commit wrapper denies mismatched approved bytes %#", (overrides, error) => {
    const { gate, request } = approved();
    expect(() => gate.authorizeCommit(commit(request.requestId, overrides), 2)).toThrow(error);
  });

  it("09 exact dual-approved commit registers once", () => {
    const { gate, request } = approved();
    expect(gate.authorizeCommit(commit(request.requestId), 2)).toMatchObject({ requestId: request.requestId, commitSha: COMMIT });
    expect(gate.snapshot().revision).toBe(3);
  });

  it("10 approval replay across a second commit is denied", () => {
    const { gate, request } = approved();
    gate.authorizeCommit(commit(request.requestId), 2);
    expect(() => gate.authorizeCommit(commit(request.requestId, { commitSha: OTHER_COMMIT }), 3)).toThrow(/replay/);
  });

  it.each(["branch_create", "push", "pull_request", "force_push"] as const)("11 GitHub webhook %s immediately notifies Nika", (event) => {
    const notify = vi.fn();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", notify, trust(), new FakeGitEvidence(), () => 100);
    const notification = gate.handleGithubWebhook(event, "ali-dev", "feature/change", COMMIT);
    expect(notification).toMatchObject({ event, actorIdentity: "ali-dev", headSha: COMMIT });
    expect(notify).toHaveBeenCalledWith(notification);
  });

  it("12 offline raw commit is honestly unobserved but unpushable", () => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    expect(gate.snapshot().commits).toEqual([]);
    expect(() => gate.authorizePush(COMMIT)).toThrow(/offline raw commit is unregistered and unpushable/);
  });

  it("13 CI denies unregistered commit", () => {
    const { gate, request } = approved();
    expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/unregistered commit/);
  });

  it("14 CI denies actual commit bytes changed after approval", () => {
    const { gate, git, request } = registered();
    git.commitDigests.set(COMMIT, OTHER_DIFF);
    expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/actual Git bytes/);
  });

  it("15 CI denies stale base", () => {
    const { gate, request } = registered();
    expect(() => gate.ciPreflight(ci(request.requestId, { currentMainSha: OTHER_BASE }))).toThrow(/base is stale/);
  });

  it("16 CI denies changed semantic write-set", () => {
    const { gate, request } = registered();
    expect(() => gate.ciPreflight(ci(request.requestId, { semanticWriteSet: emptyActiveWriteSet({ filesAndModules: ["src/other.ts"] }) }))).toThrow(/write-set changed/);
  });

  it("17 CI denies overlapping concurrent request", () => {
    const { gate, git, request } = registered();
    git.worktreeDigest = OTHER_DIFF;
    git.worktreePaths = ["src/other.ts"];
    const second = gate.runPreCommitChangeRequestCommand(input({
      actorIdentity: "nika-agent",
      filePaths: ["src/other.ts"],
      semanticWriteSet: emptyActiveWriteSet({
        filesAndModules: ["src/other.ts"],
        apiAndEventContracts: ["event:created"],
      }),
    }), 3);
    expect(second.semanticWriteSet.filesAndModules).not.toContain("src/feature.ts");
    expect(second.semanticWriteSet.apiAndEventContracts).toContain("event:created");
    expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/semantic overlap/);
  });

  it("17b CI permits distinct files with disjoint non-file semantics", () => {
    const { gate, git, request } = registered();
    git.worktreeDigest = OTHER_DIFF;
    git.worktreePaths = ["src/other.ts"];
    const second = gate.runPreCommitChangeRequestCommand(input({
      actorIdentity: "nika-agent",
      filePaths: ["src/other.ts"],
      semanticWriteSet: emptyActiveWriteSet({
        filesAndModules: ["src/other.ts"],
        apiAndEventContracts: ["event:other"],
      }),
    }), 3);
    expect(second.semanticWriteSet.apiAndEventContracts).not.toContain("event:created");
    expect(() => gate.ciPreflight(ci(request.requestId))).not.toThrow();
  });

  it("18 CI denies missing or stale dual approval", () => {
    const git = new FakeGitEvidence();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), git, () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/unregistered commit/);
    const ready = registered();
    expect(() => ready.gate.ciPreflight(ci(ready.request.requestId, { now: 201 }))).toThrow(/stale or expired/);
  });

  it("19 CI and push deny force-push even for registered commit", () => {
    const { gate, request } = registered();
    gate.handleGithubWebhook("force_push", "ali-dev", "feature/change", COMMIT);
    expect(() => gate.ciPreflight(ci(request.requestId, { forcePush: true }))).toThrow(/force-push denied/);
  });

  it("20 exact registered commit passes CI and push preflight", () => {
    const { gate, request } = registered();
    expect(gate.ciPreflight(ci(request.requestId))).toMatchObject({ commitSha: COMMIT });
    expect(gate.authorizePush(COMMIT)).toMatchObject({ requestId: request.requestId });
  });

  it("21 malicious secrets, PII, and internal paths never enter the durable ledger", () => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    for (const malicious of ["/root/private.ts", ".env", "user@example.com"]) {
      expect(() => gate.runPreCommitChangeRequestCommand(input({ filePaths: [malicious] }), 0)).toThrow();
    }
    expect(gate.snapshot().requests).toEqual([]);
  });

  it("22 forged Liam and Nika receipts fail before commit registration", () => {
    const attacker = generateKeyPairSync("ed25519");
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input({ actorIdentity: "malicious-dev" }), 0);
    const forge = (identity: "liam" | "nika") => {
      const legitimate = receipt(identity, request);
      const { signature: _signature, ...payload } = legitimate;
      return { ...payload, signature: sign(null, Buffer.from(approvalReceiptPayload(payload)), attacker.privateKey).toString("base64url") };
    };
    expect(() => gate.bindDualApproval(request.requestId, 1, forge("liam"), forge("nika"))).toThrow(/authentication failed/);
    expect(gate.snapshot()).toMatchObject({ approvals: [], commits: [] });
    expect(() => gate.authorizeCommit(commit(request.requestId), 1)).toThrow(/Liam approval plus Nika technical PASS/);
    expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/unregistered commit/);
    expect(() => gate.authorizePush(COMMIT)).toThrow(/unregistered and unpushable/);
  });

  it("23 authenticated receipts reject cross-action and approval-before-latest-edit races", () => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    const crossAction = receipt("liam", request, { action: "merge_main" as ApprovalReceipt["action"] });
    expect(() => gate.bindDualApproval(request.requestId, 1, crossAction, receipt("nika", request))).toThrow(/another action/);
    const oldRevision = receipt("liam", request, { requestRevision: request.revision - 1, approvedAt: request.createdAt - 1 });
    expect(() => gate.bindDualApproval(request.requestId, 1, oldRevision, receipt("nika", request))).toThrow(/predates latest request edit/);
    expect(gate.snapshot().approvals).toEqual([]);
  });

  it("24 revoked receipts fail both at binding and after a previously valid binding", () => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    REVOKED.add("liam-receipt-1");
    expect(() => gate.bindDualApproval(request.requestId, 1, receipt("liam", request), receipt("nika", request))).toThrow(/revoked/);
    REVOKED.clear();
    gate.bindDualApproval(request.requestId, 1, receipt("liam", request), receipt("nika", request));
    REVOKED.add("nika-receipt-1");
    expect(() => gate.authorizeCommit(commit(request.requestId), 2)).toThrow(/revoked/);
    expect(gate.snapshot().commits).toEqual([]);
  });

  it("25 system receipt IDs cannot be replayed for a later request", () => {
    const git = new FakeGitEvidence();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), git, () => 100);
    const first = gate.runPreCommitChangeRequestCommand(input(), 0);
    gate.bindDualApproval(first.requestId, 1, receipt("liam", first), receipt("nika", first));
    git.worktreeDigest = OTHER_DIFF;
    git.worktreePaths = ["src/second.ts"];
    const second = gate.runPreCommitChangeRequestCommand(input({
      filePaths: ["src/second.ts"],
      semanticWriteSet: emptyActiveWriteSet({ filesAndModules: ["src/second.ts"] }),
    }), 2);
    expect(() => gate.bindDualApproval(second.requestId, 3, receipt("liam", second), receipt("nika", second))).toThrow(/receipt replay/);
    expect(gate.snapshot().approvals).toHaveLength(1);
  });

  it("26 caller or stale environment diff claims never override computed Git bytes", () => {
    const git = new FakeGitEvidence();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), git, () => 100);
    const staleEnvironment = { ...input(), diffSha256: OTHER_DIFF } as ChangeRequestInput;
    const request = gate.runPreCommitChangeRequestCommand(staleEnvironment, 0);
    expect(request.diffSha256).toBe(DIFF);
    expect(request).not.toMatchObject({ diffSha256: OTHER_DIFF });
  });

  it("27 post-request mutation fails before dual approval binds", () => {
    const git = new FakeGitEvidence();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), git, () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    git.worktreeDigest = OTHER_DIFF;
    expect(() => gate.bindDualApproval(request.requestId, 1, receipt("liam", request), receipt("nika", request))).toThrow(/actual Git bytes/);
    expect(gate.snapshot().approvals).toEqual([]);
  });

  it("28 commit registration rejects commit-vs-approved-worktree mismatch", () => {
    const { gate, git, request } = approved();
    git.commitDigests.set(COMMIT, OTHER_DIFF);
    expect(() => gate.authorizeCommit(commit(request.requestId), 2)).toThrow(/actual Git bytes/);
    expect(gate.snapshot().commits).toEqual([]);
  });

  it("29 CI and push independently re-hash the registered commit", () => {
    const { gate, git, request } = registered();
    git.commitDigests.set(COMMIT, OTHER_DIFF);
    expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/actual Git bytes/);
    expect(() => gate.authorizePush(COMMIT)).toThrow(/actual Git bytes/);
  });

  it("30 real Git evidence is binary-safe and rename/mode/deletion/untracked aware", () => {
    const repository = mkdtempSync(join(tmpdir(), "change-request-git-evidence-"));
    const git = (...args: string[]) => execFileSync("git", args, { cwd: repository, stdio: "pipe" }).toString().trim();
    try {
      git("init", "-q", "-b", "main");
      git("config", "user.email", "fixture@example.invalid");
      git("config", "user.name", "fixture");
      writeFileSync(join(repository, "tracked.txt"), "tracked\n");
      writeFileSync(join(repository, "rename.txt"), "rename\n");
      writeFileSync(join(repository, "delete.txt"), "delete\n");
      writeFileSync(join(repository, "mode.sh"), "#!/bin/sh\nexit 0\n");
      git("add", "-A");
      git("commit", "-q", "-m", "base");
      const base = git("rev-parse", "HEAD");
      const provider = new GitCliEvidenceProvider(repository);
      const clean = provider.captureWorktree(base);
      expect(clean.changedPaths).toEqual([]);

      writeFileSync(join(repository, "untracked.txt"), "new\n");
      expect(provider.captureWorktree(base)).toMatchObject({ changedPaths: ["untracked.txt"] });
      unlinkSync(join(repository, "untracked.txt"));

      writeFileSync(join(repository, "binary.bin"), Buffer.from([0, 255, 1, 254]));
      expect(provider.captureWorktree(base)).toMatchObject({ changedPaths: ["binary.bin"] });
      unlinkSync(join(repository, "binary.bin"));

      renameSync(join(repository, "rename.txt"), join(repository, "renamed.txt"));
      expect(provider.captureWorktree(base)).toMatchObject({ changedPaths: ["rename.txt", "renamed.txt"] });
      renameSync(join(repository, "renamed.txt"), join(repository, "rename.txt"));

      chmodSync(join(repository, "mode.sh"), 0o755);
      expect(provider.captureWorktree(base)).toMatchObject({ changedPaths: ["mode.sh"] });
      chmodSync(join(repository, "mode.sh"), 0o644);

      unlinkSync(join(repository, "delete.txt"));
      expect(provider.captureWorktree(base)).toMatchObject({ changedPaths: ["delete.txt"] });
      git("checkout", "--", "delete.txt");

      writeFileSync(join(repository, "copy.txt"), "tracked\n");
      expect(provider.captureWorktree(base)).toMatchObject({ changedPaths: ["copy.txt", "tracked.txt"] });
      unlinkSync(join(repository, "copy.txt"));

      renameSync(join(repository, "rename.txt"), join(repository, "renamed.txt"));
      unlinkSync(join(repository, "delete.txt"));
      chmodSync(join(repository, "mode.sh"), 0o755);
      writeFileSync(join(repository, "tracked.txt"), "staged\n");
      git("add", "tracked.txt");
      writeFileSync(join(repository, "tracked.txt"), "staged-and-unstaged\n");
      writeFileSync(join(repository, "binary.bin"), Buffer.from([0, 255, 1, 254]));
      const worktree = provider.captureWorktree(base);
      git("add", "-A");
      git("commit", "-q", "-m", "all changes");
      const commitSha = git("rev-parse", "HEAD");
      expect(provider.captureCommit(base, commitSha)).toMatchObject({
        diffSha256: worktree.diffSha256,
        byteLength: worktree.byteLength,
        changedPaths: worktree.changedPaths,
      });
    } finally {
      rmSync(repository, { recursive: true, force: true });
    }
  }, 30_000);

  it("31 double-capture detects TOCTOU mutation while hashing actual bytes", () => {
    const repository = mkdtempSync(join(tmpdir(), "change-request-git-race-"));
    const git = (...args: string[]) => execFileSync("git", args, { cwd: repository, stdio: "pipe" }).toString().trim();
    try {
      git("init", "-q", "-b", "main");
      git("config", "user.email", "fixture@example.invalid");
      git("config", "user.name", "fixture");
      writeFileSync(join(repository, "tracked.txt"), "base\n");
      git("add", "-A");
      git("commit", "-q", "-m", "base");
      const base = git("rev-parse", "HEAD");
      const provider = new GitCliEvidenceProvider(repository, () => writeFileSync(join(repository, "tracked.txt"), "raced\n"));
      expect(() => provider.captureWorktree(base)).toThrow(/changed during capture/);
    } finally {
      rmSync(repository, { recursive: true, force: true });
    }
  });

  it("32 rejects same key IDs, same keys, and textual aliases at trust-anchor load", () => {
    const liamPem = LIAM_KEYS.publicKey.export({ type: "spki", format: "pem" }).toString();
    const nikaBase = trust().nika;
    expect(() => new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust({
      nika: { ...nikaBase, keyId: "liam-key-v1" },
    }), new FakeGitEvidence(), () => 100)).toThrow(/key IDs must be distinct/);
    expect(() => new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust({
      nika: { ...nikaBase, publicKey: liamPem },
    }), new FakeGitEvidence(), () => 100)).toThrow(/cryptographically distinct/);
    expect(() => new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust({
      nika: { ...nikaBase, publicKey: liamPem.replaceAll("\n", "\r\n") },
    }), new FakeGitEvidence(), () => 100)).toThrow(/cryptographically distinct/);
  });

  it("33 rejects cross-role signatures and rotated trust using an old signer", () => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    const nikaReceipt = receipt("nika", request);
    const { signature: _signature, ...nikaPayload } = nikaReceipt;
    const crossRole = {
      ...nikaPayload,
      signature: sign(null, Buffer.from(approvalReceiptPayload(nikaPayload)), LIAM_KEYS.privateKey).toString("base64url"),
    };
    expect(() => gate.bindDualApproval(request.requestId, 1, receipt("liam", request), crossRole)).toThrow(/authentication failed/);

    const rotatedNika = generateKeyPairSync("ed25519");
    const rotatedTrust = trust({
      nika: {
        authority: "nika-authenticated-review-service",
        keyId: "nika-key-v2",
        publicKey: rotatedNika.publicKey.export({ type: "spki", format: "pem" }).toString(),
      },
    });
    const rotatedGate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), rotatedTrust, new FakeGitEvidence(), () => 100);
    const rotatedRequest = rotatedGate.runPreCommitChangeRequestCommand(input(), 0);
    const oldSigner = receipt("nika", rotatedRequest, { keyId: "nika-key-v2" });
    expect(() => rotatedGate.bindDualApproval(rotatedRequest.requestId, 1, receipt("liam", rotatedRequest), oldSigner)).toThrow(/authentication failed/);
  });

  it.each(["bind", "authorize", "ci", "push"] as const)("34 revalidates distinct pinned anchors at %s", (phase) => {
    const anchors = trust();
    const git = new FakeGitEvidence();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), anchors, git, () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    const liamReceipt = receipt("liam", request);
    const nikaReceipt = receipt("nika", request);
    if (phase === "bind") {
      anchors.nika.publicKey = anchors.liam.publicKey.replaceAll("\n", "\r\n");
      expect(() => gate.bindDualApproval(request.requestId, 1, liamReceipt, nikaReceipt)).toThrow(/cryptographically distinct/);
      return;
    }
    gate.bindDualApproval(request.requestId, 1, liamReceipt, nikaReceipt);
    git.commitDigests.set(COMMIT, request.diffSha256);
    git.commitBytes.set(COMMIT, request.evidenceByteLength);
    if (phase === "authorize") {
      anchors.nika.publicKey = anchors.liam.publicKey;
      expect(() => gate.authorizeCommit(commit(request.requestId), 2)).toThrow(/cryptographically distinct/);
      return;
    }
    gate.authorizeCommit(commit(request.requestId), 2);
    anchors.nika.publicKey = anchors.liam.publicKey;
    if (phase === "ci") expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/cryptographically distinct/);
    else expect(() => gate.authorizePush(COMMIT)).toThrow(/cryptographically distinct/);
  });

  it("35 rejects post-bind key substitution even when role and key ID are unchanged", () => {
    const anchors = trust();
    const git = new FakeGitEvidence();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), anchors, git, () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    gate.bindDualApproval(request.requestId, 1, receipt("liam", request), receipt("nika", request));
    const substituted = generateKeyPairSync("ed25519");
    anchors.nika.publicKey = substituted.publicKey.export({ type: "spki", format: "pem" }).toString();
    git.commitDigests.set(COMMIT, request.diffSha256);
    git.commitBytes.set(COMMIT, request.evidenceByteLength);
    expect(() => gate.authorizeCommit(commit(request.requestId), 2)).toThrow(/authentication failed/);
    expect(gate.snapshot().commits).toEqual([]);
  });

  it.each([
    ["hidden addition", ["src/feature.ts", "src/hidden.ts"]],
    ["hidden deletion", ["src/deleted.ts", "src/feature.ts"]],
    ["rename endpoint", ["src/feature.ts", "src/renamed.ts"]],
    ["copy endpoint", ["src/copied.ts", "src/feature.ts"]],
    ["mode-only path", ["scripts/mode.sh", "src/feature.ts"]],
    ["untracked path", ["assets/untracked.txt", "src/feature.ts"]],
    ["binary path", ["assets/blob.bin", "src/feature.ts"]],
  ])("36 request rejects %s omitted from declarations", (_label, actualPaths) => {
    const git = new FakeGitEvidence();
    git.worktreePaths = actualPaths;
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), git, () => 100);
    expect(() => gate.runPreCommitChangeRequestCommand(input(), 0)).toThrow(/declared file paths do not match/);
    expect(gate.snapshot().requests).toEqual([]);
  });

  it("37 request requires semantic files/modules to exactly match actual Git paths", () => {
    const git = new FakeGitEvidence();
    git.worktreePaths = ["src/feature.ts", "src/hidden.ts"];
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), git, () => 100);
    expect(() => gate.runPreCommitChangeRequestCommand(input({ filePaths: git.worktreePaths }), 0)).toThrow(/semantic files\/modules do not match/);
  });

  it.each(["src/./feature.ts", "src//feature.ts", "src\\feature.ts", "./src/feature.ts"])("38 rejects path normalization or alias trick %s", (path) => {
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), new FakeGitEvidence(), () => 100);
    expect(() => gate.runPreCommitChangeRequestCommand(input({
      filePaths: [path],
      semanticWriteSet: emptyActiveWriteSet({ filesAndModules: [path] }),
    }), 0)).toThrow(/file paths/);
  });

  it.each(["bind", "authorize", "ci", "push"] as const)("39 rejects post-request path drift at %s", (phase) => {
    const git = new FakeGitEvidence();
    const gate = new ChangeRequestGate("Kayden-sudo/nika-brain", vi.fn(), trust(), git, () => 100);
    const request = gate.runPreCommitChangeRequestCommand(input(), 0);
    if (phase === "bind") {
      git.worktreePaths = ["src/feature.ts", "src/hidden.ts"];
      expect(() => gate.bindDualApproval(request.requestId, 1, receipt("liam", request), receipt("nika", request))).toThrow(/declared file paths do not match/);
      return;
    }
    gate.bindDualApproval(request.requestId, 1, receipt("liam", request), receipt("nika", request));
    git.commitDigests.set(COMMIT, request.diffSha256);
    git.commitBytes.set(COMMIT, request.evidenceByteLength);
    git.commitPaths.set(COMMIT, request.filePaths);
    if (phase === "authorize") {
      git.commitPaths.set(COMMIT, ["src/feature.ts", "src/hidden.ts"]);
      expect(() => gate.authorizeCommit(commit(request.requestId), 2)).toThrow(/declared file paths do not match/);
      return;
    }
    gate.authorizeCommit(commit(request.requestId), 2);
    git.commitPaths.set(COMMIT, ["src/feature.ts", "src/hidden.ts"]);
    if (phase === "ci") expect(() => gate.ciPreflight(ci(request.requestId))).toThrow(/declared file paths do not match/);
    else expect(() => gate.authorizePush(COMMIT)).toThrow(/declared file paths do not match/);
  });
});

function commit(requestId: string, overrides: Partial<Parameters<ChangeRequestGate["authorizeCommit"]>[0]> = {}): Parameters<ChangeRequestGate["authorizeCommit"]>[0] {
  return { requestId, baseSha: BASE, filePaths: ["src/feature.ts"], commitSha: COMMIT, now: 100, ...overrides };
}

function ci(requestId: string, overrides: Partial<Parameters<ChangeRequestGate["ciPreflight"]>[0]> = {}): Parameters<ChangeRequestGate["ciPreflight"]>[0] {
  return {
    ...commit(requestId),
    currentMainSha: BASE,
    semanticWriteSet: input().semanticWriteSet,
    ...overrides,
  };
}

function registered() {
  const state = approved();
  state.git.commitDigests.set(COMMIT, state.request.diffSha256);
  state.git.commitBytes.set(COMMIT, state.request.evidenceByteLength);
  state.git.commitPaths.set(COMMIT, state.request.filePaths);
  state.gate.authorizeCommit(commit(state.request.requestId), 2);
  return state;
}
