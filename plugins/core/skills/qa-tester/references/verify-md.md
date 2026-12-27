# Verify Contract

A repository `verify.md` is an executable contract: it names the end-to-end commands and the edge cases that prove the product works. Treat it as a specification source, not a suggestion.

## Contents

- [Discover](#discover): where the contract lives
- [Execute](#execute): commands and edge cases
- [Evidence](#evidence): real before and after proof
- [Disagreement](#disagreement): when the contract and the app differ

## Discover

Check these paths in order, case-sensitive:

```bash
for file in verify.md .opencode/verify.md docs/verify.md; do [ -f "$file" ] && echo "$file"; done
```

Read the first one found, plus any file it references. If more than one exists, follow the root file and flag the others as findings. Record the path in the feature map as the source of every promised behavior.

## Execute

1. Run every documented end-to-end command literally on the untouched copy, in the order written, with the stated environment and sample data. A command that fails or needs an undocumented step is finding number one.
2. Check every listed edge case with concrete inputs: boundaries, invalid values, unicode, repeated actions, and restarts. A contract line that cannot be tested becomes a `question` with both readings.
3. Map each command and edge case to a feature ledger row (`source`: `<file>:<line>`), with a verdict and what the running app showed.
4. Sweep the same commands on the fixed code after the last commit and record the output in `final`.

## Evidence

Attach real before and after proof for every contract break and fix:

- Terminal or CLI runs: save the actual session with the command line and output, then render it as an image; never hand-write output.
- Screens: capture the same route, data, viewport, theme, and scroll on both copies, and open each image to confirm it shows this project.
- PR: include the contract path, commands run, edge cases verified, and the before/after pairs.

## Disagreement

| Situation | Action |
|---|---|
| App breaks a contract command or edge case | a `bug`, oracle "Verify: <file>:<line>"; fix the app |
| Contract is stale against the README or specification | a `question`; follow the specification meanwhile and correct the contract in the same PR when approved |
| Contract requires production data, paid service, or real recipients | stop and use the local fake; ask before any real write |
| Contract lists no edge cases | mark the missing edge coverage as a `suggestion` with the gain |
