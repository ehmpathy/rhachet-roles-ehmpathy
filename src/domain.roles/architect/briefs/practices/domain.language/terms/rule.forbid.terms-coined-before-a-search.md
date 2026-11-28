# rule.forbid.terms-coined-before-a-search

> **never coin a term where a search would have found one.**

the forbid peer of `rule.require.search-the-extant-vocabulary-before-a-new-term`.

| ⛔ forbidden | ✅ instead |
|---|---|
| a term coined where a search would have found one | search the glossary and the briefs, then use the hit |
| a split or taxonomy invented where an extant one names the same cut | use the extant one |
| a synonym used for a word the reader's own rules use | use the reader's word |
| an admitted synonym reused because it was found in the repo | use the canonical word; presence is not proof |
| a canon word from another field, where the house names the concept | use the house word |
| an ordinary word given a narrow sense with no definition | define it in place, or use the house term |

## .enforcement

- a term used where an extant canonical term names the concept = **blocker**
- a split or taxonomy invented where an extant one names the same cut = **blocker**
- a new term with no search on record = **nitpick**

## .see also

- `rule.require.search-the-extant-vocabulary-before-a-new-term` — the require peer
- demo: `rule.require.search-the-extant-vocabulary-before-a-new-term.demo=a-dozen-words-one-search-away.md`

---

written by human + beaver 🦫
