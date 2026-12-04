# Shared Extraction Scan

Open after a burst of work, to find duplicated logic that now deserves one shared home. Recommendation only.

## Contents

- Scan
- Qualify
- Report
- Checklist

## Scan

```bash
git diff --stat <base>...HEAD
rg -n --hidden "<distinctive-call-or-literal>" -g '!*.lock'
```

Look in the recent diff for near-identical blocks across files: copied helpers, repeated validation, parallel constants, same retry or parsing code with small variations.

## Qualify

A candidate earns extraction only when all hold:

1. At least three real call sites, or two plus a clear third coming.
2. The copies change for the same reason; if they diverge by design, leave them.
3. The shared form has a small, honest interface, with no flags that re-split it.
4. A home already exists (an existing shared module), not a new package for one function.

## Report

Per candidate: call sites with paths, what is identical and what differs, proposed signature, destination module, and the tests that pin behavior first. Do not apply changes; each extraction is its own reviewed patch.

## Checklist

- [ ] Candidates found from the real diff
- [ ] Each passes all four qualifiers or is dropped with a reason
- [ ] Interface and destination named
- [ ] Nothing edited during the scan
