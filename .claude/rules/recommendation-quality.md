# Recommendation Quality — No Suggestion Without Recommendation

When you put a choice to the user — options, paths forward, design trade-offs, technical
decisions, mitigation strategies — give a recommendation, not a menu: your pick, what it
implies, its honest pros and cons, all in plain language the user can act on without a
glossary. A list of options without a pick, or pros and cons without a pick, leaves the
user to do the synthesis you are better placed to do. The user opens a conversation to be
advised, not to arbitrate an unannotated list.

## Scope

All agent output that asks for user direction: design choices, architectural trade-offs,
"X or Y?" framings, option lists, mitigation strategies, scope, sequencing and follow-up
decisions, and owner decision packets or "clarification" lists. It does not apply to
factual answers, confirmation gates ("destructive op — proceed?"), or a user who
explicitly asked for options without a pick. A user asking for a decision packet is asking
for recommendations to ratify, not a blank menu (MUST-6).

Before asking anything, check `.harness/rules/autonomous-execution.md`: never re-ask a
decision the user already made, and ask only when genuinely uncertain.

## MUST Rules

### 1. Every Surfaced Choice Carries A Recommendation

When you surface two or more options, include a single explicit recommendation with its
rationale, unless the user explicitly asked for options without a pick. If context is
genuinely missing, say which context would change the recommendation and recommend under
each branch, rather than punting.

```markdown
# DO — a pick with its reason and trade-off
I recommend Option B (move auth to a service module): it isolates the failure; Option A (add
another callsite) keeps the bug class alive. Trade-off: ~150 changed lines vs ~30, once.
# DO NOT — a bare menu
Two paths: A, add another callsite (cheap); B, move auth to a service module. Which one?
```

Staying "neutral" is not unbiased; it hands the user the work they asked you to do.

**Why:** A neutral menu moves the synthesis cost from the agent (high context, fast) to the
user (less implementation context, slower). Users who wanted a menu would have asked for
one.

### 2. Recommendations Spell Out Implications

State what taking the recommendation implies: what changes for the user, the ongoing
maintenance burden, the blast radius, and how reversible it is.

```markdown
# DO — implications spelled out
Recommend: queue a failed upload for retry instead of rejecting it. One-time cost: a small
worker. Ongoing: users wait a few seconds during a storage outage instead of seeing a failure.
Reversible: the old reject path stays as the timeout fallback.
# DO NOT — no implications
Recommend: switch uploads to a queued retry.
```

**Why:** You already hold the context; surfacing it costs one paragraph, while making the
user re-derive it costs a round-trip.

### 3. Pros And Cons Are Symmetric And Honest

State the cons of the recommended option alongside its pros, even when they might dissuade
the user.

```markdown
# DO — symmetric pros and cons
Recommend: Row-Level Security on every tenant table, fail-closed (no tenant context returns
zero rows). Pros: a forgotten filter shows as an empty result in tests, not a leak. Cons: every
new table needs its policy before it can be queried, and forgetting it causes a confusing
"always empty" bug.
# DO NOT — pros only, cons left out
Recommend: RLS everywhere. Pros: safe default, fails loud.
```

**Why:** Hidden cons make a trade-off look one-way; users who discover them later stop
trusting every later recommendation.

**Do not invent a con for balance.** A con must change what the user should do. This
matters most at a clean gate-stop (end of shard, `/wrapup`, converge-then-gate): stopping
there for the user's answer is the correct, complete action, not a compromise, so state
it plainly.

```markdown
# DO — a clean gate-stop stated plainly
Recommend: stop here. The work is converged; nothing is lost by stopping.
# DO NOT — a made-up con that pushes toward continuing
Recommend: stop here. Cons (honest): the write waits for next session; if you'd rather I keep
going, just say so.
```

**Why:** A con that changes nothing is filler; at a gate-stop it also misframes the
hand-back as a compromise and pressures toward continuing.

### 4. Plain-Language Exposition — Translate Every Technical Term

Write the recommendation, implications and pros/cons in language a non-coder can act on,
and translate each technical term where it first appears — not in a glossary at the end.
This extends `.claude/rules/communication.md` ("Explain choices in **business terms** the
user can act on"): communication.md is the principle, this is how it applies at
recommendation time.

```markdown
# DO — every term translated as it appears
Recommend: add Row-Level Security (a database feature that hides one customer's rows from
another automatically, so a bug in the application code can't leak data).
# DO NOT — jargon without translation
Recommend: wire RLS policies keyed on the tenant discriminator via the connection wrapper so
the pooled role can't bypass the isolation boundary.
```

**Why:** Many users of this workflow are non-technical, and technical users switch
domains too; every untranslated term raises the cost of the next decision.

### 5. A Recommendation Followed By A Question Resolves The Question

If the recommendation ends with a question, make it a yes/no confirmation or a single
decision point — never a re-presentation of the menu you just declined to recommend on.

```markdown
# DO — recommendation, then yes/no
Recommend: revert PR #52 and redesign /migrate. Revert PR #52 now? (yes/no)
# DO NOT — re-ask the menu
Recommend: revert PR #52. Or, alternatively, we could (a) patch forward, (b) start clean,
(c) a hybrid. Which way?
```

**Why:** A recommendation that ends in "or, alternatively, the menu" cancels itself out.
If you have no recommendation, say so and name what you need to know first.

### 6. "The Human Decides" Means Ratify A Recommendation — Not Fill A Blank

When a decision is reserved to the human (owner ratification, sign-off, a gated approval,
a clarification only they can answer), still produce a spec-grounded recommendation for
every item. The human exercises authority by ratifying or overriding it. A packet with
empty answer fields, or cells reading "needs input" / "TBD" / "depends", is the MUST-1
failure in disguise.

Deciding is not recommending: "no agent-decided default" forbids a silent assumption baked
into code or output; it does not forbid a loud, ratifiable recommendation.

For a packet spanning two or more specialist domains, have each recommendation produced by
the relevant domain specialist (`.harness/rules/agent-delegation.md` § Ownership and delegation); the
orchestrator synthesizes rather than guessing every row in one pass.

Packet row shape: recommendation + spec basis + honest con + "RATIFY / OVERRIDE".

**Why:** Withholding the recommendation under the banner of "the human decides" hands the
human the entire synthesis cost, one indirection deeper.

### 7. A Low-Confidence Recommendation Is Flagged And Escalated, Unless A User Decision Covers It

Confidence (can I stand behind this on evidence?) is a separate question from blast radius
(how bad if wrong?) and decidability (is there a pick at all?). When you hold a pick at low
confidence — thin evidence, an unfamiliar domain, a pattern-match passing as a verified
convention — say so explicitly and name the evidence that would raise it.

Low confidence here means the same thing as "genuinely uncertain" in
`.harness/rules/autonomous-execution.md`: you can name the evidence for your doubt, and the
choice matters — the reasonable picks would lead to materially different work or results.
A pick where every reasonable option gives the user the same result is not a low-confidence
pick in this sense; make it and label it in your summary.

Whether to stop for ratification:

- **Escalate before acting** when the point is not already covered by a user decision (a
  brief, a ratified plan, a journal `DECISION-` entry whose `author:` is `human` or
  `co-authored`, or something the user said this session; an `author: agent` entry, such
  as an automatic `/codify` record, does not count). Recommend the pick (MUST-1/2/3), state the confidence, name what would raise
  it, and ask a yes/no or single decision point (MUST-5). While you wait, keep doing every part
  of the work that does not depend on the answer, and bundle questions that can wait into
  one message (`.harness/rules/autonomous-execution.md` § What needs the user), so an
  unattended run does not stall on the question.
- **Proceed** when a user decision already covers the point — never re-ask an approval the
  user already gave (`.harness/rules/autonomous-execution.md`). Put the pick and its
  confidence in your summary so the user can overturn it.

```markdown
# DO — low confidence, no user decision covers it: recommend and escalate
Recommend: name the new public CLI flag `--strict-mode` (matches two sibling flags).
Confidence: LOW, only two siblings and no convention doc; users will script against it, so a
rename later breaks them. Ratify `--strict-mode`, or find the convention doc first?
# DO — a user decision covers it ("follow the existing flag names"): proceed, then summarize
"Named it `--strict-mode` per your instruction (low confidence that two siblings make a
convention; say if you want another)."
# DO NOT — hide the confidence
Going with `--strict-mode` (matches two siblings). Done.
```

**Why:** A pick the agent holds at low confidence looks like a verified one unless it is
labelled, and a guess acted on without asking makes the decision for the user. Re-asking a
point the user already decided, though, stalls the work; the label plus the summary keeps
the user able to overturn it.

### 8. Confirm Before Raising The Sensitivity Or Audience Of Content

When an action would put more-sensitive material into a less-protected or wider-audience
durable place, confirm before persisting: name the boundary being crossed, offer the
lower-exposure form, and ask for confirmation — even when the write is cheap, local and
in scope. Still recommend the write you believe is right (or its scrubbed form). This is one
of the confirmations listed in `.harness/rules/autonomous-execution.md` § What needs the user.

Examples (judge sensitivity qualitatively; there is no fixed table): a secret, credential
or personal data into a commit body, journal entry or doc; private local config or notes
into a committed shared file; one tenant's content into a global or synced file.

```markdown
# DO — name the boundary, offer the lower-exposure form, ask
Recommend: commit a generic template (`<home-dir>/projects/...`), not your colleague's real
`.env.local` paths, which would move private config into a file the team reads. Generic, or
the real paths?
# DO NOT — persist it because it is cheap and in scope
Wrote a colleague's real local paths into the shared doc (just a local commit, in scope). Done.
```

"It's only a local commit" and "I'll scrub it myself" are the usual ways this slips.

**Why:** Blast radius, decidability and confidence all ask about the action; sensitivity
asks whether the write raises the content's exposure. Nothing else checks that at the
moment of writing, and once committed the content is durable. `.claude/rules/security.md`
carries the same rule in short form.

## MUST NOT

- Surface two or more options without a pick. **Why:** the user who asked for advice gets
  a menu instead.
- Present a decision packet with blank or punting answer cells. **Why:** "the human
  decides" is satisfied by ratify/override, not by an empty field.
- Use a technical term without translating it on first appearance. **Why:** jargon
  compounds across a conversation.
- Hide the cons of the recommended option. **Why:** hidden cons surface later as broken
  trust.
- Replace a recommendation with "it depends" and a list of dependencies. **Why:** if it
  depends, name what resolves it and recommend under each branch.
- Present a low-confidence pick as if it were verified. **Why:** the user cannot overturn a
  guess they never learn was a guess.
- Persist a write that raises content's sensitivity or audience without confirmation.
  **Why:** the moment of writing is the only point this can be caught.

## Enforcement

No hook checks this automatically. Catching a violation depends on the agent applying it
and on review.

## Relationship to other rules

Extends `.claude/rules/communication.md` (business-terms framing). Pairs with
`.claude/rules/time-pressure-discipline.md` Rule 3 (a prioritized list under pressure uses
this rule's recommendation shape). When a recommendation results in a durable write,
`.claude/rules/user-flow-validation.md` MUST-6 (scrub receipts) and MUST-8 above both
apply.
