# Test Tours

What a tester varies once the happy path works. Pick the rows that fit the charter; a row that cannot fail for this feature is noise.

## Variations by question

| Question | Try |
|---|---|
| What does it accept? | the same name in other case or with a space at the end, empty, only spaces, zero, negative, huge, `12,50` and `12.50`, accents, emoji, quotes, `<b>x</b>`, a 300-character name, pasted text |
| What happens twice? | every action, not only the form: double click on save **and** on delete, Enter twice, finish what is finished, the same command again, submit during loading, two tabs |
| What if I stop midway? | reload, back button, cancel, close and reopen, lose the network, let the session expire |
| Was it really saved? | reload, restart the app, open in another tab, export and compare |
| What if there is nothing, or too much? | first use with no data, one item, a filter with no result, 500 items |
| Does it hold together? | change the view (filter, sort, search, page), then act on an item; act, then change the view |
| Who else uses it? | logged out, another role, another user's URL, the hidden button's request sent by hand, a role that changes while the page is open, two people on the same item |
| Who gets told? | the e-mail, message, or log the action should cause: arrives once, to the right person, and not when the action failed |
| Where do they use it? | 390 px and 1280 px wide, keyboard only, 200% zoom, dark theme, another language or time zone |
| What does it say when it fails? | is the message in the user's words, and does it say what to do next? |

These follow the product elements of Bach's Heuristic Test Strategy Model (structure, function, data, interfaces, platform, operations, time). Use the list once at the end to spot an element no charter touched.

## By surface

| Surface | Real entry point | Look also at |
|---|---|---|
| Web | browser at 1280 px and 390 px | console errors, failed requests, horizontal scroll, focus order |
| CLI | the installed command in a clean folder | exit code, stderr, `--help` matching behavior, a path with spaces, piped output |
| API | HTTP calls copied from the docs | wrong type, missing field, unknown id, status code, error body |
| Library | a fresh project that installs and imports it | README sample pasted verbatim, types, supported runtimes |
| Desktop or mobile | the packaged build or emulator | first run, permissions, resize, offline, resume |
| Bot or job | a real message or a forced run | the message the person receives, a repeated run, wrong input |
| Docs, templates, agent skills | following the text literally as a newcomer | every command, link, and promised output |

## Oracles: why is it wrong?

A finding needs a reason stronger than taste. Name the first that applies:

1. **Claims** in the README, UI text, help, or issue.
2. **Product**: a sibling feature does the same thing differently.
3. **History**: it worked in an earlier version.
4. **Purpose**: the user cannot finish what the feature is for.
5. **Standards**: accessibility, locale, HTTP, file format, law.
6. **Comparable products** and **user expectation**. Alone, these usually make a `suggestion`.

## Suggestions worth reading

Suggestions come from using the app, not from the source. Note each moment when you, as the user:

- did not know what to do next, or whether it had worked;
- repeated the same steps, or typed what the app already knew;
- could not undo, or feared a click;
- looked for something and found it elsewhere, or not at all;
- needed a paper, a calculator, or another app to finish.

Write the title as what the user would have, and the `gain` in one sentence. Keep the best five, most useful first. Code cleanup, atomic writes, and missing test tools are engineering notes, not suggestions: leave them out, or log a `bug` when you can show the user losing something.

## Severity

| Level | The user |
|---|---|
| critical | loses data or money, is exposed, or cannot use the app |
| high | gets a wrong result, or a main feature fails with no way around it |
| medium | is blocked in a secondary case, or needs a workaround |
| low | is annoyed: wording, alignment, polish |

Severity is impact. Fix order also weighs how many users reach it: a typo on the first screen can come before a rare medium.

## When to stop exploring

Every charter ran, and the last pass over the riskiest features brought nothing new. When time ends first, stop and list the charters that did not run.

**Sources:** [ISTQB Foundation syllabus 4.0.1](https://www.istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf) (test activities, confirmation and regression testing, defect report); [Session-Based Test Management](https://www.satisfice.com/download/session-based-test-management); [Heuristic Test Strategy Model](https://www.satisfice.com/download/heuristic-test-strategy-model); [FEW HICCUPPS](https://developsense.com/blog/2012/07/few-hiccupps) (oracles).
