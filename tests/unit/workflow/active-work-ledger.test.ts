import { describe, expect, it } from "vitest";
import {
  ActiveWorkLedger,
  activeWorkLedgerDigest,
  emptyActiveWriteSet,
  type ActiveWorkClaimInput,
} from "../../../src/workflow/active-work-ledger.js";

const MAIN = "a".repeat(40);
const HEAD = "b".repeat(40);
const MERGE = "c".repeat(40);
const COORD = "d".repeat(40);
const COORD_NEXT = "e".repeat(40);

function claim(id = "DEC-1", overrides: Partial<ActiveWorkClaimInput> = {}): ActiveWorkClaimInput {
  return {
    claimId: id,
    decisionIds: [id],
    productTruthIds: ["PT-2"],
    repository: "Kayden-sudo/nika-brain",
    ownerIdentity: "liam-dev",
    actorIdentity: "nika-agent",
    developerIdentity: "liam-dev",
    baseSha: MAIN,
    featureBranch: `feature/${id}`,
    pullRequest: id === "DEC-1" ? 11 : 12,
    pullRequestHeadSha: HEAD,
    filePaths: [`src/${id}.ts`],
    semanticWriteSet: emptyActiveWriteSet({ filesAndModules: [`src/${id}.ts`] }),
    dependencies: [],
    leaseMs: 1_000,
    ...overrides,
  };
}

function approval(now = 100) {
  return { receiptId: "approval-1", approvedHeadSha: HEAD, approvedAt: now, expiresAt: now + 500, approverIdentity: "independent-reviewer" };
}

describe("Active Work Ledger coordination-branch successor", () => {
  it("01 emits machine JSON and generated human Markdown from one claim source", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
    ledger.claim(claim(), 0, MAIN);
    const machine = ledger.machineJson();
    expect(machine).toMatchObject({ schemaVersion: 1, coordinationBranch: "coordination/active-work-ledger", revision: 1 });
    expect(machine.digest).toHaveLength(64);
    expect(ledger.humanMarkdown()).toContain("DEC-1 — active");
    expect(ledger.humanMarkdown()).toContain("Decision/PT: DEC-1, PT-2");
  });

  it("02 requires the dedicated coordination branch and never reuses it as a feature branch", () => {
    expect(() => new ActiveWorkLedger("main", COORD)).toThrow(/dedicated/);
    const ledger = new ActiveWorkLedger(undefined, COORD);
    expect(() => ledger.claim(claim("DEC-1", { featureBranch: "coordination/active-work-ledger" }), 0, MAIN)).toThrow(/reused/);
  });

  it("03 atomic CAS lets one concurrent claimant win and rejects the stale client", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    ledger.claim(claim("DEC-1"), 0, MAIN);
    expect(() => ledger.claim(claim("DEC-2"), 0, MAIN)).toThrow(/stale ledger revision/);
    expect(ledger.machineJson().claims).toHaveLength(1);
  });

  it("04 rejects duplicate claim, branch, and PR identities", () => {
    for (const duplicate of [
      claim("DEC-1", { pullRequest: 12, featureBranch: "feature/other" }),
      claim("DEC-2", { pullRequest: 12, featureBranch: "feature/DEC-1" }),
      claim("DEC-2", { pullRequest: 11, featureBranch: "feature/other" }),
    ]) {
      const ledger = new ActiveWorkLedger(undefined, COORD);
      ledger.claim(claim(), 0, MAIN);
      expect(() => ledger.claim(duplicate, 1, MAIN)).toThrow(/duplicate/);
    }
  });

  it("05 rejects semantic overlap even when file paths differ", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    ledger.claim(claim("DEC-1", { semanticWriteSet: emptyActiveWriteSet({ apiAndEventContracts: ["event:rsvp"] }) }), 0, MAIN);
    expect(() => ledger.claim(claim("DEC-2", { semanticWriteSet: emptyActiveWriteSet({ apiAndEventContracts: ["event:rsvp"] }) }), 1, MAIN)).toThrow(/semantic overlap/);
  });

  it("06 rejects stale base at claim time and again in preflight", () => {
    const ledger = ready();
    expect(() => new ActiveWorkLedger(undefined, COORD).claim(claim(), 0, MERGE)).toThrow(/stale/);
    expect(() => ledger.preflight(preflight({ currentMainSha: MERGE }))).toThrow(/base is stale/);
  });

  it("07 offline stale client cannot update or renew", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    ledger.claim(claim(), 0, MAIN);
    expect(() => ledger.update("DEC-1", "liam-dev", 0, { filePaths: ["src/updated.ts"] })).toThrow(/stale ledger revision/);
    expect(() => ledger.renew("DEC-1", "liam-dev", 0)).toThrow(/stale ledger revision/);
  });

  it("08 owner-only update and release are atomic", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    ledger.claim(claim(), 0, MAIN);
    expect(() => ledger.update("DEC-1", "attacker", 1, { filePaths: ["src/updated.ts"] })).toThrow(/only claim owner/);
    expect(() => ledger.release("DEC-1", "attacker", 1)).toThrow(/only claim owner/);
    ledger.release("DEC-1", "liam-dev", 1);
    expect(ledger.machineJson().claims).toEqual([]);
  });

  it("09 expired lease fails preflight and cannot be silently renewed", () => {
    let now = 100;
    const ledger = new ActiveWorkLedger(undefined, COORD, () => now);
    ledger.claim(claim(), 0, MAIN);
    now = 1_101;
    expect(() => ledger.renew("DEC-1", "liam-dev", 1)).toThrow(/requires recovery/);
    expect(() => ledger.preflight(preflight({ ledgerRevision: 1, now }))).toThrow(/lease expired/);
  });

  it("10 explicit recovery transfers an expired claim and invalidates approval", () => {
    let now = 100;
    const ledger = new ActiveWorkLedger(undefined, COORD, () => now);
    ledger.claim(claim(), 0, MAIN);
    ledger.bindApproval("DEC-1", 1, approval());
    now = 1_101;
    const recovered = ledger.recoverExpired("DEC-1", "recovery-owner", 2);
    expect(recovered).toMatchObject({ ownerIdentity: "recovery-owner", status: "active" });
    expect(recovered.approval).toBeUndefined();
  });

  it("11 preflight rejects missing claim instead of treating it as clean", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    expect(() => ledger.preflight(preflight({ claimId: "MISSING", ledgerRevision: 0 }))).toThrow(/missing claim/);
  });

  it("12 approval is exact-head, independent, bounded, and current", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
    ledger.claim(claim(), 0, MAIN);
    expect(() => ledger.bindApproval("DEC-1", 1, approval(101))).toThrow(/stale or expired/);
    expect(() => ledger.bindApproval("DEC-1", 1, { ...approval(), approvedHeadSha: MERGE })).toThrow(/stale PR head/);
    expect(() => ledger.bindApproval("DEC-1", 1, { ...approval(), approverIdentity: "liam-dev" })).toThrow(/independent/);
  });

  it("13 stale or expired approval blocks CI/merge preflight", () => {
    let now = 100;
    const ledger = new ActiveWorkLedger(undefined, COORD, () => now);
    ledger.claim(claim(), 0, MAIN);
    ledger.bindApproval("DEC-1", 1, approval());
    now = 601;
    expect(() => ledger.preflight(preflight({ ledgerRevision: 2, now }))).toThrow(/approval expired/);
    expect(() => ledger.markMerged("DEC-1", 2, MERGE)).toThrow(/approval expired/);
  });

  it("14 mismatched PR number or head is rejected", () => {
    const ledger = ready();
    expect(() => ledger.preflight(preflight({ pullRequest: 99 }))).toThrow(/pull request does not match/);
    expect(() => ledger.preflight(preflight({ pullRequestHeadSha: MERGE }))).toThrow(/head does not match/);
  });

  it("15 coordination branch rewrite and unfetched update are visible RED", () => {
    const ledger = ready();
    expect(() => ledger.preflight(preflight({ fetchedCoordinationHeadSha: MERGE }))).toThrow(/rewrite or unfetched/);
    expect(() => ledger.advanceCoordinationHead(2, MERGE, COORD_NEXT)).toThrow(/rewritten/);
  });

  it("16 advancing coordination head is revision-bound and CTO can fetch it independently", () => {
    const ledger = ready();
    const advanced = ledger.advanceCoordinationHead(2, COORD, COORD_NEXT);
    expect(advanced).toMatchObject({ coordinationBranch: "coordination/active-work-ledger", coordinationHeadSha: COORD_NEXT, revision: 3 });
    expect(() => ledger.preflight(preflight({ ledgerRevision: 3, expectedCoordinationHeadSha: COORD, fetchedCoordinationHeadSha: COORD_NEXT }))).toThrow(/client coordination head is stale/);
  });

  it("17 merged claim stays active until verification and does not mutate Implementation Ledger early", () => {
    const ledger = ready();
    ledger.markMerged("DEC-1", 2, MERGE);
    expect(ledger.machineJson().claims[0].status).toBe("merged-awaiting-verification");
    expect(ledger.implementationLedger()).toEqual([]);
    expect(() => ledger.release("DEC-1", "liam-dev", 3)).toThrow(/requires verification/);
  });

  it("18 merge plus verification removes active claim and creates the sole durable entry", () => {
    const ledger = ready();
    ledger.markMerged("DEC-1", 2, MERGE);
    const entry = ledger.verifyMerged("DEC-1", 3, "verify-123");
    expect(entry).toMatchObject({ claimId: "DEC-1", mergeSha: MERGE, verificationReceipt: "verify-123" });
    expect(ledger.machineJson().claims).toEqual([]);
    expect(ledger.implementationLedger()).toEqual([entry]);
  });

  it("19 malicious claim content cannot expose secrets, PII, handles, or cortextOS", () => {
    for (const malicious of [
      { filePaths: ["/root/cortextos/.env"] },
      { ownerIdentity: "person@example.com" },
      { decisionIds: ["token:abc"] },
      { filePaths: ["notes/+32 470 12 34 56.txt"] },
    ] as Partial<ActiveWorkClaimInput>[]) {
      expect(() => new ActiveWorkLedger(undefined, COORD).claim(claim("DEC-1", malicious), 0, MAIN)).toThrow();
    }
  });

  it("20 machine and Markdown projections contain GitHub-safe identities only", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    expect(() => ledger.claim(claim("DEC-1", { actorIdentity: "agent topology" }), 0, MAIN)).toThrow(/GitHub-safe/);
    ledger.claim(claim(), 0, MAIN);
    expect(JSON.stringify(ledger.machineJson())).not.toMatch(/cortextos|\/root\/|secret/i);
    expect(ledger.humanMarkdown()).not.toMatch(/cortextos|\/root\/|secret/i);
  });

  it("21 recovery rejects a tampered machine document", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    ledger.claim(claim(), 0, MAIN);
    const document = ledger.machineJson();
    document.claims[0].ownerIdentity = "attacker";
    expect(() => ActiveWorkLedger.restore(document)).toThrow(/digest mismatch/);
  });

  it("22 valid recovery preserves exact revision and claim state", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    ledger.claim(claim(), 0, MAIN);
    const recovered = ActiveWorkLedger.restore(ledger.machineJson());
    expect(recovered.machineJson()).toEqual(ledger.machineJson());
    expect(recovered.humanMarkdown()).toContain("DEC-1 — active");
  });

  it("23 both CTO and agent identities use the same protocol and invariants", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD);
    ledger.claim(claim("DEC-1", { actorIdentity: "nika-cto", developerIdentity: "ali-dev" }), 0, MAIN);
    ledger.claim(claim("DEC-2", { actorIdentity: "nika-agent", developerIdentity: "agent-dev" }), 1, MAIN);
    expect(ledger.machineJson().claims.map((item) => item.actorIdentity)).toEqual(["nika-cto", "nika-agent"]);
  });

  it("24 one shared lease bound rejects negative, zero, and 24h+1 on claim and recovery while accepting 24h", () => {
    const day = 24 * 60 * 60 * 1_000;
    for (const invalid of [-1, 0, day + 1]) {
      expect(() => new ActiveWorkLedger(undefined, COORD).claim(claim("DEC-1", { leaseMs: invalid }), 0, MAIN)).toThrow(/lease outside bounded range/);

      let now = 100;
      const recovery = new ActiveWorkLedger(undefined, COORD, () => now);
      recovery.claim(claim("DEC-1", { leaseMs: 1 }), 0, MAIN);
      now = 101;
      expect(() => recovery.recoverExpired("DEC-1", "recovery-owner", 1, invalid)).toThrow(/lease outside bounded range/);
    }

    const claimLedger = new ActiveWorkLedger(undefined, COORD, () => 100);
    expect(claimLedger.claim(claim("DEC-1", { leaseMs: day }), 0, MAIN).leaseExpiresAt).toBe(100 + day);

    let now = 100;
    const recoveryLedger = new ActiveWorkLedger(undefined, COORD, () => now);
    recoveryLedger.claim(claim("DEC-1", { leaseMs: 1 }), 0, MAIN);
    now = 101;
    expect(recoveryLedger.recoverExpired("DEC-1", "recovery-owner", 1, day).leaseExpiresAt).toBe(101 + day);
  });

  it("25 hostile generic update cannot forge merge state or strand the claim", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
    ledger.claim(claim(), 0, MAIN);
    const hostile = { status: "merged-awaiting-verification" } as unknown as Parameters<ActiveWorkLedger["update"]>[3];
    expect(() => ledger.update("DEC-1", "liam-dev", 1, hostile)).toThrow(/dedicated atomic operation/);
    expect(ledger.machineJson()).toMatchObject({ revision: 1, claims: [{ claimId: "DEC-1", status: "active" }] });
    expect(ledger.machineJson().claims[0].mergeSha).toBeUndefined();
    expect(ledger.implementationLedger()).toEqual([]);
    ledger.release("DEC-1", "liam-dev", 1);
    expect(ledger.machineJson().claims).toEqual([]);
  });

  it("26 expired merged recovery preserves verification obligation and cannot release work silently", () => {
    let now = 100;
    const ledger = new ActiveWorkLedger(undefined, COORD, () => now);
    ledger.claim(claim(), 0, MAIN);
    ledger.bindApproval("DEC-1", 1, approval());
    ledger.markMerged("DEC-1", 2, MERGE);
    now = 1_101;
    expect(() => ledger.recoverExpired("DEC-1", "independent-reviewer", 3)).toThrow(/remain independent/);
    const recovered = ledger.recoverExpired("DEC-1", "recovery-owner", 3);
    expect(recovered).toMatchObject({ ownerIdentity: "recovery-owner", status: "merged-awaiting-verification", mergeSha: MERGE });
    expect(() => ledger.release("DEC-1", "recovery-owner", 4)).toThrow(/requires verification/);
    expect(ledger.machineJson()).toMatchObject({ revision: 4, claims: [{ claimId: "DEC-1", status: "merged-awaiting-verification", mergeSha: MERGE }] });
    expect(ledger.implementationLedger()).toEqual([]);
    const durable = ledger.verifyMerged("DEC-1", 4, "verify-recovered-merge");
    expect(durable).toMatchObject({ claimId: "DEC-1", mergeSha: MERGE, verificationReceipt: "verify-recovered-merge" });
    expect(ledger.machineJson().claims).toEqual([]);
    expect(ledger.implementationLedger()).toEqual([durable]);
  });

  it("27 digest-valid malformed restore cannot forge incoherent transition state", () => {
    const malformed = [
      { status: "merged-awaiting-verification", mergeSha: undefined, approval: undefined },
      { status: "active", mergeSha: MERGE, approval: undefined },
      { status: "review", mergeSha: undefined, approval: undefined },
      { status: "merged-awaiting-verification", mergeSha: MERGE, approval: undefined },
    ];
    for (const mutation of malformed) {
      const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
      ledger.claim(claim(), 0, MAIN);
      const document = ledger.machineJson();
      Object.assign(document.claims[0], mutation);
      document.digest = activeWorkLedgerDigest(document);
      expect(() => ActiveWorkLedger.restore(document, () => 100)).toThrow(/merged state|reviewed state/);
    }

    const valid = ready().machineJson();
    expect(ActiveWorkLedger.restore(valid, () => 100).machineJson()).toEqual(valid);
  });

  it("28 digest-valid restored effective lease accepts 24h and rejects 24h+1 even when leaseMs looks valid", () => {
    const day = 24 * 60 * 60 * 1_000;
    const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
    ledger.claim(claim(), 0, MAIN);

    const exact = ledger.machineJson();
    exact.claims[0].leaseExpiresAt = exact.claims[0].updatedAt + day;
    exact.digest = activeWorkLedgerDigest(exact);
    expect(ActiveWorkLedger.restore(exact, () => exact.claims[0].leaseExpiresAt + 1).machineJson()).toEqual(exact);

    const excessive = structuredClone(exact);
    excessive.claims[0].leaseExpiresAt = excessive.claims[0].updatedAt + day + 1;
    excessive.digest = activeWorkLedgerDigest(excessive);
    expect(() => ActiveWorkLedger.restore(excessive, () => 100)).toThrow(/effective restored lease exceeds 24 hours/);
  });

  it("29 digest-valid restore rejects duplicate branch-only and PR-only claims without semantic overlap", () => {
    for (const duplicate of [
      { featureBranch: "feature/DEC-1", pullRequest: 12, error: /duplicate feature branch/ },
      { featureBranch: "feature/DEC-2", pullRequest: 11, error: /duplicate pull request/ },
    ]) {
      const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
      ledger.claim(claim(), 0, MAIN);
      const document = ledger.machineJson();
      const second = structuredClone(document.claims[0]);
      Object.assign(second, {
        claimId: "DEC-2",
        decisionIds: ["DEC-2"],
        productTruthIds: ["PT-3"],
        ownerIdentity: "second-owner",
        actorIdentity: "second-agent",
        developerIdentity: "second-owner",
        featureBranch: duplicate.featureBranch,
        pullRequest: duplicate.pullRequest,
        filePaths: ["src/DEC-2.ts"],
        semanticWriteSet: emptyActiveWriteSet({ filesAndModules: ["src/DEC-2.ts"] }),
      });
      document.claims.push(second);
      document.digest = activeWorkLedgerDigest(document);
      expect(() => ActiveWorkLedger.restore(document, () => 100)).toThrow(duplicate.error);
    }
  });

  it("30 dependency claim rejects a missing predecessor reference", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
    expect(() => ledger.claim(claim("DEC-2", { dependencies: ["MISSING"] }), 0, MAIN)).toThrow(/does not reference active or merge-verified work/);
  });

  it("31 dependency update rejects a two-node cycle", () => {
    const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
    ledger.claim(claim("DEC-1"), 0, MAIN);
    ledger.claim(claim("DEC-2", { dependencies: ["DEC-1"] }), 1, MAIN);
    expect(() => ledger.update("DEC-1", "liam-dev", 2, { dependencies: ["DEC-2"] })).toThrow(/dependency cycle/);
    expect(ledger.machineJson().revision).toBe(2);
  });

  it("32 reverse dependency order fails preflight while predecessor is only merged", () => {
    const ledger = dependencyReady();
    expect(() => ledger.preflight(preflight({ claimId: "DEC-2", ledgerRevision: 5, pullRequest: 12 }))).toThrow(/dependency DEC-1 is not merge-verified/);
  });

  it("33 correct dependency order passes only after durable merge verification", () => {
    const ledger = dependencyReady();
    const predecessor = ledger.verifyMerged("DEC-1", 5, "verify-predecessor");
    expect(predecessor).toMatchObject({ claimId: "DEC-1", mergeSha: MERGE });
    expect(ledger.preflight(preflight({ claimId: "DEC-2", ledgerRevision: 6, pullRequest: 12 }))).toMatchObject({ claimId: "DEC-2", status: "review" });
  });

  it("34 restore requires and preserves durable dependency state", () => {
    const ledger = dependencyReady();
    ledger.verifyMerged("DEC-1", 5, "verify-predecessor");
    const document = ledger.machineJson();
    const durable = ledger.implementationLedger();
    expect(() => ActiveWorkLedger.restore(document, () => 100)).toThrow(/does not reference active or merge-verified work/);
    const restored = ActiveWorkLedger.restore(document, () => 100, durable);
    expect(restored.preflight(preflight({ claimId: "DEC-2", ledgerRevision: 6, pullRequest: 12 }))).toMatchObject({ claimId: "DEC-2" });
  });

  it("35 durable claim IDs cannot be reused by new active work", () => {
    const ledger = ready();
    ledger.markMerged("DEC-1", 2, MERGE);
    ledger.verifyMerged("DEC-1", 3, "verify-original");

    expect(() => ledger.claim(claim("DEC-1"), 4, MAIN)).toThrow(/already exists in durable Implementation Ledger/);
    expect(ledger.machineJson()).toMatchObject({ revision: 4, claims: [] });
    expect(() => ledger.preflight(preflight({ claimId: "DEC-2", ledgerRevision: 4, pullRequest: 12 }))).toThrow(/missing claim DEC-2/);
  });

  it("36 digest-valid restore rejects active and durable claim ID collision", () => {
    const active = new ActiveWorkLedger(undefined, COORD, () => 100);
    active.claim(claim("DEC-1"), 0, MAIN);
    const document = active.machineJson();
    const durableSource = ready();
    durableSource.markMerged("DEC-1", 2, MERGE);
    durableSource.verifyMerged("DEC-1", 3, "verify-original");
    const durable = durableSource.implementationLedger();

    expect(document.digest).toBe(activeWorkLedgerDigest(document));
    expect(() => ActiveWorkLedger.restore(document, () => 100, durable)).toThrow(/active and durable claim IDs must be disjoint/);
    expect(() => active.preflight(preflight({ claimId: "DEC-2", ledgerRevision: 1, pullRequest: 12 }))).toThrow(/missing claim DEC-2/);
  });
});

function ready(): ActiveWorkLedger {
  const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
  ledger.claim(claim(), 0, MAIN);
  ledger.bindApproval("DEC-1", 1, approval());
  return ledger;
}

function preflight(overrides: Partial<Parameters<ActiveWorkLedger["preflight"]>[0]> = {}): Parameters<ActiveWorkLedger["preflight"]>[0] {
  return {
    claimId: "DEC-1",
    ledgerRevision: 2,
    coordinationBranch: "coordination/active-work-ledger",
    expectedCoordinationHeadSha: COORD,
    fetchedCoordinationHeadSha: COORD,
    currentMainSha: MAIN,
    pullRequest: 11,
    pullRequestHeadSha: HEAD,
    now: 100,
    ...overrides,
  };
}

function dependencyReady(): ActiveWorkLedger {
  const ledger = new ActiveWorkLedger(undefined, COORD, () => 100);
  ledger.claim(claim("DEC-1"), 0, MAIN);
  ledger.claim(claim("DEC-2", { dependencies: ["DEC-1"] }), 1, MAIN);
  ledger.bindApproval("DEC-1", 2, approval());
  ledger.markMerged("DEC-1", 3, MERGE);
  ledger.bindApproval("DEC-2", 4, { ...approval(), receiptId: "approval-2" });
  return ledger;
}
