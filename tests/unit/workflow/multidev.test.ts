import { describe, expect, it } from "vitest";
import { WorkflowCoordinator, classifyClaims, emptyWriteSet, type ClaimInput, type RepoSnapshot, type ReviewEvidence } from "../../../src/workflow/multidev.js";

const SHA_A = "a".repeat(40);
const SHA_B = "b".repeat(40);
const SHA_C = "c".repeat(40);

function input(id: string, overrides: Partial<ClaimInput> = {}): ClaimInput {
  return {
    ledgerId: id,
    productTruthIds: ["PT-001"],
    repository: "Kayden-sudo/nika-brain",
    owner: `owner-${id}`,
    reviewer: `reviewer-${id}`,
    branch: `owner/${id}-feature`,
    worktreeId: `wt-${id}`,
    baseSha: SHA_A,
    recoveryOwner: "nika",
    writeSet: emptyWriteSet({ filesAndModules: [`src/${id}.ts`] }),
    dependencies: [],
    incompatibleClaims: [],
    acceptanceChecks: ["unit"],
    rollout: "dark flag",
    rollbackUnit: "revert commit",
    productBehaviorChange: false,
    ...overrides,
  };
}

function snapshot(overrides: Partial<RepoSnapshot> = {}): RepoSnapshot {
  return {
    currentMainSha: SHA_A,
    headSha: SHA_B,
    headAncestors: [SHA_A],
    changedFiles: ["src/L1.ts"],
    changedContracts: [],
    changedDatabaseObjects: [],
    changedConfiguration: [],
    changedGeneratedArtifacts: [],
    changedProductionResources: [],
    commitAuthors: ["owner-L1"],
    ...overrides,
  };
}

function review(overrides: Partial<ReviewEvidence> = {}): ReviewEvidence {
  return {
    headSha: SHA_B,
    testedHeadSha: SHA_B,
    approver: "independent-reviewer",
    latestPusher: "owner-L1",
    checks: { unit: "pass", typecheck: "pass" },
    requiredChecks: ["unit", "typecheck"],
    unresolvedThreads: 0,
    baseIsCurrent: true,
    hasConflict: false,
    ...overrides,
  };
}

describe("settled multi-developer workflow — 23 biting acceptance tests", () => {
  it("01 reality preflight distinguishes personal owner from organization", () => {
    expect(() => WorkflowCoordinator.authorizeOnboarding({ owner: "Kayden-sudo", isOrganization: false, rulesVerified: true })).toThrow(/explicit Liam acceptance/);
    expect(WorkflowCoordinator.authorizeOnboarding({ owner: "nika-org", isOrganization: true, rulesVerified: true })).toBe("organization");
  });

  it("02 no phantom private-fork path exists for personal owner", () => {
    expect(() => WorkflowCoordinator.authorizeOnboarding({ owner: "Kayden-sudo", isOrganization: false, rulesVerified: false, personalWriteAcceptance: "approved" })).toThrow(/ruleset verification/);
  });

  it("03 personal fallback is truthfully repository-wide Write", () => {
    expect(WorkflowCoordinator.authorizeOnboarding({ owner: "Kayden-sudo", isOrganization: false, rulesVerified: true, personalWriteAcceptance: "Liam receipt 123" })).toBe("personal-write");
  });

  it("04 owner-decision gate fails closed without Liam receipt", () => {
    expect(() => WorkflowCoordinator.authorizeOnboarding({ owner: "Kayden-sudo", isOrganization: false, rulesVerified: true, personalWriteAcceptance: "" })).toThrow();
  });

  it("05 main protection is a mandatory preflight, never policy-only", () => {
    expect(() => WorkflowCoordinator.authorizeOnboarding({ owner: "nika-org", isOrganization: true, rulesVerified: false })).toThrow(/ruleset/);
  });

  it("06 unexpected owner/settings capability blocks onboarding", () => {
    expect(() => WorkflowCoordinator.authorizeOnboarding({ owner: "someone-else", isOrganization: false, rulesVerified: true, personalWriteAcceptance: "yes" })).toThrow(/unexpected personal owner/);
  });

  it("07 branch claim requires isolated worktree, exact branch shape, independent reviewer, and complete fields", () => {
    const flow = new WorkflowCoordinator(() => 100);
    expect(flow.claim(input("L1"), [SHA_A])).toMatchObject({ ledgerId: "L1", status: "active", baseSha: SHA_A, worktreeId: "wt-L1" });
    expect(() => new WorkflowCoordinator().claim(input("L2", { branch: "main" }), [SHA_A])).toThrow(/branch/);
    expect(() => new WorkflowCoordinator().claim(input("L3", { reviewer: "owner-L3" }), [SHA_A])).toThrow(/independent/);
  });

  it("08 atomic leases allow one RED-surface claimant and reject expired transfer", () => {
    let now = 1_000;
    const flow = new WorkflowCoordinator(() => now);
    flow.claim(input("L1", { writeSet: emptyWriteSet({ databaseObjectsAndMigrations: ["recruit.email"] }) }), [SHA_A]);
    expect(() => flow.claim(input("L2", { writeSet: emptyWriteSet({ databaseObjectsAndMigrations: ["recruit.email"] }) }), [SHA_A])).toThrow(/RED overlap/);
    const transfer = flow.createTransfer("L1", "owner-L1", "ali", 10);
    now += 11;
    expect(() => flow.acceptTransfer(transfer.transferId, "ali")).toThrow(/expired/);
  });

  it("09 base pin rejects abbreviated, nonexistent, and non-main-ancestor SHAs", () => {
    const flow = new WorkflowCoordinator();
    expect(() => flow.claim(input("L1", { baseSha: "abc123" }), [SHA_A])).toThrow(/full 40/);
    expect(() => flow.claim(input("L2", { baseSha: SHA_B }), [SHA_A])).toThrow(/not an ancestor/);
  });

  it("10 frozen-clock claim and transfer IDs stay distinct and rescinded transfer cannot execute", () => {
    const flow = new WorkflowCoordinator(() => 7);
    const c1 = flow.claim(input("L1"), [SHA_A]);
    const c2 = flow.claim(input("L2"), [SHA_A]);
    expect(c1.claimId).not.toBe(c2.claimId);
    const t1 = flow.createTransfer("L1", "owner-L1", "ali");
    const t2 = flow.createTransfer("L2", "owner-L2", "ali");
    expect(t1.transferId).not.toBe(t2.transferId);
    flow.rescindTransfer(t1.transferId, "owner-L1");
    expect(() => flow.acceptTransfer(t1.transferId, "ali")).toThrow(/rescinded/);
  });

  it("11 complete semantic write-set escape blocks head binding", () => {
    const flow = new WorkflowCoordinator();
    flow.claim(input("L1"), [SHA_A]);
    expect(() => flow.bindHead("L1", "owner-L1", snapshot({ changedContracts: ["event:rsvp"] }))).toThrow(/undeclared write.*apiAndEventContracts/);
  });

  it("12 semantic overlap classifies same contract AMBER and critical contract RED despite different files", () => {
    const a = input("A", { writeSet: emptyWriteSet({ filesAndModules: ["a.ts"], apiAndEventContracts: ["event:rsvp"] }), dependencies: ["B"] });
    const b = input("B", { writeSet: emptyWriteSet({ filesAndModules: ["b.ts"], apiAndEventContracts: ["event:rsvp"] }) });
    expect(classifyClaims(a, b).risk).toBe("AMBER");
    a.writeSet.apiAndEventContracts = ["safety:minor"];
    b.writeSet.apiAndEventContracts = ["safety:minor"];
    expect(classifyClaims(a, b).risk).toBe("RED");
  });

  it("13 new head after approval is stale and cannot acquire merge", () => {
    const flow = readyForReview();
    flow.approve("L1", review());
    const claim = flow.recordPush("L1", "owner-L1", SHA_C);
    expect(claim).toMatchObject({ status: "active", headSha: SHA_C });
    expect(claim.approvedHeadSha).toBeUndefined();
    expect(() => flow.acquireMerge("L1")).toThrow(/must be review/);
  });

  it("14 author/latest pusher cannot independently approve, merge, or deploy", () => {
    const flow = readyForReview();
    expect(() => flow.approve("L1", review({ approver: "owner-L1" }))).toThrow(/independent/);
    expect(() => flow.acquireMerge("L1")).toThrow(/must be review/);
    expect(() => flow.acquireDeploy("L1", "artifact", true)).toThrow(/must be merged/);
  });

  it("15 untrusted CI gets no secrets or write token and malicious exfiltration/mutation fails", () => {
    const flow = readyForReview();
    expect(() => flow.approve("L1", review({ checks: { unit: "pass", typecheck: "fail" } }))).toThrow(/typecheck/);
    const execution = flow.runUntrustedCi({
      event: "pull_request",
      requestedToken: "write",
      workflowChanged: false,
      ownerApprovedWorkflow: false,
      availableRepositorySecrets: { PROD_TOKEN: "repo-secret-value" },
      availableEnvironmentSecrets: { DEPLOY_KEY: "environment-secret-value" },
      fixture: (sandbox) => {
        const leaked = [sandbox.repositorySecrets.PROD_TOKEN, sandbox.environmentSecrets.DEPLOY_KEY].filter(Boolean);
        let mutationDenied = false;
        try { sandbox.mutateRepository("force-push main"); } catch (error) { mutationDenied = /mutation denied/.test(String(error)); }
        return { leaked, mutationDenied, permissions: sandbox.tokenPermissions };
      },
    });
    expect(execution).toMatchObject({ effectiveToken: "read", injectedSecretNames: [], repositoryMutated: false });
    expect(execution.result).toEqual({ leaked: [], mutationDenied: true, permissions: { contents: "read", pullRequests: "read", actions: "none" } });
    expect(JSON.stringify(execution)).not.toContain("repo-secret-value");
    expect(JSON.stringify(execution)).not.toContain("environment-secret-value");
    expect(() => flow.runUntrustedCi({ event: "pull_request_target", requestedToken: "read", workflowChanged: false, ownerApprovedWorkflow: false, availableRepositorySecrets: {}, availableEnvironmentSecrets: {}, fixture: () => null })).toThrow(/forbidden/);
    expect(() => flow.runUntrustedCi({ event: "pull_request", requestedToken: "read", workflowChanged: true, ownerApprovedWorkflow: false, availableRepositorySecrets: {}, availableEnvironmentSecrets: {}, fixture: () => null })).toThrow(/owner approval/);
  });

  it("16 each failing freshness/review gate blocks independently", () => {
    for (const mutation of [
      { unresolvedThreads: 1 },
      { baseIsCurrent: false },
      { hasConflict: true },
      { testedHeadSha: SHA_C },
    ] as Partial<ReviewEvidence>[]) {
      const flow = readyForReview();
      expect(() => flow.approve("L1", review(mutation))).toThrow();
    }
  });

  it("17 cross-repository dependencies are AMBER and require directed order", () => {
    const producer = input("API", { repository: "Kayden-sudo/nika-api", writeSet: emptyWriteSet({ apiAndEventContracts: ["api:v2"] }) });
    const consumer = input("BRAIN", { repository: "Kayden-sudo/nika-brain", writeSet: emptyWriteSet({ apiAndEventContracts: ["api:v2"] }), dependencies: ["API"] });
    expect(classifyClaims(producer, consumer).risk).toBe("AMBER");
    const missingOrder = { ...consumer, dependencies: [] };
    expect(classifyClaims(producer, missingOrder).risk).toBe("AMBER");
    const flow = new WorkflowCoordinator();
    flow.claim(producer, [SHA_A]);
    expect(() => flow.claim(missingOrder, [SHA_A])).toThrow(/directed dependency/);
  });

  it("18 migration surface is serialized as RED", () => {
    const a = input("A", { writeSet: emptyWriteSet({ databaseObjectsAndMigrations: ["recruit.status"] }) });
    const b = input("B", { writeSet: emptyWriteSet({ databaseObjectsAndMigrations: ["recruit.status"] }) });
    expect(classifyClaims(a, b)).toMatchObject({ risk: "RED" });
  });

  it("19 nightly digest is nonmutating, reports old/new/release truth, and emits no-change receipt", () => {
    const flow = new WorkflowCoordinator();
    const changed = flow.nightlyDigest({ repository: "Kayden-sudo/nika-brain", oldMainSha: SHA_A, newMainSha: SHA_B, landed: [{ pr: 1, title: "Add API", owner: "ali", ledgerId: "L1", productTruthIds: ["PT-1"], paths: ["src/api.ts"] }] });
    expect(changed.markdown).toContain("UNKNOWN (main is not production)");
    expect(changed.digestSha).toHaveLength(64);
    expect(flow.nightlyDigest({ repository: "Kayden-sudo/nika-brain", oldMainSha: SHA_A, newMainSha: SHA_A, landed: [] }).markdown).toContain("No upstream changes");
  });

  it("20 merge does not mark production; immutable artifact plus served readback does", () => {
    const flow = approved();
    flow.acquireMerge("L1");
    const merged = flow.markMerged("L1", SHA_C);
    expect(merged.status).toBe("merged");
    expect(merged.productionReadback).toBeUndefined();
    flow.acquireDeploy("L1", "sha256:artifact", true);
    expect(flow.markReleased("L1", "served:sha256:artifact")).toMatchObject({ status: "released", releaseArtifact: "sha256:artifact" });
  });

  it("21 rollback requires last-known-good artifact and served readback, not Git revert", () => {
    const flow = approved();
    flow.acquireMerge("L1");
    flow.markMerged("L1", SHA_C);
    expect(() => flow.rollback("L1", "", "git revert")).toThrow(/artifact and served readback/);
    expect(flow.rollback("L1", "sha256:lkg", "served:sha256:lkg")).toMatchObject({ status: "closed", releaseArtifact: "sha256:lkg" });
  });

  it("22 digest rejects cortextOS paths, topology, secrets, and internal links", () => {
    const flow = new WorkflowCoordinator();
    for (const title of ["/root/private", "cortextos bus", "dashboard link", "SECRET value"]) {
      expect(() => flow.nightlyDigest({ repository: "Kayden-sudo/nika-brain", oldMainSha: SHA_A, newMainSha: SHA_B, landed: [{ pr: 1, title, owner: "ali", ledgerId: "L1", productTruthIds: [], paths: [] }] })).toThrow(/internal/);
    }
  });

  it("23 offboarding closes active work and returns access, credential, PR, and local-copy receipts", () => {
    const flow = new WorkflowCoordinator();
    flow.claim(input("L1", { owner: "ali" }), [SHA_A]);
    const result = flow.offboard("ali");
    expect(result.closedClaims).toEqual(["L1"]);
    expect(result.checklist).toEqual(expect.arrayContaining([expect.stringMatching(/remove collaborator/), expect.stringMatching(/revoke/), expect.stringMatching(/branches and PRs/), expect.stringMatching(/local-copy deletion/)]));
    expect(flow.get("L1")?.status).toBe("closed");
  });
});

function readyForReview(): WorkflowCoordinator {
  const flow = new WorkflowCoordinator();
  flow.claim(input("L1"), [SHA_A]);
  flow.bindHead("L1", "owner-L1", snapshot());
  return flow;
}

function approved(): WorkflowCoordinator {
  const flow = readyForReview();
  flow.approve("L1", review());
  return flow;
}
