# Change Diagram

One Mermaid diagram that shows how the reviewed change alters behavior, so a maintainer grasps it before reading findings.

## When to draw
- New or reordered flow, a sequence across components, a state machine, a changed data path or contract.
- Omit for renames, formatting, docs, dependency bumps, single-line fixes, and any diff the summary explains in one sentence.

## Choose the type
| Change | Diagram |
|---|---|
| Control or data flow inside one component | `flowchart TD` |
| Calls across services, modules, or actors | `sequenceDiagram` |
| Status, lifecycle, or retry transitions | `stateDiagram-v2` |

## Rules
- Draw what the diff changes, never the review process or the skill. Mark new or changed nodes with a `:::changed` class, or prefix labels with `+` and `~`.
- At most 15 nodes; collapse unchanged parts into one node. Split into two diagrams only when one cannot stay readable.
- Start the block with the diagram keyword; no front matter, no HTML, no click handlers, no external links.
- Quote labels containing parentheses, colons, or brackets: `A["parse(input)"]`.
- Each edge must be a path the code takes. Verify against the diff; a plausible but invented edge is a defect in the review.
- Findings stay outside the diagram: reference a finding by `file:line` in the text, not as a node.

## Example
```mermaid
flowchart TD
  A["handler"] --> B["+ validate(input)"]
  B -->|invalid| C["+ 400 response"]
  B -->|valid| D["~ save(record)"]
  D --> E["emit event"]
  classDef changed fill:#fff3b0,stroke:#b58900
  class B,C,D changed
```

## Validate
Render when a tool is available (`mmdc` or a Mermaid validator); otherwise re-read the syntax once. A diagram that does not parse is omitted, never shipped broken.
