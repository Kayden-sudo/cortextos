import { createHash } from "node:crypto";

export type ActiveWorkStatus = "claimed" | "active" | "review" | "merged-awaiting-verification";

export interface ActiveSemanticWriteSet {
  filesAndModules: string[];
  apiAndEventContracts: string[];
  databaseObjectsAndMigrations: string[];
  configurationAndFlags: string[];
  generatedArtifactsAndLockfiles: string[];
  productionResources: string[];
}

export interface ActiveWorkClaimInput {
  claimId: string;
  decisionIds: string[];
  productTruthIds: string[];
  repository: string;
  ownerIdentity: string;
  actorIdentity: string;
  developerIdentity: string;
  baseSha: string;
  featureBranch: string;
  pullRequest: number;
  pullRequestHeadSha: string;
  filePaths: string[];
  semanticWriteSet: ActiveSemanticWriteSet;
  dependencies: string[];
  leaseMs?: number;
}

export interface ApprovalBinding {
  receiptId: string;
  approvedHeadSha: string;
  approvedAt: number;
  expiresAt: number;
  approverIdentity: string;
}

export interface ActiveWorkClaim extends ActiveWorkClaimInput {
  status: ActiveWorkStatus;
  createdAt: number;
  updatedAt: number;
  leaseExpiresAt: number;
  approval?: ApprovalBinding;
  mergeSha?: string;
}

export interface ActiveWorkLedgerDocument {
  schemaVersion: 1;
  coordinationBranch: string;
  revision: number;
  updatedAt: number;
  coordinationHeadSha: string;
  claims: ActiveWorkClaim[];
  digest: string;
}

export interface ImplementationLedgerEntry {
  claimId: string;
  decisionIds: string[];
  productTruthIds: string[];
  repository: string;
  ownerIdentity: string;
  featureBranch: string;
  pullRequest: number;
  pullRequestHeadSha: string;
  mergeSha: string;
  verificationReceipt: string;
  verifiedAt: number;
  filePaths: string[];
  semanticWriteSet: ActiveSemanticWriteSet;
}

export interface PreflightInput {
  claimId: string;
  ledgerRevision: number;
  coordinationBranch: string;
  expectedCoordinationHeadSha: string;
  fetchedCoordinationHeadSha: string;
  currentMainSha: string;
  pullRequest: number;
  pullRequestHeadSha: string;
  now?: number;
}

const SHA = /^[0-9a-f]{40}$/;
const IDENTITY = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const BRANCH = /^(?:coordination|feature|fix|chore|docs)\/[A-Za-z0-9._-]+$/;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const FORBIDDEN = /(cortextos|\/root\/|\.env(?:\b|\/)|secret|token|password|api[_-]?key|telegram|chat[_-]?id|@[A-Za-z0-9_]+|\+[0-9][0-9 ()-]{7,}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i;
const WRITE_KEYS: Array<keyof ActiveSemanticWriteSet> = [
  "filesAndModules",
  "apiAndEventContracts",
  "databaseObjectsAndMigrations",
  "configurationAndFlags",
  "generatedArtifactsAndLockfiles",
  "productionResources",
];

function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function normalizeWriteSet(value: ActiveSemanticWriteSet): ActiveSemanticWriteSet {
  const normalized = {} as ActiveSemanticWriteSet;
  for (const key of WRITE_KEYS) normalized[key] = unique(value[key] ?? []);
  return normalized;
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key !== "digest")
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function digest(value: unknown): string {
  return createHash("sha256").update(stable(value)).digest("hex");
}

export function activeWorkLedgerDigest(value: unknown): string {
  return digest(value);
}

function publicSafe(value: unknown, label: string): void {
  const serialized = JSON.stringify(value);
  const match = serialized.match(FORBIDDEN)?.[0];
  ensure(!match, `${label} contains secret, PII, or cortextOS material: ${match ?? "UNKNOWN"}`);
}

function overlap(left: string[], right: string[]): string[] {
  const values = new Set(right);
  return left.filter((item) => values.has(item));
}

function semanticOverlaps(left: ActiveWorkClaim, right: ActiveWorkClaim): string[] {
  const reasons: string[] = [];
  for (const key of WRITE_KEYS) {
    const shared = overlap(left.semanticWriteSet[key], right.semanticWriteSet[key]);
    if (shared.length) reasons.push(`${key}:${shared.join(",")}`);
  }
  return reasons;
}

function boundedLeaseMs(value: number): number {
  ensure(Number.isSafeInteger(value) && value > 0 && value <= 24 * 60 * 60 * 1000, "lease outside bounded range");
  return value;
}

export class ActiveWorkLedger {
  private document: ActiveWorkLedgerDocument;
  private readonly implementationEntries: ImplementationLedgerEntry[] = [];

  constructor(
    readonly coordinationBranch = "coordination/active-work-ledger",
    coordinationHeadSha = "0".repeat(40),
    private readonly now: () => number = Date.now,
  ) {
    ensure(coordinationBranch === "coordination/active-work-ledger", "dedicated coordination branch required");
    ensure(SHA.test(coordinationHeadSha), "coordination head must be a full SHA");
    this.document = this.seal({
      schemaVersion: 1,
      coordinationBranch,
      revision: 0,
      updatedAt: this.now(),
      coordinationHeadSha,
      claims: [],
      digest: "",
    });
  }

  claim(input: ActiveWorkClaimInput, expectedRevision: number, currentMainSha: string): ActiveWorkClaim {
    this.compareAndSwap(expectedRevision);
    ensure(SHA.test(currentMainSha) && input.baseSha === currentMainSha, "stale or invalid base SHA");
    this.validateInput(input);
    ensure(!this.document.claims.some((claim) => claim.claimId === input.claimId), "duplicate claim ID");
    ensure(!this.implementationEntries.some((entry) => entry.claimId === input.claimId), "claim ID already exists in durable Implementation Ledger");
    ensure(!this.document.claims.some((claim) => claim.repository === input.repository && claim.featureBranch === input.featureBranch), "duplicate feature branch claim");
    ensure(!this.document.claims.some((claim) => claim.repository === input.repository && claim.pullRequest === input.pullRequest), "duplicate pull request claim");
    const timestamp = this.now();
    const leaseMs = boundedLeaseMs(input.leaseMs ?? 8 * 60 * 60 * 1000);
    const candidate: ActiveWorkClaim = {
      ...structuredClone(input),
      decisionIds: unique(input.decisionIds),
      productTruthIds: unique(input.productTruthIds),
      filePaths: unique(input.filePaths),
      semanticWriteSet: normalizeWriteSet(input.semanticWriteSet),
      dependencies: unique(input.dependencies),
      leaseMs,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
      leaseExpiresAt: timestamp + leaseMs,
    };
    ensure(!candidate.dependencies.includes(candidate.claimId), "claim cannot depend on itself");
    this.validateDependencyGraph(candidate.claimId, candidate.dependencies);
    for (const existing of this.document.claims) {
      const reasons = semanticOverlaps(candidate, existing);
      ensure(reasons.length === 0, `semantic overlap with ${existing.claimId}: ${reasons.join(";")}`);
    }
    this.document.claims.push(candidate);
    this.commit();
    return structuredClone(candidate);
  }

  update(
    claimId: string,
    actorIdentity: string,
    expectedRevision: number,
    patch: Partial<Pick<ActiveWorkClaim, "pullRequestHeadSha" | "filePaths" | "semanticWriteSet" | "dependencies">>,
  ): ActiveWorkClaim {
    this.compareAndSwap(expectedRevision);
    const claim = this.requireClaim(claimId);
    ensure(claim.ownerIdentity === actorIdentity, "only claim owner may update");
    ensure(claim.leaseExpiresAt > this.now(), "claim lease expired");
    ensure(!("status" in patch), "status transitions require dedicated atomic operation");
    if (patch.pullRequestHeadSha) ensure(SHA.test(patch.pullRequestHeadSha), "invalid pull request head SHA");
    const candidate = structuredClone(claim);
    Object.assign(candidate, patch);
    if (patch.filePaths) candidate.filePaths = unique(patch.filePaths);
    if (patch.semanticWriteSet) candidate.semanticWriteSet = normalizeWriteSet(patch.semanticWriteSet);
    if (patch.dependencies) candidate.dependencies = unique(patch.dependencies);
    candidate.updatedAt = this.now();
    this.validateInput(candidate);
    this.validateDependencyGraph(candidate.claimId, candidate.dependencies);
    for (const existing of this.document.claims) {
      if (existing.claimId === claimId) continue;
      const reasons = semanticOverlaps(candidate, existing);
      ensure(reasons.length === 0, `semantic overlap with ${existing.claimId}: ${reasons.join(";")}`);
    }
    Object.assign(claim, candidate);
    this.commit();
    return structuredClone(claim);
  }

  renew(claimId: string, actorIdentity: string, expectedRevision: number, leaseMs = 8 * 60 * 60 * 1000): ActiveWorkClaim {
    this.compareAndSwap(expectedRevision);
    const claim = this.requireClaim(claimId);
    ensure(claim.ownerIdentity === actorIdentity, "only claim owner may renew");
    ensure(claim.leaseExpiresAt > this.now(), "expired claim requires recovery, not renewal");
    leaseMs = boundedLeaseMs(leaseMs);
    claim.updatedAt = this.now();
    claim.leaseExpiresAt = claim.updatedAt + leaseMs;
    this.commit();
    return structuredClone(claim);
  }

  bindApproval(claimId: string, expectedRevision: number, approval: ApprovalBinding): ActiveWorkClaim {
    this.compareAndSwap(expectedRevision);
    const claim = this.requireClaim(claimId);
    ensure(SAFE_ID.test(approval.receiptId), "approval receipt must be public-safe ID");
    ensure(IDENTITY.test(approval.approverIdentity), "approver identity must be GitHub-safe");
    ensure(approval.approverIdentity !== claim.ownerIdentity, "approval must be independent");
    ensure(approval.approvedHeadSha === claim.pullRequestHeadSha, "approval bound to stale PR head");
    ensure(approval.approvedAt <= this.now() && approval.expiresAt > this.now(), "approval is stale or expired");
    publicSafe(approval, "approval");
    claim.approval = structuredClone(approval);
    claim.status = "review";
    claim.updatedAt = this.now();
    this.commit();
    return structuredClone(claim);
  }

  release(claimId: string, actorIdentity: string, expectedRevision: number): void {
    this.compareAndSwap(expectedRevision);
    const claim = this.requireClaim(claimId);
    ensure(claim.ownerIdentity === actorIdentity, "only claim owner may release");
    ensure(claim.status !== "merged-awaiting-verification", "merged claim requires verification or recovery");
    this.document.claims = this.document.claims.filter((item) => item.claimId !== claimId);
    this.commit();
  }

  preflight(input: PreflightInput): ActiveWorkClaim {
    ensure(input.coordinationBranch === this.coordinationBranch, "wrong coordination branch");
    ensure(input.ledgerRevision === this.document.revision, "offline or stale ledger client");
    ensure(input.expectedCoordinationHeadSha === this.document.coordinationHeadSha, "client coordination head is stale");
    ensure(input.fetchedCoordinationHeadSha === this.document.coordinationHeadSha, "coordination branch rewrite or unfetched update");
    const claim = this.requireClaim(input.claimId);
    const timestamp = input.now ?? this.now();
    ensure(claim.baseSha === input.currentMainSha, "claim base is stale");
    ensure(claim.leaseExpiresAt > timestamp, "claim lease expired");
    ensure(claim.pullRequest === input.pullRequest, "pull request does not match claim");
    ensure(claim.pullRequestHeadSha === input.pullRequestHeadSha, "pull request head does not match claim");
    ensure(claim.approval, "current approval required");
    ensure(claim.approval.approvedHeadSha === input.pullRequestHeadSha, "approval is for stale head");
    ensure(claim.approval.expiresAt > timestamp, "approval expired");
    for (const dependency of claim.dependencies) {
      ensure(this.implementationEntries.some((entry) => entry.claimId === dependency), `dependency ${dependency} is not merge-verified`);
    }
    return structuredClone(claim);
  }

  markMerged(claimId: string, expectedRevision: number, mergeSha: string): ActiveWorkClaim {
    this.compareAndSwap(expectedRevision);
    const claim = this.requireClaim(claimId);
    ensure(claim.status === "review" && claim.approval, "review approval required before merge");
    ensure(claim.approval.expiresAt > this.now(), "approval expired before merge");
    ensure(claim.approval.approvedHeadSha === claim.pullRequestHeadSha, "approval freshness lost");
    ensure(SHA.test(mergeSha), "merge SHA must be full");
    claim.status = "merged-awaiting-verification";
    claim.mergeSha = mergeSha;
    claim.updatedAt = this.now();
    this.commit();
    return structuredClone(claim);
  }

  verifyMerged(claimId: string, expectedRevision: number, verificationReceipt: string): ImplementationLedgerEntry {
    this.compareAndSwap(expectedRevision);
    const claim = this.requireClaim(claimId);
    ensure(claim.status === "merged-awaiting-verification" && claim.mergeSha, "merge verification requires merged claim");
    ensure(SAFE_ID.test(verificationReceipt), "verification receipt must be public-safe ID");
    const entry: ImplementationLedgerEntry = {
      claimId: claim.claimId,
      decisionIds: structuredClone(claim.decisionIds),
      productTruthIds: structuredClone(claim.productTruthIds),
      repository: claim.repository,
      ownerIdentity: claim.ownerIdentity,
      featureBranch: claim.featureBranch,
      pullRequest: claim.pullRequest,
      pullRequestHeadSha: claim.pullRequestHeadSha,
      mergeSha: claim.mergeSha,
      verificationReceipt,
      verifiedAt: this.now(),
      filePaths: structuredClone(claim.filePaths),
      semanticWriteSet: structuredClone(claim.semanticWriteSet),
    };
    publicSafe(entry, "implementation ledger entry");
    this.document.claims = this.document.claims.filter((item) => item.claimId !== claimId);
    this.implementationEntries.push(entry);
    this.commit();
    return structuredClone(entry);
  }

  recoverExpired(claimId: string, recoveryIdentity: string, expectedRevision: number, leaseMs = 8 * 60 * 60 * 1000): ActiveWorkClaim {
    this.compareAndSwap(expectedRevision);
    const claim = this.requireClaim(claimId);
    ensure(claim.leaseExpiresAt <= this.now(), "claim is not expired");
    ensure(IDENTITY.test(recoveryIdentity), "recovery identity must be GitHub-safe");
    leaseMs = boundedLeaseMs(leaseMs);
    const verificationRequired = claim.status === "merged-awaiting-verification";
    if (verificationRequired) ensure(claim.approval?.approverIdentity !== recoveryIdentity, "merged recovery owner must remain independent from approver");
    claim.ownerIdentity = recoveryIdentity;
    claim.actorIdentity = recoveryIdentity;
    if (!verificationRequired) {
      claim.status = "active";
      claim.approval = undefined;
    }
    claim.updatedAt = this.now();
    claim.leaseExpiresAt = claim.updatedAt + leaseMs;
    this.commit();
    return structuredClone(claim);
  }

  advanceCoordinationHead(expectedRevision: number, expectedOldHead: string, newHead: string): ActiveWorkLedgerDocument {
    this.compareAndSwap(expectedRevision);
    ensure(this.document.coordinationHeadSha === expectedOldHead, "coordination branch was rewritten");
    ensure(SHA.test(newHead), "new coordination head must be full SHA");
    this.document.coordinationHeadSha = newHead;
    this.commit();
    return this.machineJson();
  }

  machineJson(): ActiveWorkLedgerDocument {
    return structuredClone(this.document);
  }

  humanMarkdown(): string {
    const lines = [
      "# Active Work Ledger",
      "",
      `Coordination branch: \`${this.document.coordinationBranch}\``,
      `Revision: ${this.document.revision}`,
      `Coordination head: \`${this.document.coordinationHeadSha}\``,
      "",
    ];
    if (this.document.claims.length === 0) lines.push("No active claims.");
    for (const claim of this.document.claims) {
      lines.push(
        `## ${claim.claimId} — ${claim.status}`,
        `- Decision/PT: ${[...claim.decisionIds, ...claim.productTruthIds].join(", ")}`,
        `- Owner / actor / developer: ${claim.ownerIdentity} / ${claim.actorIdentity} / ${claim.developerIdentity}`,
        `- Base: \`${claim.baseSha}\``,
        `- Branch / PR / head: \`${claim.featureBranch}\` / #${claim.pullRequest} / \`${claim.pullRequestHeadSha}\``,
        `- Paths: ${claim.filePaths.join(", ")}`,
        `- Dependencies: ${claim.dependencies.join(", ") || "none"}`,
        `- Lease expires: ${claim.leaseExpiresAt}`,
        `- Created / updated: ${claim.createdAt} / ${claim.updatedAt}`,
        "",
      );
    }
    const markdown = lines.join("\n");
    publicSafe(markdown, "human ledger");
    return markdown;
  }

  implementationLedger(): ImplementationLedgerEntry[] {
    return structuredClone(this.implementationEntries);
  }

  static restore(document: ActiveWorkLedgerDocument, now: () => number = Date.now, implementationEntries: ImplementationLedgerEntry[] = []): ActiveWorkLedger {
    ensure(document.schemaVersion === 1, "unsupported ledger schema");
    ensure(document.digest === digest(document), "ledger digest mismatch");
    publicSafe(document, "active work ledger");
    const ledger = new ActiveWorkLedger(document.coordinationBranch, document.coordinationHeadSha, now);
    const ids = new Set<string>();
    const branches = new Set<string>();
    const pullRequests = new Set<string>();
    for (const claim of document.claims) {
      ledger.validateInput(claim);
      ledger.validateRestoredState(claim);
      ensure(!ids.has(claim.claimId), "recovered ledger has duplicate claims");
      ids.add(claim.claimId);
      const branchKey = `${claim.repository}:${claim.featureBranch}`;
      ensure(!branches.has(branchKey), "recovered ledger has duplicate feature branch claim");
      branches.add(branchKey);
      const pullRequestKey = `${claim.repository}:#${claim.pullRequest}`;
      ensure(!pullRequests.has(pullRequestKey), "recovered ledger has duplicate pull request claim");
      pullRequests.add(pullRequestKey);
    }
    for (let left = 0; left < document.claims.length; left += 1) {
      for (let right = left + 1; right < document.claims.length; right += 1) {
        ensure(semanticOverlaps(document.claims[left], document.claims[right]).length === 0, "recovered ledger has semantic overlap");
      }
    }
    ledger.document = structuredClone(document);
    const implementationIds = new Set<string>();
    for (const entry of implementationEntries) {
      ensure(SAFE_ID.test(entry.claimId) && !implementationIds.has(entry.claimId), "restored Implementation Ledger claim ID invalid or duplicate");
      ensure(!ids.has(entry.claimId), "restored active and durable claim IDs must be disjoint");
      ensure(SHA.test(entry.pullRequestHeadSha) && SHA.test(entry.mergeSha), "restored Implementation Ledger SHA invalid");
      ensure(SAFE_ID.test(entry.verificationReceipt), "restored verification receipt invalid");
      publicSafe(entry, "restored Implementation Ledger entry");
      implementationIds.add(entry.claimId);
      ledger.implementationEntries.push(structuredClone(entry));
    }
    for (const claim of ledger.document.claims) ledger.validateDependencyGraph(claim.claimId, claim.dependencies);
    return ledger;
  }

  private validateInput(input: ActiveWorkClaimInput): void {
    ensure(SAFE_ID.test(input.claimId), "claim ID must be public-safe");
    ensure(input.decisionIds.length > 0 && input.decisionIds.every((id) => SAFE_ID.test(id)), "decision IDs required and public-safe");
    ensure(input.productTruthIds.length > 0 && input.productTruthIds.every((id) => SAFE_ID.test(id)), "Product Truth IDs required and public-safe");
    ensure(REPOSITORY.test(input.repository), "repository must be GitHub-safe owner/name");
    ensure([input.ownerIdentity, input.actorIdentity, input.developerIdentity].every((identity) => IDENTITY.test(identity)), "identities must be GitHub-safe");
    ensure(SHA.test(input.baseSha) && SHA.test(input.pullRequestHeadSha), "full base and PR head SHAs required");
    ensure(BRANCH.test(input.featureBranch) && input.featureBranch !== this.coordinationBranch, "feature branch invalid or coordination branch reused");
    ensure(Number.isSafeInteger(input.pullRequest) && input.pullRequest > 0, "positive pull request number required");
    ensure(input.filePaths.length > 0, "file paths required");
    publicSafe(input, "claim");
  }

  private validateRestoredState(claim: ActiveWorkClaim): void {
    ensure(["active", "review", "merged-awaiting-verification"].includes(claim.status), "recovered claim has unsupported status");
    boundedLeaseMs(claim.leaseMs ?? 0);
    ensure(Number.isSafeInteger(claim.createdAt) && Number.isSafeInteger(claim.updatedAt) && Number.isSafeInteger(claim.leaseExpiresAt), "recovered claim timestamps invalid");
    ensure(claim.updatedAt >= claim.createdAt && claim.leaseExpiresAt > claim.createdAt, "recovered claim timestamp order invalid");
    ensure(claim.leaseExpiresAt <= claim.updatedAt + 24 * 60 * 60 * 1000, "effective restored lease exceeds 24 hours");

    const merged = claim.status === "merged-awaiting-verification";
    ensure(merged === Boolean(claim.mergeSha), "merged state and merge SHA must exist together");
    if (claim.mergeSha) ensure(SHA.test(claim.mergeSha), "recovered merge SHA must be full");

    const reviewed = claim.status === "review" || merged;
    ensure(reviewed === Boolean(claim.approval), "reviewed state and approval must exist together");
    if (claim.approval) {
      ensure(SAFE_ID.test(claim.approval.receiptId), "recovered approval receipt invalid");
      ensure(SHA.test(claim.approval.approvedHeadSha) && claim.approval.approvedHeadSha === claim.pullRequestHeadSha, "recovered approval head incoherent");
      ensure(IDENTITY.test(claim.approval.approverIdentity) && claim.approval.approverIdentity !== claim.ownerIdentity, "recovered approval is not independent");
      ensure(Number.isSafeInteger(claim.approval.approvedAt) && Number.isSafeInteger(claim.approval.expiresAt) && claim.approval.expiresAt > claim.approval.approvedAt, "recovered approval timestamps invalid");
    }
  }

  private compareAndSwap(expectedRevision: number): void {
    ensure(expectedRevision === this.document.revision, `stale ledger revision: expected ${this.document.revision}`);
  }

  private validateDependencyGraph(claimId: string, dependencies: string[]): void {
    ensure(!dependencies.includes(claimId), "claim cannot depend on itself");
    for (const dependency of dependencies) {
      ensure(
        this.document.claims.some((claim) => claim.claimId === dependency) || this.implementationEntries.some((entry) => entry.claimId === dependency),
        `dependency ${dependency} does not reference active or merge-verified work`,
      );
    }
    const graph = new Map(this.document.claims.map((claim) => [claim.claimId, claim.dependencies]));
    graph.set(claimId, dependencies);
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

  private requireClaim(claimId: string): ActiveWorkClaim {
    const claim = this.document.claims.find((item) => item.claimId === claimId);
    ensure(claim, `missing claim ${claimId}`);
    return claim;
  }

  private commit(): void {
    this.document.revision += 1;
    this.document.updatedAt = this.now();
    this.document.claims.sort((left, right) => left.claimId.localeCompare(right.claimId));
    this.document = this.seal(this.document);
  }

  private seal(document: ActiveWorkLedgerDocument): ActiveWorkLedgerDocument {
    const copy = structuredClone(document);
    copy.digest = digest(copy);
    return copy;
  }
}

export function emptyActiveWriteSet(overrides: Partial<ActiveSemanticWriteSet> = {}): ActiveSemanticWriteSet {
  const base: ActiveSemanticWriteSet = {
    filesAndModules: [],
    apiAndEventContracts: [],
    databaseObjectsAndMigrations: [],
    configurationAndFlags: [],
    generatedArtifactsAndLockfiles: [],
    productionResources: [],
  };
  return normalizeWriteSet({ ...base, ...overrides });
}
