import { createHash, createPublicKey, verify } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import type { ActiveSemanticWriteSet } from "./active-work-ledger.js";

export type GithubChangeEvent = "branch_create" | "push" | "pull_request" | "force_push";

export interface ChangeRequestInput {
  actorIdentity: string;
  baseSha: string;
  filePaths: string[];
  semanticWriteSet: ActiveSemanticWriteSet;
  dependencies: string[];
  tests: string[];
  risk: "low" | "medium" | "high";
}

export interface ChangeRequest extends ChangeRequestInput {
  requestId: string;
  diffSha256: string;
  evidenceByteLength: number;
  createdAt: number;
  revision: number;
}

export interface GitEvidence {
  kind: "worktree" | "commit";
  baseSha: string;
  diffSha256: string;
  byteLength: number;
  changedPaths: string[];
  commitSha?: string;
}

export interface GitEvidenceProvider {
  captureWorktree(baseSha: string): GitEvidence;
  captureCommit(baseSha: string, commitSha: string): GitEvidence;
}

export type ApprovalAction = "authorize_change_request";
export type ApprovalAuthority = "liam-authenticated-user-channel" | "nika-authenticated-review-service";

export interface ApprovalReceipt {
  receiptId: string;
  authority: ApprovalAuthority;
  keyId: string;
  action: ApprovalAction;
  requestId: string;
  requestRevision: number;
  requestDigest: string;
  baseSha: string;
  diffSha256: string;
  approvedAt: number;
  expiresAt: number;
  nonce: string;
  technicalPass?: boolean;
  signature: string;
}

export interface ApprovalTrustAnchor {
  authority: ApprovalAuthority;
  keyId: string;
  publicKey: string;
}

export interface ApprovalTrust {
  liam: ApprovalTrustAnchor;
  nika: ApprovalTrustAnchor;
  isReceiptRevoked: (receiptId: string) => boolean;
}

export interface DualApproval {
  requestId: string;
  baseSha: string;
  diffSha256: string;
  liam: ApprovalReceipt;
  nika: ApprovalReceipt;
}

export interface NikaNotification {
  notificationId: string;
  kind: "change_request" | "github_event";
  requestId?: string;
  event?: GithubChangeEvent;
  actorIdentity: string;
  repository: string;
  branch: string;
  headSha?: string;
  createdAt: number;
}

export interface RegisteredCommit {
  commitSha: string;
  requestId: string;
  baseSha: string;
  diffSha256: string;
  registeredAt: number;
}

export interface ChangeRequestGateDocument {
  schemaVersion: 1;
  repository: string;
  coordinationBranch: "coordination/active-work-ledger";
  revision: number;
  requests: ChangeRequest[];
  approvals: DualApproval[];
  commits: RegisteredCommit[];
  notifications: NikaNotification[];
  digest: string;
}

export interface CommitAuthorizationInput {
  requestId: string;
  baseSha: string;
  filePaths: string[];
  commitSha: string;
  now?: number;
}

export interface CiPreflightInput extends CommitAuthorizationInput {
  currentMainSha: string;
  semanticWriteSet: ActiveSemanticWriteSet;
  forcePush?: boolean;
}

const SHA = /^[0-9a-f]{40}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const IDENTITY = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const BRANCH = /^(?:coordination|feature|fix|chore|docs)\/[A-Za-z0-9._-]+$/;
const PATH = /^(?!\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9._/@+-]+(?:\/[A-Za-z0-9._@+-]+)*$/;
const FORBIDDEN = /(cortextos|\/root\/|\.env(?:\b|\/)|secret|token|password|api[_-]?key|telegram|chat[_-]?id|@[A-Za-z0-9_]+|\+[0-9][0-9 ()-]{7,}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i;
const WRITE_KEYS: Array<keyof ActiveSemanticWriteSet> = [
  "filesAndModules",
  "apiAndEventContracts",
  "databaseObjectsAndMigrations",
  "configurationAndFlags",
  "generatedArtifactsAndLockfiles",
  "productionResources",
];

export class GitCliEvidenceProvider implements GitEvidenceProvider {
  constructor(
    private readonly repositoryRoot: string,
    private readonly onBetweenWorktreeCaptures: () => void = () => undefined,
  ) {}

  captureWorktree(baseSha: string): GitEvidence {
    ensure(SHA.test(baseSha), "Git evidence base must be a full SHA");
    const first = this.captureWorktreeOnce(baseSha);
    this.onBetweenWorktreeCaptures();
    const second = this.captureWorktreeOnce(baseSha);
    ensure(
      first.diffSha256 === second.diffSha256
        && first.byteLength === second.byteLength
        && stable(first.changedPaths) === stable(second.changedPaths),
      "Git evidence changed during capture",
    );
    return first;
  }

  captureCommit(baseSha: string, commitSha: string): GitEvidence {
    ensure(SHA.test(baseSha) && SHA.test(commitSha), "Git evidence commit and base must be full SHAs");
    const resolvedCommit = this.gitText(["rev-parse", `${commitSha}^{commit}`]);
    ensure(resolvedCommit === commitSha, "commit evidence SHA mismatch");
    const parent = this.gitText(["rev-parse", `${commitSha}^`]);
    ensure(parent === baseSha, "commit evidence parent does not match approved base");
    const patch = this.gitBytes(["diff", "--binary", "--full-index", "--find-renames", "--find-copies-harder", baseSha, commitSha, "--"]);
    const names = this.gitBytes(["diff", "--name-status", "-z", "--find-renames", "--find-copies-harder", baseSha, commitSha, "--"]);
    return {
      kind: "commit",
      baseSha,
      commitSha,
      diffSha256: sha256(patch),
      byteLength: patch.length,
      changedPaths: this.parseChangedPaths(names),
    };
  }

  private captureWorktreeOnce(baseSha: string): GitEvidence {
    ensure(this.gitText(["rev-parse", "HEAD"]) === baseSha, "working tree base is stale");
    const scratch = mkdtempSync(join(tmpdir(), "cortextos-git-evidence-"));
    const env = { ...process.env, GIT_INDEX_FILE: join(scratch, "index") };
    try {
      this.gitBytes(["read-tree", baseSha], env);
      this.gitBytes(["add", "-A", "--", "."], env);
      const patch = this.gitBytes(["diff", "--cached", "--binary", "--full-index", "--find-renames", "--find-copies-harder", baseSha, "--"], env);
      const names = this.gitBytes(["diff", "--cached", "--name-status", "-z", "--find-renames", "--find-copies-harder", baseSha, "--"], env);
      ensure(this.gitText(["rev-parse", "HEAD"]) === baseSha, "Git evidence base changed during capture");
      return {
        kind: "worktree",
        baseSha,
        diffSha256: sha256(patch),
        byteLength: patch.length,
        changedPaths: this.parseChangedPaths(names),
      };
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }

  private gitText(args: string[]): string {
    return this.gitBytes(args).toString("utf8").trim();
  }

  private gitBytes(args: string[], env: NodeJS.ProcessEnv = process.env): Buffer {
    return execFileSync("git", args, { cwd: this.repositoryRoot, env, encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
  }

  private parseChangedPaths(output: Buffer): string[] {
    const tokens = output.toString("utf8").split("\0");
    if (tokens.at(-1) === "") tokens.pop();
    const paths: string[] = [];
    for (let index = 0; index < tokens.length;) {
      const status = tokens[index++];
      ensure(/^(?:[ACDMRTUXB]|[RC][0-9]{1,3})$/.test(status), `unsupported Git path status ${status}`);
      const count = status.startsWith("R") || status.startsWith("C") ? 2 : 1;
      for (let offset = 0; offset < count; offset += 1) {
        const path = tokens[index++];
        ensure(path !== undefined && PATH.test(path), "Git evidence contains non-canonical path");
        paths.push(path);
      }
    }
    return unique(paths);
  }
}

function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key !== "digest")
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function sha256(value: unknown): string {
  const bytes = typeof value === "string" || Buffer.isBuffer(value) ? value : stable(value);
  return createHash("sha256").update(bytes).digest("hex");
}

export function approvalReceiptPayload(receipt: Omit<ApprovalReceipt, "signature">): string {
  return stable(receipt);
}

export function changeRequestApprovalDigest(request: ChangeRequest): string {
  return sha256(request);
}

function publicSafe(value: unknown, label: string): void {
  const match = JSON.stringify(value).match(FORBIDDEN)?.[0];
  ensure(!match, `${label} contains secret, PII, or cortextOS material: ${match ?? "UNKNOWN"}`);
}

function normalizeWriteSet(value: ActiveSemanticWriteSet): ActiveSemanticWriteSet {
  const normalized = {} as ActiveSemanticWriteSet;
  for (const key of WRITE_KEYS) normalized[key] = unique(value[key] ?? []);
  return normalized;
}

function sameWriteSet(left: ActiveSemanticWriteSet, right: ActiveSemanticWriteSet): boolean {
  return stable(normalizeWriteSet(left)) === stable(normalizeWriteSet(right));
}

function overlaps(left: ActiveSemanticWriteSet, right: ActiveSemanticWriteSet): boolean {
  return WRITE_KEYS.some((key) => {
    const values = new Set(right[key]);
    return left[key].some((value) => values.has(value));
  });
}

export class ChangeRequestGate {
  private document: ChangeRequestGateDocument;

  constructor(
    repository: string,
    private readonly notifyNika: (notification: NikaNotification) => void,
    private readonly approvalTrust: ApprovalTrust,
    private readonly gitEvidence: GitEvidenceProvider,
    private readonly now: () => number = Date.now,
  ) {
    ensure(REPOSITORY.test(repository), "repository must be GitHub-safe owner/name");
    this.validateTrustAnchors();
    this.document = this.seal({
      schemaVersion: 1,
      repository,
      coordinationBranch: "coordination/active-work-ledger",
      revision: 0,
      requests: [],
      approvals: [],
      commits: [],
      notifications: [],
      digest: "",
    });
  }

  runPreCommitChangeRequestCommand(input: ChangeRequestInput, expectedRevision: number): ChangeRequest {
    this.compareAndSwap(expectedRevision);
    this.validateRequestInput(input);
    const evidence = this.gitEvidence.captureWorktree(input.baseSha);
    const normalizedPaths = unique(input.filePaths);
    const normalizedWriteSet = normalizeWriteSet(input.semanticWriteSet);
    this.requirePathParity(normalizedPaths, normalizedWriteSet, evidence.changedPaths);
    const timestamp = this.now();
    const normalized = {
      ...structuredClone(input),
      diffSha256: evidence.diffSha256,
      evidenceByteLength: evidence.byteLength,
      filePaths: normalizedPaths,
      semanticWriteSet: normalizedWriteSet,
      dependencies: unique(input.dependencies),
      tests: unique(input.tests),
    };
    const requestId = `CR-${sha256({ repository: this.document.repository, revision: expectedRevision + 1, timestamp, normalized }).slice(0, 24)}`;
    ensure(!this.document.requests.some((request) => request.requestId === requestId), "change request ID collision");
    const request: ChangeRequest = { ...normalized, requestId, createdAt: timestamp, revision: expectedRevision + 1 };
    publicSafe(request, "change request");
    const notification = this.notification({ kind: "change_request", requestId, actorIdentity: request.actorIdentity });
    this.document.requests.push(request);
    this.document.notifications.push(notification);
    this.commit();
    this.notifyNika(structuredClone(notification));
    return structuredClone(request);
  }

  bindDualApproval(requestId: string, expectedRevision: number, liam: ApprovalReceipt, nika: ApprovalReceipt): DualApproval {
    this.compareAndSwap(expectedRevision);
    const request = this.requireRequest(requestId);
    ensure(!this.document.approvals.some((approval) => approval.requestId === requestId), "approval already bound");
    this.requireEvidence(request, this.gitEvidence.captureWorktree(request.baseSha));
    this.validateApproval(liam, request, "liam-authenticated-user-channel", this.now());
    this.validateApproval(nika, request, "nika-authenticated-review-service", this.now());
    ensure(nika.technicalPass === true, "Nika technical PASS required");
    ensure(liam.receiptId !== nika.receiptId, "dual approval receipts must be distinct");
    ensure(liam.nonce !== nika.nonce, "dual approval nonces must be distinct");
    const usedReceiptIds = new Set(this.document.approvals.flatMap((approval) => [approval.liam.receiptId, approval.nika.receiptId]));
    ensure(!usedReceiptIds.has(liam.receiptId) && !usedReceiptIds.has(nika.receiptId), "approval receipt replay denied");
    const approval: DualApproval = {
      requestId,
      baseSha: request.baseSha,
      diffSha256: request.diffSha256,
      liam: structuredClone(liam),
      nika: structuredClone(nika),
    };
    publicSafe(approval, "dual approval");
    this.document.approvals.push(approval);
    this.commit();
    return structuredClone(approval);
  }

  authorizeCommit(input: CommitAuthorizationInput, expectedRevision: number): RegisteredCommit {
    this.compareAndSwap(expectedRevision);
    ensure(SHA.test(input.commitSha), "commit must be a full SHA");
    const request = this.requireRequest(input.requestId);
    this.requireExactRequest(input, request);
    this.requireEvidence(request, this.gitEvidence.captureCommit(request.baseSha, input.commitSha));
    this.requireFreshDualApproval(request, input.now ?? this.now());
    ensure(!this.document.commits.some((commit) => commit.commitSha === input.commitSha), "commit already registered");
    ensure(!this.document.commits.some((commit) => commit.requestId === input.requestId), "approval replay across commits denied");
    const registration: RegisteredCommit = {
      commitSha: input.commitSha,
      requestId: request.requestId,
      baseSha: request.baseSha,
      diffSha256: request.diffSha256,
      registeredAt: input.now ?? this.now(),
    };
    this.document.commits.push(registration);
    this.commit();
    return structuredClone(registration);
  }

  handleGithubWebhook(event: GithubChangeEvent, actorIdentity: string, branch: string, headSha?: string): NikaNotification {
    ensure(IDENTITY.test(actorIdentity), "webhook actor must be GitHub-safe");
    ensure(BRANCH.test(branch), "webhook branch invalid");
    if (headSha !== undefined) ensure(SHA.test(headSha), "webhook head must be a full SHA");
    const notification = this.notification({ kind: "github_event", event, actorIdentity, branch, headSha });
    publicSafe(notification, "GitHub notification");
    this.document.notifications.push(notification);
    this.commit();
    this.notifyNika(structuredClone(notification));
    return structuredClone(notification);
  }

  ciPreflight(input: CiPreflightInput): RegisteredCommit {
    ensure(input.forcePush !== true, "force-push denied");
    const request = this.requireRequest(input.requestId);
    const registration = this.document.commits.find((commit) => commit.commitSha === input.commitSha);
    ensure(registration && registration.requestId === input.requestId, "unregistered commit denied");
    this.requireExactRequest(input, request);
    this.requireEvidence(request, this.gitEvidence.captureCommit(request.baseSha, input.commitSha));
    ensure(input.currentMainSha === request.baseSha, "change request base is stale");
    ensure(sameWriteSet(input.semanticWriteSet, request.semanticWriteSet), "semantic write-set changed after approval");
    this.requireFreshDualApproval(request, input.now ?? this.now());
    for (const other of this.document.requests) {
      if (other.requestId === request.requestId) continue;
      ensure(!overlaps(request.semanticWriteSet, other.semanticWriteSet), `semantic overlap with ${other.requestId}`);
    }
    return structuredClone(registration);
  }

  authorizePush(commitSha: string): RegisteredCommit {
    const registration = this.document.commits.find((commit) => commit.commitSha === commitSha);
    ensure(registration, "offline raw commit is unregistered and unpushable");
    const request = this.requireRequest(registration.requestId);
    this.requireEvidence(request, this.gitEvidence.captureCommit(request.baseSha, commitSha));
    this.requireFreshDualApproval(request, this.now());
    return structuredClone(registration);
  }

  snapshot(): ChangeRequestGateDocument {
    return structuredClone(this.document);
  }

  private validateRequestInput(input: ChangeRequestInput): void {
    ensure(IDENTITY.test(input.actorIdentity), "actor must be GitHub-safe");
    ensure(SHA.test(input.baseSha), "exact main base SHA required");
    ensure(input.filePaths.length > 0 && input.filePaths.every((path) => PATH.test(path)), "repository-relative file paths required");
    ensure(input.dependencies.every((dependency) => SAFE_ID.test(dependency)), "dependency IDs must be public-safe");
    ensure(input.tests.length > 0 && input.tests.every((test) => SAFE_ID.test(test)), "test receipts required and public-safe");
    ensure(["low", "medium", "high"].includes(input.risk), "risk classification required");
    const normalized = normalizeWriteSet(input.semanticWriteSet);
    ensure(WRITE_KEYS.some((key) => normalized[key].length > 0), "semantic write-set required");
    publicSafe(input, "change request input");
  }

  private validateApproval(receipt: ApprovalReceipt, request: ChangeRequest, authority: ApprovalAuthority, now: number): void {
    const anchors = this.validateTrustAnchors();
    const anchor = authority === "liam-authenticated-user-channel" ? anchors.liam : anchors.nika;
    ensure(receipt.authority === authority, `${authority} approval required`);
    ensure(receipt.keyId === anchor.keyId, "approval receipt key is not pinned to its authority role");
    ensure(receipt.action === "authorize_change_request", "approval bound to another action");
    ensure(SAFE_ID.test(receipt.receiptId), "approval receipt ID invalid");
    ensure(SAFE_ID.test(receipt.nonce), "approval receipt nonce invalid");
    ensure(receipt.requestId === request.requestId, "approval bound to another request");
    ensure(receipt.requestRevision === request.revision, "approval predates latest request edit");
    ensure(receipt.requestDigest === changeRequestApprovalDigest(request), "approval bound to another request revision");
    ensure(receipt.baseSha === request.baseSha, "approval bound to another base");
    ensure(receipt.diffSha256 === request.diffSha256, "approval bound to another diff");
    ensure(receipt.approvedAt >= request.createdAt, "approval predates latest request edit");
    ensure(receipt.approvedAt <= now && receipt.expiresAt > now, "approval stale or expired");
    ensure(!this.approvalTrust.isReceiptRevoked(receipt.receiptId), "approval receipt revoked");
    const { signature, ...payload } = receipt;
    let authenticated = false;
    try {
      authenticated = verify(null, Buffer.from(approvalReceiptPayload(payload)), anchor.publicKey, Buffer.from(signature, "base64url"));
    } catch {
      authenticated = false;
    }
    ensure(authenticated, "approval receipt authentication failed");
  }

  private validateTrustAnchors(): { liam: ApprovalTrustAnchor; nika: ApprovalTrustAnchor } {
    const { liam, nika } = this.approvalTrust;
    ensure(liam.authority === "liam-authenticated-user-channel", "Liam trust anchor role mismatch");
    ensure(nika.authority === "nika-authenticated-review-service", "Nika trust anchor role mismatch");
    ensure(SAFE_ID.test(liam.keyId) && SAFE_ID.test(nika.keyId), "approval trust-anchor key ID invalid");
    ensure(liam.keyId !== nika.keyId, "Liam and Nika trust-anchor key IDs must be distinct");
    let liamFingerprint = "";
    let nikaFingerprint = "";
    try {
      liamFingerprint = sha256(createPublicKey(liam.publicKey).export({ type: "spki", format: "der" }));
      nikaFingerprint = sha256(createPublicKey(nika.publicKey).export({ type: "spki", format: "der" }));
    } catch {
      throw new Error("approval trust-anchor public key invalid");
    }
    ensure(liamFingerprint !== nikaFingerprint, "Liam and Nika trust-anchor public keys must be cryptographically distinct");
    return { liam: structuredClone(liam), nika: structuredClone(nika) };
  }

  private requireFreshDualApproval(request: ChangeRequest, now: number): DualApproval {
    const approval = this.document.approvals.find((candidate) => candidate.requestId === request.requestId);
    ensure(approval, "Liam approval plus Nika technical PASS required");
    ensure(approval.baseSha === request.baseSha && approval.diffSha256 === request.diffSha256, "approval binding mismatch");
    this.validateApproval(approval.liam, request, "liam-authenticated-user-channel", now);
    this.validateApproval(approval.nika, request, "nika-authenticated-review-service", now);
    ensure(approval.nika.technicalPass === true, "Nika technical PASS required");
    return approval;
  }

  private requireExactRequest(input: Pick<CommitAuthorizationInput, "baseSha" | "filePaths">, request: ChangeRequest): void {
    ensure(input.baseSha === request.baseSha, "commit base does not match approved request");
    ensure(stable(unique(input.filePaths)) === stable(request.filePaths), "commit files do not match approved request");
  }

  private requireEvidence(request: ChangeRequest, evidence: GitEvidence): void {
    ensure(evidence.baseSha === request.baseSha, "computed Git evidence base mismatch");
    ensure(evidence.diffSha256 === request.diffSha256, "actual Git bytes do not match approved request");
    ensure(evidence.byteLength === request.evidenceByteLength, "actual Git evidence length does not match approved request");
    this.requirePathParity(request.filePaths, request.semanticWriteSet, evidence.changedPaths);
  }

  private requirePathParity(filePaths: string[], writeSet: ActiveSemanticWriteSet, changedPaths: string[]): void {
    const actual = unique(changedPaths);
    ensure(actual.length > 0 && actual.every((path) => PATH.test(path)), "actual Git changed-path inventory invalid");
    ensure(stable(unique(filePaths)) === stable(actual), "declared file paths do not match actual Git changed paths");
    ensure(
      stable(unique(writeSet.filesAndModules ?? [])) === stable(actual),
      "semantic files/modules do not match actual Git changed paths",
    );
  }

  private requireRequest(requestId: string): ChangeRequest {
    const request = this.document.requests.find((candidate) => candidate.requestId === requestId);
    ensure(request, `missing change request ${requestId}`);
    return request;
  }

  private notification(input: Omit<NikaNotification, "notificationId" | "repository" | "branch" | "createdAt"> & { branch?: string }): NikaNotification {
    const createdAt = this.now();
    const branch = input.branch ?? this.document.coordinationBranch;
    return {
      ...input,
      branch,
      repository: this.document.repository,
      createdAt,
      notificationId: `NN-${sha256({ revision: this.document.revision + 1, createdAt, input, branch }).slice(0, 24)}`,
    };
  }

  private compareAndSwap(expectedRevision: number): void {
    ensure(expectedRevision === this.document.revision, "stale change-request revision");
  }

  private commit(): void {
    this.document.revision += 1;
    this.document = this.seal(this.document);
  }

  private seal(document: ChangeRequestGateDocument): ChangeRequestGateDocument {
    const copy = structuredClone(document);
    copy.digest = sha256(copy);
    return copy;
  }
}
