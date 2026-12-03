# Documentation Coverage Map

Open when docs must be generated from scratch, or audited against a diff before a release.

## Contents

- Four Modes
- Coverage Map
- Release Audit
- Diagram Bundle
- Checklist

## Four Modes

Each document serves exactly one reader need. Mixing them is the usual reason docs feel confusing.

| Mode | Reader need | Shape |
|---|---|---|
| Tutorial | Learn by doing | Guided path with a visible result |
| How-to | Finish a task | Numbered steps, assumes basics |
| Reference | Look up a fact | Complete, dry, structured like the code |
| Explanation | Understand why | Prose on design and tradeoffs |

## Coverage Map

Build a grid of features against the four modes. Mark each cell as present, stale, or missing, citing the file. Fill the missing cells that a real user would hit first; leave rarely used cells empty on purpose and say so.

## Release Audit

1. Read the diff and list user-visible changes (flags, endpoints, defaults, removals).
2. For each change, find every doc that mentions the old behavior and update it, or record why none applies.
3. Check the changelog entry, the README quick start, and any version numbers.
4. Run documented commands from a clean checkout; a doc that was not executed is unverified.

## Diagram Bundle

When asked for a diagram from a description, deliver the editable source, a rendered vector file, and a raster export together, so the picture can be changed later without redrawing.

## Checklist

- [ ] Each document has one mode
- [ ] Coverage grid shows present, stale, and missing cells with file paths
- [ ] Every user-visible change in the diff has a doc update or a stated reason
- [ ] Commands in the docs were run
