import { createHash } from "node:crypto";

export type Risk = "GREEN" | "AMBER" | "RED";
export type ClaimStatus = "claimed" | "active" | "review" | "merged" | "released" | "closed" | "expired" | "rescinded";

export interface SemanticWriteSet {
  filesAndModules: string[];
  apiAndEventContracts: string[];
  databaseObjectsAndMigrations: string[];
  configurationAndFlags: string[];
  generatedArtifactsAndLockfiles: string[];
  productionResources: string[];
}

export interface ClaimInput {
  ledgerId: string;
  productTruthIds: string[];
  repository: string;
  owner: string;
  reviewer: string;
  branch: string;
  worktreeId: string;
  baseSha: string;
  recoveryOwner: string;
  writeSet: SemanticWriteSet;
  dependencies: string[];
  incompatibleClaims: string[];
  acceptanceChecks: string[];
  rollout: string;
  rollbackUnit: string;
  productBehaviorChange: boolean;
  liamApprovalReceipt?: string;
  leaseMs?: number;
}

export interface Claim extends ClaimInput {
  claimId: string;
  status: ClaimStatus;
  claimedAt: number;
  lastCheckInAt: number;
  leaseExpiresAt: number;
  headSha?: string;
  prUrl?: string;
  mergeSha?: string;
  releaseArtifact?: string;
  productionReadback?: string;
  testedHeadSha?: string;
  approvedHeadSha?: string;
  approvedBy?: string;
  latestPusher?: string;
}

export interface Transfer {
  transferId: string;
  ledgerId: string;
  from: string;
  to: string;
  createdAt: number;
  expiresAt: number;
  status: "pending" | "accepted" | "rescinded" | "expired";
}

export interface RepoSnapshot {
  currentMainSha: string;
  headSha: string;
  headAncestors: string[];
  changedFiles: string[];
  changedContracts: string[];
  changedDatabaseObjects: string[];
  changedConfiguration: string[];
  changedGeneratedArtifacts: string[];
  changedProductionResources: string[];
  commitAuthors: string[];
}

export interface ReviewEvidence {
  headSha: string;
  testedHeadSha: string;
  approver: string;
  latestPusher: string;
  checks: Record<string, "pass" | "fail">;
  requiredChecks: string[];
  unresolvedThreads: number;
  baseIsCurrent: boolean;
  hasConflict: boolean;
  productApprovalReceipt?: string;
}

export interface DigestInput {
  repository: string;
  oldMainSha: string;
  newMainSha: string;
  landed: Array<{ pr: number; title: string; owner: string; ledgerId: string; productTruthIds: string[]; paths: string[] }>;
  releasedArtifact?: string;
  productionReadback?: string;
}

export interface UntrustedCiSandbox {
  event: "pull_request";
  tokenPermissions: Readonly<{ contents: "read"; pullRequests: "read"; actions: "none" }>;
  repositorySecrets: Readonly<Record<string, never>>;
  environmentSecrets: Readonly<Record<string, never>>;
  mutateRepository(operation: string): never;
}

export interface UntrustedCiRequest<T> {
  event: "pull_request" | "pull_request_target";
  requestedToken: "read" | "write";
  workflowChanged: boolean;
  ownerApprovedWorkflow: boolean;
  /** Host-side values prove that even available secrets are not injected. */
  availableRepositorySecrets: Record<string, string>;
  availableEnvironmentSecrets: Record<string, string>;
  fixture(sandbox: UntrustedCiSandbox): T;
}

const EMPTY_WRITE_SET: SemanticWriteSet = {
  filesAndModules: [],
  apiAndEventContracts: [],
  databaseObjectsAndMigrations: [],
  configurationAndFlags: [],
  generatedArtifactsAndLockfiles: [],
  productionResources: [],
};

const FULL_SHA = /^[0-9a-f]{40}$/;
const BRANCH = /^[a-z0-9][a-z0-9._-]*\/[A-Za-z0-9._-]+-[A-Za-z0-9._-]+$/;
const INTERNAL = /(cortextos|\/root\/|bus\b|agent topology|dashboard|\.env\b|secret)/i;

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function normalizedWriteSet(input: SemanticWriteSet): SemanticWriteSet {
  const result = {} as SemanticWriteSet;
  for (const key of Object.keys(EMPTY_WRITE_SET) as Array<keyof SemanticWriteSet>) result[key] = unique(input[key] ?? []);
  return result;
}

function intersection(a: string[], b: string[]): string[] {
  const right = new Set(b);
  return a.filter((item) => right.has(item));
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function writeSetContains(declared: SemanticWriteSet, actual: SemanticWriteSet): string[] {
  const escapes: string[] = [];
  for (const key of Object.keys(EMPTY_WRITE_SET) as Array<keyof SemanticWriteSet>) {
    const allowed = new Set(declared[key]);
    for (const item of actual[key]) if (!allowed.has(item)) escapes.push(`${key}:${item}`);
  }
  return escapes;
}

export function classifyClaims(a: Pick<ClaimInput, "ledgerId" | "writeSet" | "dependencies" | "incompatibleClaims">, b: Pick<ClaimInput, "ledgerId" | "writeSet" | "dependencies" | "incompatibleClaims">): { risk: Risk; reasons: string[] } {
  const reasons: string[] = [];
  const redReasons: string[] = [];
  if (a.incompatibleClaims.includes(b.ledgerId) || b.incompatibleClaims.includes(a.ledgerId)) redReasons.push("declared incompatible claim");
  const redKeys: Array<keyof SemanticWriteSet> = ["filesAndModules", "databaseObjectsAndMigrations", "configurationAndFlags", "generatedArtifactsAndLockfiles", "productionResources"];
  for (const key of redKeys) {
    const overlap = intersection(a.writeSet[key], b.writeSet[key]);
    if (overlap.length) redReasons.push(`${key} overlap: ${overlap.join(",")}`);
  }
  const contractOverlap = intersection(a.writeSet.apiAndEventContracts, b.writeSet.apiAndEventContracts);
  if (contractOverlap.length) {
    const critical = contractOverlap.some((value) => /auth|safety|privacy|global|routing|prompt/i.test(value));
    reasons.push(`${critical ? "critical " : ""}contract overlap: ${contractOverlap.join(",")}`);
    if (critical) return { risk: "RED", reasons: [...redReasons, ...reasons] };
  }
  if (redReasons.length) return { risk: "RED", reasons: [...redReasons, ...reasons] };
  if (a.dependencies.includes(b.ledgerId) || b.dependencies.includes(a.ledgerId) || contractOverlap.length) {
    return { risk: "AMBER", reasons: contractOverlap.length ? reasons : ["directed dependency"] };
  }
  return { risk: "GREEN", reasons: [] };
}

export class WorkflowCoordinator {
  private readonly claims = new Map<string, Claim>();
  private readonly transfers = new Map<string, Transfer>();
  private sequence = 0;
  private mergeHolder?: string;
  private deployHolder?: string;

  constructor(private readonly now: () => number = Date.now) {}

  static authorizeOnboarding(input: { owner: string; isOrganization: boolean; personalWriteAcceptance?: string; rulesVerified: boolean }): "organization" | "personal-write" {
    assert(input.rulesVerified, "ruleset verification required before invitation");
    if (input.isOrganization) return "organization";
    assert(input.owner === "Kayden-sudo", "unexpected personal owner");
    assert(input.personalWriteAcceptance?.trim(), "explicit Liam acceptance of personal repository Write required");
    return "personal-write";
  }

  claim(input: ClaimInput, mainAncestors: string[]): Claim {
    assert(FULL_SHA.test(input.baseSha), "base SHA must be a full 40-character lowercase SHA");
    assert(mainAncestors.includes(input.baseSha), "base SHA is not an ancestor of main");
    assert(BRANCH.test(input.branch), "branch must be owner/ledger-id-slug");
    assert(input.owner !== input.reviewer, "reviewer must be independent from owner");
    assert(!this.claims.has(input.ledgerId), `ledger item ${input.ledgerId} already claimed`);
    assert(!this.activeClaims().some((claim) => claim.branch === input.branch), `branch ${input.branch} already claimed`);
    assert(!this.activeClaims().some((claim) => claim.worktreeId === input.worktreeId), `worktree ${input.worktreeId} already claimed`);
    assert(input.acceptanceChecks.length > 0, "acceptance checks required");
    assert(input.rollbackUnit.trim(), "rollback unit required");
    assert(input.rollout.trim(), "rollout required");
    if (input.productBehaviorChange) assert(input.liamApprovalReceipt?.trim(), "Liam product approval receipt required");

    const normalized: ClaimInput = { ...input, writeSet: normalizedWriteSet(input.writeSet), dependencies: unique(input.dependencies), incompatibleClaims: unique(input.incompatibleClaims) };
    for (const existing of this.activeClaims()) {
      const classification = classifyClaims(normalized, existing);
      if (classification.risk === "RED") throw new Error(`RED overlap with ${existing.ledgerId}: ${classification.reasons.join("; ")}`);
      if (classification.risk === "AMBER") {
        assert(normalized.dependencies.includes(existing.ledgerId) || existing.dependencies.includes(normalized.ledgerId), `AMBER overlap with ${existing.ledgerId} requires a directed dependency`);
      }
    }
    this.assertAcyclic(normalized.ledgerId, normalized.dependencies);
    const timestamp = this.now();
    const claim: Claim = {
      ...normalized,
      claimId: this.nextId("claim", timestamp),
      status: "active",
      claimedAt: timestamp,
      lastCheckInAt: timestamp,
      leaseExpiresAt: timestamp + (input.leaseMs ?? 8 * 60 * 60 * 1000),
    };
    this.claims.set(claim.ledgerId, claim);
    return structuredClone(claim);
  }

  get(ledgerId: string): Claim | undefined {
    const claim = this.claims.get(ledgerId);
    if (claim && claim.status === "active" && claim.leaseExpiresAt <= this.now()) claim.status = "expired";
    return claim ? structuredClone(claim) : undefined;
  }

  checkIn(ledgerId: string, owner: string, leaseMs = 8 * 60 * 60 * 1000): Claim {
    const claim = this.requireActive(ledgerId);
    assert(claim.owner === owner, "only current owner may renew lease");
    claim.lastCheckInAt = this.now();
    claim.leaseExpiresAt = claim.lastCheckInAt + leaseMs;
    return structuredClone(claim);
  }

  createTransfer(ledgerId: string, from: string, to: string, leaseMs = 5 * 60 * 1000): Transfer {
    const claim = this.requireActive(ledgerId);
    assert(claim.owner === from, "only current owner may transfer");
    const createdAt = this.now();
    const transfer: Transfer = { transferId: this.nextId("transfer", createdAt), ledgerId, from, to, createdAt, expiresAt: createdAt + leaseMs, status: "pending" };
    this.transfers.set(transfer.transferId, transfer);
    return structuredClone(transfer);
  }

  rescindTransfer(transferId: string, sender: string): void {
    const transfer = this.requireTransfer(transferId);
    assert(transfer.from === sender, "only transfer sender may rescind");
    assert(transfer.status === "pending", "only pending transfer may be rescinded");
    transfer.status = "rescinded";
  }

  acceptTransfer(transferId: string, recipient: string): Claim {
    const transfer = this.requireTransfer(transferId);
    if (transfer.status === "pending" && transfer.expiresAt <= this.now()) transfer.status = "expired";
    assert(transfer.status === "pending", `transfer is ${transfer.status}`);
    assert(transfer.to === recipient, "wrong transfer recipient");
    const claim = this.requireActive(transfer.ledgerId);
    assert(claim.owner === transfer.from, "claim ownership changed before transfer acceptance");
    claim.owner = recipient;
    claim.lastCheckInAt = this.now();
    claim.leaseExpiresAt = claim.lastCheckInAt + 8 * 60 * 60 * 1000;
    transfer.status = "accepted";
    return structuredClone(claim);
  }

  validateDivergence(ledgerId: string, snapshot: RepoSnapshot): string[] {
    const claim = this.requireActive(ledgerId);
    const alarms: string[] = [];
    if (!snapshot.headAncestors.includes(claim.baseSha)) alarms.push("claimed base is not an ancestor of head");
    if (!snapshot.headAncestors.includes(snapshot.currentMainSha) && snapshot.currentMainSha !== snapshot.headSha) alarms.push("branch is behind or diverged from current main");
    if (snapshot.commitAuthors.some((author) => author !== claim.owner)) alarms.push("commit author outside claim owner");
    const actual: SemanticWriteSet = {
      filesAndModules: unique(snapshot.changedFiles),
      apiAndEventContracts: unique(snapshot.changedContracts),
      databaseObjectsAndMigrations: unique(snapshot.changedDatabaseObjects),
      configurationAndFlags: unique(snapshot.changedConfiguration),
      generatedArtifactsAndLockfiles: unique(snapshot.changedGeneratedArtifacts),
      productionResources: unique(snapshot.changedProductionResources),
    };
    alarms.push(...writeSetContains(claim.writeSet, actual).map((escape) => `undeclared write: ${escape}`));
    return alarms;
  }

  bindHead(ledgerId: string, owner: string, snapshot: RepoSnapshot): Claim {
    const claim = this.requireActive(ledgerId);
    assert(claim.owner === owner, "only owner may bind head");
    const alarms = this.validateDivergence(ledgerId, snapshot);
    assert(alarms.length === 0, alarms.join("; "));
    claim.headSha = snapshot.headSha;
    return structuredClone(claim);
  }

  approve(ledgerId: string, evidence: ReviewEvidence): Claim {
    const claim = this.requireActive(ledgerId);
    assert(claim.headSha === evidence.headSha, "review head differs from claimed head");
    assert(evidence.testedHeadSha === evidence.headSha, "tests are not bound to exact review head");
    assert(evidence.approver !== claim.owner && evidence.approver !== evidence.latestPusher, "approval is not independent");
    assert(evidence.unresolvedThreads === 0, "unresolved review threads");
    assert(evidence.baseIsCurrent, "base is stale");
    assert(!evidence.hasConflict, "branch has conflicts");
    for (const check of evidence.requiredChecks) assert(evidence.checks[check] === "pass", `required check failed or missing: ${check}`);
    if (claim.productBehaviorChange) assert(evidence.productApprovalReceipt === claim.liamApprovalReceipt, "product approval receipt missing or mismatched");
    claim.status = "review";
    claim.testedHeadSha = evidence.testedHeadSha;
    claim.approvedHeadSha = evidence.headSha;
    claim.approvedBy = evidence.approver;
    claim.latestPusher = evidence.latestPusher;
    return structuredClone(claim);
  }

  recordPush(ledgerId: string, pusher: string, headSha: string): Claim {
    assert(FULL_SHA.test(headSha), "pushed head SHA must be full");
    const claim = this.claims.get(ledgerId);
    assert(claim && ["active", "review"].includes(claim.status), "claim cannot accept a push in current status");
    claim.headSha = headSha;
    claim.latestPusher = pusher;
    if (claim.status === "review") {
      claim.status = "active";
      claim.approvedHeadSha = undefined;
      claim.approvedBy = undefined;
      claim.testedHeadSha = undefined;
    }
    return structuredClone(claim);
  }

  acquireMerge(ledgerId: string): void {
    const claim = this.requireStatus(ledgerId, "review");
    assert(claim.approvedHeadSha === claim.headSha && claim.testedHeadSha === claim.headSha, "review/test freshness lost");
    assert(!this.mergeHolder || this.mergeHolder === ledgerId, `merge serialized by ${this.mergeHolder}`);
    this.mergeHolder = ledgerId;
  }

  markMerged(ledgerId: string, mergeSha: string): Claim {
    assert(this.mergeHolder === ledgerId, "merge lock not held");
    assert(FULL_SHA.test(mergeSha), "merge SHA must be full");
    const claim = this.requireStatus(ledgerId, "review");
    claim.status = "merged";
    claim.mergeSha = mergeSha;
    this.mergeHolder = undefined;
    return structuredClone(claim);
  }

  acquireDeploy(ledgerId: string, artifact: string, authorized: boolean): void {
    const claim = this.requireStatus(ledgerId, "merged");
    assert(authorized, "explicit deployment authority required");
    assert(artifact.trim(), "immutable artifact identity required");
    assert(!this.deployHolder || this.deployHolder === ledgerId, `deployment serialized by ${this.deployHolder}`);
    this.deployHolder = ledgerId;
    claim.releaseArtifact = artifact;
  }

  markReleased(ledgerId: string, servedReadback: string): Claim {
    assert(this.deployHolder === ledgerId, "deploy lock not held");
    assert(servedReadback.trim(), "served production readback required");
    const claim = this.requireStatus(ledgerId, "merged");
    claim.status = "released";
    claim.productionReadback = servedReadback;
    this.deployHolder = undefined;
    return structuredClone(claim);
  }

  rollback(ledgerId: string, lastKnownGoodArtifact: string, servedReadback: string): Claim {
    const claim = this.claims.get(ledgerId);
    assert(claim, "claim not found");
    assert(lastKnownGoodArtifact.trim() && servedReadback.trim(), "rollback requires artifact and served readback");
    claim.status = "closed";
    claim.releaseArtifact = lastKnownGoodArtifact;
    claim.productionReadback = servedReadback;
    if (this.deployHolder === ledgerId) this.deployHolder = undefined;
    return structuredClone(claim);
  }

  nightlyDigest(input: DigestInput): { markdown: string; digestSha: string } {
    const serialized = JSON.stringify(input);
    assert(!INTERNAL.test(serialized), "digest contains internal/cortextOS/secret material");
    assert(FULL_SHA.test(input.oldMainSha) && FULL_SHA.test(input.newMainSha), "digest requires full SHAs");
    const markdown = input.oldMainSha === input.newMainSha
      ? `No upstream changes since ${input.oldMainSha}.`
      : [
          `Repository: ${input.repository}`,
          `Main: ${input.oldMainSha} -> ${input.newMainSha}`,
          ...input.landed.map((item) => `PR #${item.pr} ${item.title} | owner=${item.owner} | ledger=${item.ledgerId} | truth=${item.productTruthIds.join(",")} | paths=${item.paths.join(",")}`),
          `Released artifact: ${input.releasedArtifact ?? "UNKNOWN"}`,
          `Production readback: ${input.productionReadback ?? "UNKNOWN (main is not production)"}`,
        ].join("\n");
    return { markdown, digestSha: createHash("sha256").update(markdown).digest("hex") };
  }

  runUntrustedCi<T>(request: UntrustedCiRequest<T>): { result: T; effectiveToken: "read"; injectedSecretNames: string[]; repositoryMutated: false } {
    assert(request.event === "pull_request", "pull_request_target is forbidden for untrusted proposed code");
    if (request.workflowChanged) assert(request.ownerApprovedWorkflow, "workflow changes require owner approval before execution");
    const sandbox: UntrustedCiSandbox = Object.freeze({
      event: "pull_request" as const,
      tokenPermissions: Object.freeze({ contents: "read" as const, pullRequests: "read" as const, actions: "none" as const }),
      repositorySecrets: Object.freeze({}) as Readonly<Record<string, never>>,
      environmentSecrets: Object.freeze({}) as Readonly<Record<string, never>>,
      mutateRepository(operation: string): never {
        throw new Error(`untrusted CI repository mutation denied: ${operation}`);
      },
    });
    // requestedToken and available*Secrets are deliberately host-side only. The
    // fixture receives the fixed sandbox above, never these capabilities.
    const result = request.fixture(sandbox);
    return { result, effectiveToken: "read", injectedSecretNames: [], repositoryMutated: false };
  }

  offboard(identity: string): { closedClaims: string[]; checklist: string[] } {
    const closedClaims: string[] = [];
    for (const claim of this.claims.values()) {
      if (claim.owner === identity && ["claimed", "active", "review"].includes(claim.status)) {
        claim.status = "closed";
        closedClaims.push(claim.ledgerId);
      }
    }
    return {
      closedClaims: closedClaims.sort(),
      checklist: ["remove collaborator access", "revoke credentials", "close or transfer branches and PRs", "obtain contractual local-copy deletion receipt"],
    };
  }

  private activeClaims(): Claim[] {
    for (const claim of this.claims.values()) if (claim.status === "active" && claim.leaseExpiresAt <= this.now()) claim.status = "expired";
    return [...this.claims.values()].filter((claim) => ["claimed", "active", "review"].includes(claim.status));
  }

  private assertAcyclic(newId: string, dependencies: string[]): void {
    const graph = new Map<string, string[]>();
    for (const claim of this.claims.values()) graph.set(claim.ledgerId, claim.dependencies);
    graph.set(newId, dependencies);
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string): void => {
      if (visiting.has(id)) throw new Error(`dependency cycle at ${id}`);
      if (visited.has(id)) return;
      visiting.add(id);
      for (const dependency of graph.get(id) ?? []) if (graph.has(dependency)) visit(dependency);
      visiting.delete(id);
      visited.add(id);
    };
    for (const id of graph.keys()) visit(id);
  }

  private requireActive(ledgerId: string): Claim {
    const claim = this.get(ledgerId);
    assert(claim, `claim ${ledgerId} not found`);
    assert(claim.status === "active", `claim is ${claim.status}`);
    return this.claims.get(ledgerId)!;
  }

  private requireStatus(ledgerId: string, status: ClaimStatus): Claim {
    const claim = this.claims.get(ledgerId);
    assert(claim, `claim ${ledgerId} not found`);
    assert(claim.status === status, `claim must be ${status}, is ${claim.status}`);
    return claim;
  }

  private requireTransfer(transferId: string): Transfer {
    const transfer = this.transfers.get(transferId);
    assert(transfer, "transfer not found");
    return transfer;
  }

  private nextId(kind: string, timestamp: number): string {
    this.sequence += 1;
    return `${kind}-${timestamp.toString(36)}-${this.sequence.toString(36).padStart(6, "0")}`;
  }
}

export function emptyWriteSet(overrides: Partial<SemanticWriteSet> = {}): SemanticWriteSet {
  return normalizedWriteSet({ ...EMPTY_WRITE_SET, ...overrides });
}
