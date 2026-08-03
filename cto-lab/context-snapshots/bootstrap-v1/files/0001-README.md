# nika-brain (Engineer-A)

The Nika concierge **brain**: behavior, voice, matching/group-formation, dialogue, safety,
and draft generation for the instant-drafting SMS host that assembles **group** plans
(Brussels 18-25, MVP). Production build (2026-06-17) applies the expertise-dossier's 10
shifts + the behavioral-psych dossier, integrated cross-process with Engineer-B's platform.

## hard guarantee
The brain **drafts, never sends.** Every reply is a `Draft` with
`status: "pending_approval"` (a literal type — structurally impossible to set otherwise).
There is no send path in this package. Approval + real-SMS send happen in Engineer-B's
egress, gated by Liam. Message types graduate to auto-send only when Liam trusts each one
(see the staged-autonomy ramp; six classes are permanent human-in-the-loop).

## modules
**Voice / dialogue**
- `voice/persona.md` — voice spec (Ditto base + tweaks + psych-dossier backbone:
  bridge-not-destination north-star, the 5 governing rules, explainability gate).
- `src/voice.ts` — `buildDraftSystemPrompt(scenario, tone, language)`: base register +
  per-scenario overrides (grave lanes drop positive-close + hype), `detectInboundTone`
  classify-then-map, `detectLanguage`, Belgian FR / Flemish NL. `src/exemplars.ts` — the
  golden-message bank injected per scenario.
- `src/intent.ts` — `parseIntent` (zod-validated). `src/slots.ts` — typed fuzzy→deterministic
  seam (`resolveSlots`): fuzzy intent → typed datetime/area, ambiguity → clarify.
- `src/draft.ts` — `draftReply`, `decideStage`, `mergeIntent`, `compactRecap`,
  `sanitizeVoice` (lowercase, no dashes, no trailing period, no 👍).
- `src/lifecycle.ts` — `runTurn`: the DST router. detect language → classify safety (always)
  + privacy + scope (pre-plan) on the **brain model** (`classifierLlm`) → `decideRoute`
  (safety > privacy > refuse > boundary > clarify > draft) → typed-slot clarify gate → draft.

**Matching / recruiting**
- `src/matching.ts` — `assembleCrew`: lexicographic tiers, MMR (λ≈0.7, max-sim), Nash
  geo-mean ranker + least-misery veto, faultline detect/repair, no-lone-outlier
  (age/gender/language), gender critical-mass. `src/gather.ts` — `gatherCrew` loop.
- `src/priors.ts` — cold-start constants ledger (discounted analog Beta priors,
  prior-vs-measured switch triggers, hierarchical partial-pooling).
- `src/acceptance.ts` — three-probability Beta-Binomial (p_reply·p_yes·p_show),
  Poisson-binomial tail, chance-constrained over-ask for **show-ups**, sequential waves.
- `src/recruiting.ts` — lead-time / start-time / share-link / ping policy +
  `sizeShowConstrainedBatch`.

**Safety / privacy**
- `src/safety.ts` — two-tier cascade: deterministic multilingual (EN/FR/NL) lexicon Tier-1
  (recall holds if the LLM is wedged) + LLM Tier-2 + abstention + self-harm crisis branch +
  per-language Belgian crisis resources.
- `src/edge.ts` — `handleSafety`, refusals, boundaries, graceful-decline, no-candidates.
- `src/privacy.ts` — GDPR/RTBF SMS commands (delete / access / forget / explain-matching);
  brain never reads the trust/safety store.

**Egress contract / feedback**
- `src/contract.ts` — B-contract bind (v1.5): `CreateDraftRequest` (+ witness / witness_hash /
  expires_at), `NikaEvent` (+ `draft_stale`), `toCreateDraftRequest`, RAG types.
- `src/witness.ts` — State Witness for re-validate-at-approve: `buildWitness`,
  `canonicalizeWitness`, `witnessHash` (locked byte-for-byte with B), `attachWitness`.
- `src/rag-client.ts` / `src/drafts-client.ts` / `src/feedback.ts` — HTTP clients + the
  events cursor + the staged-autonomy ramp (`computeAutonomyReadiness`, `PERMANENT_HITL`).
- `src/onboarding.ts` — light profile dialogue + the 3-sec-video ask (brain never sees the video).
- `src/outreach.ts` — `draftReengage`, `draftPlanInvite` (web-opted-in only; cold outreach is dead).

## verify
```bash
npm install
npm run typecheck          # tsc, structural — clean
npm run build              # tsc emit — clean
# deterministic battery (no LLM, ~instant):
npm run dryrun:policy && npm run dryrun:match && npm run dryrun:acceptance \
 && npm run dryrun:safety && npm run dryrun:persona && npm run dryrun:slots \
 && npm run dryrun:route && npm run dryrun:witness && npm run dryrun:onboarding \
 && npm run dryrun:privacy && npm run dryrun:redteam && npm run dryrun:feedback \
 && npm run dryrun:integration
# LLM behavioral suites (via the authenticated claude CLI):
npm run dryrun && npm run dryrun:gather && npm run dryrun:lifecycle && npm run dryrun:harden
# live cross-process (needs B's host up; skips gracefully otherwise):
npm run dryrun:integration:live
```

## seam with Engineer-B
B owns transport/data/egress + publishes the contract. The brain reads inbound + B's RAG
candidates + `CrewSignal`, emits `CreateDraftRequest`s (with a witness on volatile stages),
and consumes `draft_stale` to re-gather. Witness canonicalization is locked byte-for-byte
(golden hash regression-guarded on both sides). Live host (dev): `http://127.0.0.1:8787`.
**Classification must run on the brain model (opus)** in production — pass `classifierLlm`.

## runtime credential
The production runtime needs `ANTHROPIC_API_KEY` (org Anthropic key) in env for `AnthropicLlm`;
the dev/test backend `ClaudeCliLlm` shells the authenticated `claude` CLI (BRAIN_MODEL=opus,
DEV_MODEL=haiku). `node --experimental-strip-types` runs the TS directly (no build step needed
for dev). GOTCHA: strip-only mode rejects TS parameter-property shorthand — use explicit fields.
