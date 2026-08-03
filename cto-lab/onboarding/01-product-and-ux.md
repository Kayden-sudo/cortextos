# Product and user experience

## Product purpose

Nika is a WhatsApp concierge that turns individual intent into safe, compatible group plans. Its value is not conversation for its own sake. It should move a willing, eligible person toward a suitable real-world group while preserving trust and giving clear exits.

The MVP focuses on Brussels. Language coverage includes English, French, and Dutch. Product behavior must be evaluated as an end-to-end state machine, not as isolated messages.

## Core journey

1. A user initiates or legitimately reinitiates contact.
2. Nika establishes scope, geography, age eligibility, and consent before personal intake.
3. Nika gathers only the information needed for matching and planning.
4. Safety, privacy, and scope checks run before drafting the next response.
5. Matching optimizes group compatibility while avoiding lone outliers and least-misery failures.
6. Nika drafts a response. The platform validates the current state and controls approval and send.
7. A plan invitation, acceptance, reminder, or closure is sent only when the relevant policy permits it.
8. Opt-out, out-of-area, refusal, safety, deletion, or terminal closure states permanently gate later automation unless the user independently reinitiates in a valid way.

## UX invariants

- Explicit negative intent beats conversational momentum.
- A location question is not consent to a Brussels product.
- “Sure” after an out-of-area request is ambiguous, not proof of Brussels acceptance.
- Do not collect identity or preference data after geography or eligibility has failed.
- Do not describe a person as “mid-signup” if they never consented to continue.
- After a terminal closure, automated nudges remain off. A user reaction or frustration is not permission to restart intake.
- Language detection does not override a refusal or opt-out.
- A failed outbound delivery is an operationally stranded user, not an organic drop.
- The brain must draft only. Platform egress is the only send authority.
- Safety, privacy, and user-boundary routes dominate growth or conversion goals.

## Important current failure patterns

Recent real-thread reviews have found repeated consent-boundary failures: users requesting Antwerp, São Paulo, Hyderabad, or Bruges were told Brussels-only but intake sometimes continued without explicit Brussels acceptance. Some terminal closures were followed by false “mid-signup” re-engagement. These are trust defects, not copy imperfections.

When evaluating a change, reconstruct the full thread and prove the intended boundary across retries, re-entry, delivery failure, and process restart. A single golden reply is not sufficient.

## Definition of product progress

Progress means a committed change that passes deterministic tests, preserves safety and privacy boundaries, improves a specified user journey or operational invariant, and can be reproduced by an independent reviewer. Lines changed, prompt volume, or demo fluency are not progress by themselves.
