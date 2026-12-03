# Subtract, Script, Migrate

Open when a change touches many call sites, replaces an API, or adds code to a module that probably already carries dead weight.

## Contents

- Preflight
- Subtract First
- Script the Mechanical Part
- Replace an API in One Wave
- Model State as Data
- Reader-Load Test
- Stop
- Rules
- Checklist

## Preflight

```bash
rg -n --hidden "oldName" . -g '!*.lock' | wc -l
git grep -n "oldName" -- ':!*.md' | head -20
```

```powershell
(rg -n --hidden "oldName" . -g '!*.lock' | Measure-Object).Count
git grep -n "oldName" -- ':!*.md' | Select-Object -First 20
```

Count callers before choosing an approach. Ten callers can be edited by hand; two hundred need a script.

## Subtract First

Before adding code, remove what the new code would sit beside.

1. Delete unreachable branches, unused exports, and guards for inputs the types already forbid.
2. Delete stubs and placeholders that say nothing the name did not.
3. Add the new behavior to the smaller module.

Subtraction goes in its own commit so a reviewer sees removal separately from addition.

## Script the Mechanical Part

When an edit repeats more than a handful of times, write the transformation as a script a reviewer can rerun.

- Prefer a syntax-aware codemod over a text substitution when names collide with comments or strings.
- Keep the script in the pull request or its description. A rerunnable script lets a reviewer verify the change instead of trusting it.
- Run it twice: the second run must change nothing.

## Replace an API in One Wave

When every caller lives in this repository, migrate all of them and delete the old API in the same change.

| Situation | Action |
|---|---|
| All callers in this repo | migrate everything, delete the old API now |
| External consumers exist | keep the old API, mark it deprecated, set a removal date |
| Unsure | search for consumers first; do not guess |

A compatibility shim with no remaining caller is dead code with a maintenance cost.

## Model State as Data

When two fields must stay in sync, or a condition chain keeps growing, the domain wants a type.

- A second boolean that must agree with the first is the warning sign. Replace both with one tagged union or an explicit state machine.
- Keep business rules in pure functions that take values and return values; keep input and output at the edges.
- Make illegal combinations unrepresentable rather than checked.

## Reader-Load Test

A new reader should answer "where does this value come from?" within thirty seconds.

- Collapse wrappers that only forward a call.
- Shrink the scope of mutable variables to the block that needs them.
- Prefer one source of truth per decision, referenced everywhere else.

## Stop

- External consumers appear mid-migration: stop deleting and switch to deprecation.
- The script's second run still changes files.

## Rules

- Smallest diff that moves the code forward; subtraction counts as progress.
- Behavior stays pinned by tests before and after.
- No half-migrated state: the tree builds and passes after every commit.

## Checklist

- [ ] Callers counted before the approach was chosen
- [ ] Dead weight removed in a separate commit
- [ ] Repeated edits done by a rerunnable script, idempotent on second run
- [ ] Old API deleted in the same change when no outside consumer exists
- [ ] Synchronized flags replaced by one tagged type
