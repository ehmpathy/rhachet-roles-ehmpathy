# rule.always.name-the-axis-before-you-call-a-contrast

## .what

before two briefs are called a contrast, and before a question about them goes to a human, name the axis each one rests on, and search the briefs for it. the same axis under both → they converge; apply it, and say what you did. no question is owed.

a specialization of `rule.always.reuse-pavement-before-improvise` (learner), for the moment two briefs are compared. that rule is read as a rule about new artifacts; a comparison does not feel like one.

## .why

- two rules that reach opposite verdicts on one case most often differ in scope, and the scope is a boundary the house already named
- a reviewer who splits the difference invents a third line, where one line already decided the case
- a question to a human, whose answer was in the briefs, costs them a round and teaches them to distrust the next question

## .the test

per pair of briefs that seem to disagree:

1. *what cost does each one guard against?*
2. *is there a named concept in the briefs for that cost?* search for it, in its inflections
3. *read with that concept, do the two still disagree on one case?*

no at step 3 → a convergence. record it as one, and move on.

## .what counts as an axis

a named concept that decides which rule applies: a boundary (`catalog.of=contract-boundary._`, architect), a grain, a level, a kind, the output of a handler (an event, or an entity).

## .a contrast is a cue of an unformalized concept, or of a nuance within one

the search has four outcomes:

| the axis is… | then… |
|---|---|
| named, with a brief of its own, and that brief already tells the two cases apart | the two converge. cite it |
| named, with a brief of its own, and that brief does not tell the two cases apart | **a nuance within the concept.** the concept is formalized; a distinction inside it is not. add the distinction to the concept's own brief, then read the contrast again |
| in use across briefs, with no brief of its own | **an unformalized concept.** give it a brief of its own, then read the contrast again |
| named nowhere | a real contrast. it goes to a human |

the two middle outcomes are the valuable ones. two briefs collide where each leans on a concept, or on one side of a concept, that no brief has pinned down; the collision is how it is found. once it is formalized, the contrast is most often gone, and other ambiguities go with it. never reconcile the pair with a new line of your own and leave the concept as it was.

| the case | which outcome |
|---|---|
| a written proof per export, against free recomposition | an unformalized concept: the release boundary (`…example=positive.a-contrast-that-surfaced-the-release-boundary`) |
| "inside a release boundary" in one brief, "across" in another, for two of our own services | a nuance within it: the boundary has severities, and is no yes or no |
| a handler reads the owner, against a handler never calls back | a nuance within "event handler": what it produces, an event or an entity |

## .when

| when… | then… |
|---|---|
| two briefs reach opposite verdicts on one line of code | name the axis first; most pairs part on scope |
| you would write "contrast" in a review | has each side's axis been named and searched for? |
| you would ask a human which of two rules wins | search first. ask only what the briefs do not answer |
| you would add a table to reconcile two briefs | a named concept likely does it already; cite it |
| a search returns naught | vary the word; read the nearest define. silence is about the pattern first |

## .enforcement

- a contrast reported with no axis named for each side = **blocker**
- a question put to a human whose answer a brief already gives = **blocker**
- a new line drawn to reconcile two briefs, where a named concept decides the case = **blocker**, by `rule.forbid.scopes-drawn-by-structure` (architect)

## .examples

- `rule.always.name-the-axis-before-you-call-a-contrast.example=negative.five-contrasts-reported-all-were-convergences`
- `rule.always.name-the-axis-before-you-call-a-contrast.example=positive.a-contrast-that-surfaced-the-release-boundary`

## .see also

- `rule.always.reuse-pavement-before-improvise` (learner) — the parent
- `rule.require.specialize-a-rule-its-readers-look-past` (learner) — why this is a rule of its own
- `rule.forbid.restated-claims-on-propagation` — once the axis is found, cite it; do not restate it
