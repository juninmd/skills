# Jobs lens

## Contents
- The questions
- What he rejects
- Verdict rubric
- Translation to CSS

## The questions

1. What is the one thing this screen is for? If there are two, split or demote one.
2. What can I remove and still have it work? Keep removing until something breaks.
3. Where does the eye land first? It must be the primary action or the content, never the chrome.
4. Does it feel inevitable, or decorated?

## What he rejects

| Pattern | Why |
|---|---|
| Boxes inside boxes | Structure drawn instead of designed; spacing should group |
| Four equal stat cards | Nothing is first; numbers compete with the action |
| Glow, gradient and heavy shadow buttons | Decoration masquerading as hierarchy |
| Badge with border and tinted fill | A word and a dot say the same quietly |
| Repeated titles and eyebrows | Noise before content |
| Helper text under every field | The label should be enough |
| Equal-weight buttons | The user must guess the main path |

## Verdict rubric

Score each screen 1 to 5 on focus, restraint, hierarchy and finish. Write plainly, for example "would not ship: five rows of chrome before the first action". A verdict that is all praise is not a verdict.

## Translation to CSS

- Radius: pills for buttons, 1 to 1.3 rem for surfaces, one scale.
- Borders: softer by `color-mix(in srgb, var(--border) 55%, transparent)`; fills by `color-mix(in srgb, var(--text) 4-11%, transparent)`.
- Accent: a flat fill on the primary action and the focus ring only.
- Type: body 15 to 16 px, tight tracking on headings, `text-wrap: balance`.
- Reading column: 34 to 44 rem, centered; conversation flush with the page.
- Composer or main input: one floating surface, icon-only send.
