# Prose Standard

Open when writing or editing prose for this repository: READMEs, ADRs, runbooks, guides, PR bodies, commit messages, release notes, and skill bodies.

## Contents

- Pick the Mode
- Sentences
- Paragraphs and Structure
- Lists, Headings, Code
- Punctuation and Formatting
- Words That Mark a Draft
- The Cut List
- Edit Pass
- Exceptions

## Pick the Mode

One document answers one question, in one mode. Mixing modes is why a guide turns into a sales page.

| Reader's need | Mode | Shape |
|---|---|---|
| Learn by doing | Tutorial | What they will build, then steps that each end in a visible result |
| Finish a task | How-to | Prerequisites, steps, expected output, failure cases |
| Look something up | Reference | Dry and complete, arranged like the thing it describes |
| Understand a decision | Explanation | Context, constraints, alternatives, consequences |

A how-to assumes competence and skips theory. A tutorial never assumes the reader can recover from a missing step. An explanation may argue a position; a reference may not.

## Sentences

- One instruction per sentence. One thought per sentence everywhere else.
- Put the condition before the step it governs.
- Talk to the reader as "you" for instructions, in the present tense.
- Name the actor. Passive voice is for the case where the actor is unknown or irrelevant.
- Keep sentences under about 25 words. Split at the "and" that joins two ideas.
- Vary length on purpose. A short sentence lands a conclusion; three short sentences in a row sound like a list.
- Start with the subject, not with a stage direction. No "In order to", "It is important to note that", "Let's take a look at".

## Paragraphs and Structure

- The first sentence states the point; the rest supports it. If the point arrives in sentence four, delete the first three.
- One idea per paragraph, three to five sentences. A wall of text hides the requirement inside it.
- Headings carry the point, in sentence case: "Cache invalidation runs after commit", not "Caching".
- Mirror the structure of the subject. A reference with six options gets six symmetric sections, not a story.
- End on the last fact. No summarizing closer that repeats the section.

## Lists, Headings, Code

- Numbered list for a sequence; bullets for a set; a table when two or more attributes repeat per item.
- Every list item is parallel in form. An item that needs two sentences becomes prose.
- Do not start every bullet with a bold label. If the label carries no information, delete it; if it carries the fact, make it the sentence.
- One `h1`, no skipped levels, sentence-case headings.
- Code in code font, UI elements in bold, file paths exactly as they exist.
- Every command in a procedure is one the reader can paste. Placeholders are in angle brackets and named once.
- A code block without its expected output is a claim, not an instruction.

## Punctuation and Formatting

- Prefer a period over a dash. No em dashes or en dashes as connectors, and no parentheses doing their job.
- A colon introduces a list or an example, never a mid-sentence pause.
- Straight quotes, serial comma, no "(s)".
- Keep "only" and "not" beside the word they change.
- No slashes as "and/or": write the two cases.
- No decorative emoji, and no bold on every proper noun.

## Words That Mark a Draft

Replace on sight. The right column is the fact the sentence was avoiding.

| Draft | Write instead |
|---|---|
| delve into, dive deep | examine, read, measure |
| pivotal, crucial, game-changing | required, blocking, the one that fails |
| seamlessly, effortlessly | automatically, without a restart, in one call |
| foster, empower, enable | allow, run, provide |
| landscape, realm, ecosystem | codebase, tooling, the packages involved |
| a testament to, underscores | shows, proves, causes |
| robust, scalable, powerful | the number that makes it true |
| experts agree, best practice dictates | the RFC, benchmark, or rule with its source |
| not just X, but Y | state Y |
| from A to B (no real scale) | pick the two ends, or cut it |

Also cut: "in today's world", "it is worth noting", "at the end of the day", "this is where X shines", "I hope this helps", "let me know if".

## The Cut List

- Opening that announces the document. Start at the first instruction or fact.
- Closing paragraph that repeats the body. Delete it.
- Three-item lists where two items came from the sentence and the third was added for rhythm.
- Hedges stacked into one sentence. One "may" at most.
- Sentences that would fit unchanged in any other project's docs. They carry no information about this one.
- Adverbs propping up a weak verb: "runs quickly" becomes the measured number.
- Abstract nouns standing in for a mechanism: platform, surface, primitive, harness, scaffolding, paradigm, flywheel. Name the thing.

## Edit Pass

1. Read the draft for the claim it makes. If you cannot state the claim in one sentence, the draft is not ready.
2. Cut announcements, closers, and sentences with no fact.
3. Replace inflated words and hedges using the table above.
4. Fix sentence length and put conditions before steps.
5. Read the commands as a stranger: every path real, every output shown.
6. Check numbers, dates, and names against the source once, then again after the edits.
7. Compare the voice with the surrounding files and match it. A README shout and a runbook whisper in the same repository read as two authors.

## Exceptions

Leave alone: verbatim quotations with a source, legal and license text, code identifiers that happen to be common words, changelog history that must contrast old and new behavior, and a deliberately casual note in a personal document. "Slop" is a defect when it hides facts, not when a sentence is friendly.
