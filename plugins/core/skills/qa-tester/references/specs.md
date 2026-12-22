# Checking Against a Specification

A specification in the diff is the strongest promise the project makes. Every rule in it gets a verdict from the running app, before any other charter.

## Find it

```bash
BASE=$(git merge-base HEAD origin/HEAD 2>/dev/null || git merge-base HEAD main)
git diff --name-only "$BASE"...HEAD                                        # what this change touches; also `git status --short`
rg --files --hidden -g 'openspec/**/*.md' -g '.specify/**/*.md' -g 'specs/**/*.md' -g '.kiro/specs/**' -g '*.feature' -g '*openapi*' -g '*swagger*' -g '*.proto' -g '*.graphql'
```

| Format | Rules are in | Read with it |
|---|---|---|
| OpenSpec | `openspec/changes/<name>/specs/**/spec.md`: `### Requirement` and each `#### Scenario` | `proposal.md` (why, what stays out), `design.md`, `tasks.md` |
| OpenSpec, already built | `openspec/specs/<capability>/spec.md`: how the system behaves today | skip `changes/archive/`: history |
| Spec Kit | `specs/<nnn>/spec.md`: `FR-001`, `SC-001`, each Given/When/Then | `plan.md`, `contracts/` |
| Gherkin | every `Scenario` in `*.feature`; for an outline, try each example row | the steps' code only proves the test, not the app |
| OpenAPI, GraphQL, protobuf | each operation: its fields, limits, and **every** response it lists, errors too | the examples in it |
| Kiro, ADR, PRD, an issue | each sentence with must, shall, deve, or an acceptance list | |

No specification in the diff: use the ones the project already has as the source of the feature map. None at all: skip this file.

## Check it

1. List the rules, never from memory: `node <skill-dir>/scripts/spec-rules.mjs FILE...`. Paste the output in the ledger as `rules`, and the files in `specs`. For a format the script does not read (OpenAPI, prose), write the rows by hand with the same fields.
2. Read the change's section before testing:

| Section | What to prove |
|---|---|
| ADDED | the new behavior happens |
| MODIFIED | the new behavior happens **and** the old one is gone. Compare with `$QA/original` or the base branch |
| REMOVED | nobody can still do it: no button, no route, no flag, no line in the help |
| RENAMED | the behavior stayed the same under the new name |

3. Turn each scenario into a use of the app: GIVEN is the data, WHEN is the action through the real entry point, THEN is what must be on the screen. Check every THEN and AND, with the exact number, text, or code it states.
4. Then test the edges the scenario implies: a limit of 5 means trying 4, 5, and 6; "within 10 minutes" means just before and just after.
5. Fill each row: `status` (`meets`, `breaks`, `blocked`), `seen` with what the app showed, and `finding` when the rule led to one.
6. Read `tasks.md` last. A checked box is a claim: test it. An unchecked box that a rule needs is a finding.

## When they disagree

| Situation | Action |
|---|---|
| The app breaks a rule | a `bug`, oracle "Claims" with the file and line. Fix the app |
| Two rules contradict, or a rule cannot be tested ("fast", "easy") | a `question` with both readings. Follow the more specific one meanwhile |
| The change in the diff differs from the main specification | the change wins for what it touches; everything else in the main one still holds. A main rule it removes or modifies gets `meets`, with "replaced by" and the new rule in `seen` |
| The app does more than the specification says | a `question`: undocumented behavior, or something nobody asked for |
| The README says otherwise | the specification wins; correct the README in the same PR |
| The rule looks wrong | never edit the specification to match the app. Log a `question` for its owner |

**Sources:** [OpenSpec](https://openspec.dev/); [Spec Kit](https://github.github.com/spec-kit/); [Gherkin reference](https://cucumber.io/docs/gherkin/reference/); [OpenAPI Specification](https://spec.openapis.org/oas/latest.html).
