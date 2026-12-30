# Changelog

## Unreleased

### Studio

- Tabs: Studio keeps several `.lynx` files open at once, one per tab, with new, rename, close and a dot for unsaved changes (#18 step 2). **Open** can pick several files, **Save all** downloads each changed file, and **ZIP** downloads every open file together. The preview shows the current tab; each file is still its own page. Open tabs are kept in IndexedDB (or local storage where IndexedDB isn't available) and come back after a reload. The 0.3 single-file recovery copy becomes the first tab the first time, and is left in place. Choosing an example or **New** now opens a tab instead of replacing the editor, so they no longer ask before replacing your code.
- Autocomplete lists common HTML elements first. SVG drawing parts, MathML, outdated tags and page-level tags such as `head` move to the end of the suggestions, and are labelled "SVG" or "MathML". Inside an `svg:` block (but not its `foreignobject:`), SVG parts are suggested first. A tag you've typed in full stays at the top, and tags that start with what you typed stay ahead of looser matches.

### Docs

- New beginner walkthrough, `docs/first-15-minutes.md`: open LYNX, run the club-events starter, add a "Clear search" button, fix a typo with the compiler's help, and share the HTML file, in Studio or on the command line. It is in Studio's Docs tab as "First 15 Minutes". `test/first-15-minutes.js` and `test/browser/first-15-minutes.js` follow its steps, so it can't drift from the starter, the CLI or Studio. The 0.4.0 run of the journey is recorded in `docs/journey/0.4.0.md`.
- Studio's **Load example** menu now lists the club-events starter first, as "Club Events (starter)".

### Internal (0.4.0)

- Compiler split continued: stages 3 and 4, finding the page's plugins and applying their aliases and transforms, now live in `compiler/src/plugins.js` with the plugin registry, each with a written contract and tests in `test/stages.js`. Output is unchanged.
- Stage 5, the semantic checks, now lives in `compiler/src/validate.js` with a written contract. Splitting quoted text into `{expression}` parts (`interpolation.js`) and compiling action steps (`actions.js`) get their own modules, because both the checks and the generator use them. Output is unchanged.
- Stage 6, writing the page (CSS, HTML and the runtime), now lives in `compiler/src/generate.js` with a written contract, and the version number in `compiler/src/version.js`. `compiler/src/index.js` is now only the entry point and public API. Output is unchanged.
- The browser runtime, the script inside every compiled page, now lives in `compiler/src/runtime.js` with a written contract for the parts the generator fills in. This finishes the compiler split planned for 0.4.0. Output is unchanged.
- New speed and size report: `npm run report:perf` prints compile time and HTML bytes (split into CSS, markup and script) for the seven examples and the starter project. Baseline numbers are in `docs/speed-and-size.md`.
- New `docs/architecture.md` explains the compiler's six stages, the shared modules, how the bundle is built, and how to add an error, a word or an output change.

## 0.3.2 — 2026-12-22

Security hardening release. Some code that compiled in 0.3.1 is now rejected with a new error, and some unsafe dynamic values are now blocked at runtime. Read "Updating from 0.3.1 to 0.3.2" in `MIGRATION.md` before upgrading. This release also includes work that was first planned for 0.4.0, because it was already on `main`: Studio autocomplete and the first steps of the compiler split (see Internal, which doesn't change output).

### Breaking changes

All of these are described, with before-and-after examples, in `MIGRATION.md`.

- New error `LNX525`: `text:`, `title:`, `subtitle:`, `p` and `h1`–`h6` can no longer contain block elements such as a nested `text:` or `box:`. Browsers split those out of the paragraph, so the page didn't match the source (#22). This includes blocks inside inline wrappers (`text:` → `span:` → `box:`) and block content passed into a component slot that sits inside a paragraph. The bundled `events-and-forms.lynx` example had this bug and is fixed.
- New error `LNX530`: `button`, `span`, `label`, `strong` and other inline-only elements can no longer contain block elements such as `text:` (a `<p>`) or `box:`. Write `button: "Save"` instead of a `text:` line inside the button (#37).
- New error `LNX529`: `bind` can only set `value` or `checked`. Before, `bind innerHTML:`, `bind srcdoc:` and `bind href:` assigned data directly, which could run it as code and skipped the URL check (#24).
- New error `LNX526`: `@on…` event-handler attributes and `@srcdoc` no longer accept dynamic values, because the browser would run the data as code or HTML.
- New error `LNX528`: an `each` loop variable can't use a reserved name such as `event`, `window`, a JavaScript keyword, or a name starting with `__`. Before, `each event in items` silently hid the browser event from `on` blocks inside the loop.
- `setTimeout`, `setInterval`, `requestAnimationFrame` and `fetch` are now reserved names and can't be used for `state`, `computed`, actions, parameters (`LNX502`, `LNX521`) or `each` loop variables (`LNX528`).
- `\{` and `\}` in quoted text now mean a literal brace (RFC 0002). Text such as `"\{name}"`, which used to show a backslash and the value, now reports `LNX514`. Text without `\{` or `\}` keeps its 0.3 meaning.
- New error `LNX111`: the invisible line separators U+2028 and U+2029 are rejected anywhere on a line, including inside strings and comments. 0.3.1 compiled many such lines (text pasted from the web or Word often contains them) and gave a confusing `LNX309` or `LNX602` for others. Delete the character, or write `{"\u2028"}` to show one in text.
- New limits: more than 200 levels of nested blocks is `LNX110`, and more than 200 levels of components inside components is `LNX527`. 0.3.1 compiled such pages up to roughly 3000 and 1000 levels, then failed with `LNX999` or `LNX603`. Move deep content into components or flatten it.
- Dynamic URLs that could run code are blocked, and dynamic `@style` objects and interpolated `@style` values that could add CSS are dropped, at runtime. A whole-expression `@style: {s}` is still used as written. See Security.

### Security

- Dynamic URL attributes (`href`, `src`, `action`, `formaction` and others) and `go` now block `javascript:` and `vbscript:` URLs at runtime.
- Dynamic `@style` objects can no longer add extra CSS declarations: values containing `;`, `{` or `}` and keys that aren't CSS property names are dropped. Interpolated values in quoted `@style` text follow the same rule (#24).
- `bind` can only set `value` or `checked` (new error `LNX529`, above), so data can no longer reach `innerHTML`, `srcdoc` or an unchecked URL through `bind` (#24).
- New warning `LNXW03` for a fixed `javascript:` URL in `@href` and other URL attributes.

### New features

#### Language

- Quoted text can show literal braces with `\{` and `\}`, and expressions can contain braces inside strings and objects, such as `{'}'}` and `{ {a: 1}.a }` (RFC 0002). Text without `\{` or `\}` keeps its 0.3 meaning.
- State changed inside a `setTimeout`, `setInterval`, `requestAnimationFrame` or `fetch` callback now rerenders the page, including after `await` and `response.json()`. Before, the page kept showing the old values (#36).

#### Error messages and help

- Added `docs/diagnostics.md`, a reference for every error and warning code, each with a broken and a fixed example that the tests check. The CLI now prints a `help:` link to the code's entry under each error and warning, and `LYNX.diagnosticUrl(code)` returns that link (#14).
- Added hints to the codes that had none: `LNX103`, `LNX108`, `LNX109`, `LNX503`, `LNX504`, `LNX509`, `LNX511`, `LNX516`, `LNX517`, `LNX705` and `LNX706` (#14).
- New warning `LNXW05` for a lowercase view element that isn't an HTML element, SVG element or alias, such as `buton:`. Custom elements with a dash are never flagged.
- More "Did you mean …?" hints: misspelled event modifiers, components, props, bound state names, bind properties and modifiers, and built-in actions such as `incremnt count`. Each one comes with a `fix` that editors can apply, and `LYNX.vocabulary()` lists the words for autocomplete.

#### LYNX Studio

- LYNX Studio is published to GitHub Pages at https://thecodingknyghtx.github.io/LYNX/ from `main` by a new workflow, `.github/workflows/pages.yml`. It runs the test suite, builds Studio, and deploys it (#18, step 1).
- Studio has autocomplete. As you type it suggests what fits at the cursor: top-level keywords, elements and aliases, your own components (with their required props filled in), events after `on`, modifiers after `.`, `bind` properties, attributes after `@`, classes from your styles, CSS properties, built-in actions, and your state, computed and action names inside `{ }` and `on` blocks. On a computer a menu opens at the cursor (arrow keys, Enter or Tab to insert, Esc to close, Ctrl+Space or Option/Alt+Esc to open it). On a phone the suggestions are a row of tappable chips just above the keyboard.
- Smart Enter keeps the current indentation, and indents one more level after a line ending in `:`. It works with phone keyboards too.
- Tap-to-fix: when an error or warning says "Did you mean …?", the Diagnostics tab shows a **Fix** button that makes the change.
- The suggestion logic is its own file, `compiler/lynx-assist.js`, so the planned VS Code extension can reuse it.
- Studio's Docs tab now includes the error code reference as **Error Codes**. Each error and warning in the Diagnostics tab has a **How to fix** button that opens its entry, and typing a code into the Docs search lists its entry first (#14).
- Studio works better on phones. Narrow screens show one pane at a time with a **Code / Output** switch, Run stays visible next to it and opens the output, and tapping a diagnostic jumps back to the code. The example menu is no longer hidden on phones, the phone keyboard no longer auto-capitalizes or autocorrects code, buttons are easier to tap, and the layout fits the visible screen when the browser's address bar shows or hides.
- On first load, Studio now names the default example `component-dashboard.lynx` instead of `untitled.lynx`, matching the Examples menu (#12).

#### Documentation

- RFC 0001 (modules and imports, planned for 0.5.0) is accepted, with its decision record in `docs/decisions/`. RFC 0002 records the literal-brace escape.
- Every LYNX code sample in the documentation is now compiled by `test/docs-samples.js` in CI, so samples can't drift from the language.
- New `skills/lynx/` folder: an Agent Skill that teaches AI assistants to write LYNX, with a check-and-fix loop, a complete example page, traps that compile without an error, and an error table in `references/errors.md`. Its samples are checked by `test/docs-samples.js`.

### Fixes

- The chess and events-and-forms examples no longer put a paragraph inside a button or label.
- After a rerender, focus now returns to the control that had it, such as a button with `on click:`. Before, only bound fields kept focus, so keyboard users were sent back to the top of the page after every button press. Restoring focus no longer re-runs `on focus:` handlers, which used to freeze a page with a bound input that had `on focus:`.
- Very deep nesting now reports `LNX110` instead of crashing with `LNX999`. Long chains of components inside components report their own code, `LNX527`, instead of an unclear `LNX603`.
- The plugin errors `LNX702` and `LNX703` now point to the `use` line and include a hint.
- An error thrown by an `async` timer callback is now shown in the page's runtime error panel instead of being lost.
- Lines containing U+2028 or U+2029 now report `LNX111` instead of a confusing `LNX309` or `LNX602`.
- Lines with long runs of spaces no longer slow the compiler down. A 100,000-space line took about 4 seconds, because of a slow trailing-whitespace check, and now takes under a millisecond.
- A tab inside text is no longer reported as a tab-indentation error.
- `lynx build` refuses to overwrite its own source file, whether the output is the same path, a symlink or a hard link to it (0.3.1 overwrote it in all three cases), and missing files or folders get a plain-language error.
- Element names that match built-in JavaScript object properties, such as `constructor`, `toString` or `valueOf`, now compile as ordinary elements instead of failing with the internal error `LNX999`. A plugin can now also define an alias with one of those names. Found by the new fuzz test (#19).

### Testing

- Added golden output tests. Every example's compiled HTML, and a representative input for each diagnostic code, are now saved and compared on every test run (#19).
- Added a fuzz test that compiles thousands of randomly changed programs on every test run. It checks that the compiler never crashes, hangs or reports `LNX999`, and that generated pages stay well formed (#19).
- Added a real-browser test (`npm run test:browser`, Playwright and Chromium, run in CI) using the new club events starter in `starters/club-events/`.
- Added `test/security.js`, with regression tests for the security and robustness fixes above.
- Added tests that plugin transforms run before semantic validation: a plugin can supply a component the page uses, and mistakes a plugin introduces are still reported (#19).

### Internal

These changes reorganize the compiler source and don't change its output: the bundle compiles every program to the same HTML, byte for byte, as before the move.

- The compiler source now lives in `compiler/src/`, one module per stage, and `npm run build:compiler` bundles it into the single `compiler/lynx.js` that the CLI, Studio and `<script>` users load. The bundle still works the same way everywhere: same API, same output, byte for byte. This first step moves the tokenizer (stage 1) and the shared diagnostics (`LynxError`, `errorAt`, `warningAt`) into their own files, each with a written contract and tests in `test/stages.js`. CI fails if `compiler/lynx.js` is out of date with its source.
- Stage 2, the parser, now lives in `compiler/src/parse.js` with a written contract for the document tree it returns. The language's word lists and element sets moved to `compiler/src/language.js`, and small text helpers to `compiler/src/text.js`. Output is unchanged.
- The rest of the compiler split (#19) is still planned for 0.4.0. Semantic checks and code generation are still in `compiler/src/index.js`.

## 0.3.1 — 2026-12-17

Correctness baseline release. No LYNX syntax changes. One diagnostic code changed: see the migration guide.

### Documentation

- Restored the full tutorial as `LANGUAGE-GUIDE.md`, verified against the 0.3.0 compiler. Studio's Docs menu now lists the README as **Overview** and the tutorial as **Language Guide**.
- Removed the internal GPT Luna development handoff from the repository and from Studio's Docs menu. `AGENTS.md` and `CONTRIBUTING.md` now hold contributor guidance.
- Completed `SPEC.md`: `use` grammar, alias table, built-in action forms, attribute, binding, loop, comment, and `ready:` rules, the plugin diagnostic family, and a table of every diagnostic code.
- Listed the plugin diagnostic codes in `PLUGIN-GUIDE.md` and warned that `transformDocument` depends on the unstable internal AST.
- Corrected stale version wording in the code help guide, migration guide, and debugging guide.
- Renamed `LYNX-0.2.6-Debugging-Report.md` to `LYNX-0.3.0-Debugging-Report.md` to match the report's own title, with a note that the changelog lists most of its fixes under 0.2.6.
- Documented the optional colon after `page`, `lang`, and `use` (for example `page: "Title"`), which the compiler already accepts.
- Added `CONTRIBUTING.md` and starting points for `docs/rfcs/` and `docs/decisions/`.

### Compiler

- The `LNX518` recursive-component hint no longer refers to LYNX 0.2.
- Plugin registration and compile-time plugin loading now normalize aliases without changing the caller's alias objects or class arrays.
- Unrecognized view lines now report `LNX309` instead of `LNX307`; `LNX307` remains reserved for incompatible event filters. See the migration guide if tooling matches diagnostic codes.

## 0.3.0 — 2026-12-07

- Added trusted plugin registration and source-level `use` declarations.
- Added plugin aliases, CSS, runtime code, custom actions, and AST transform hooks.
- Added repeatable CLI `--plugin FILE` support.
- Added the `lynx-toolkit` reference plugin and Plugin Toolkit example.
- Embedded the reference plugin in LYNX Studio.
- Added plugin validation, conflict diagnostics, documentation, and regression tests.

## 0.2.6 — 2026-12-07

### Compiler/runtime fixes

- Disambiguated `.left` and `.right`: arrow filters on keyboard events and mouse-button filters on click/button events.
- Added compatibility diagnostics for key-only and mouse-button-only event modifiers.
- Stabilized `.once`, debounce, throttle, and binding identity across conditional rerenders using source-site identities.
- Preserved focused bound fields when earlier conditional bindings disappear.
- Preserved declarations in top-level at-rules such as `@font-face`.
- Escaped CSS raw-text terminators in generated HTML.
- Evaluated component default props inside component scope, allowing defaults to reference earlier props.
- Added diagnostics for duplicate page/lang declarations, attributes, IDs, binding modifiers, and timing modifiers.
- Preserved warnings collected before a fatal compiler error.
- Enabled `prevent`, `stop`, and custom dispatch from named actions through the active event context.
- Cleared stale in-page runtime error panels after a later successful render.

### Studio and tooling fixes

- Added a reproducible `npm run build:studio` pipeline using a checked-in Studio template.
- Added full-project example checking and CLI argument regression tests.
- Fixed CLI option-value parsing, unknown-option handling, and command-specific option validation.
- Migrated recovery storage to a stable key and preserved the working filename.
- Added unsaved-change confirmation before replacing source with a file or example.
- Recompiled immediately when Auto-run is re-enabled.
- Loaded the preview bridge before application code so startup failures are captured.
- Prevented ready messages and fallback timers from hiding runtime errors.
- Avoided duplicate Studio reports for one LYNX runtime failure.
- Added a base URL for relative preview resources and safer open-in-tab behavior.
- Added docs-link scrolling and improved documentation keyboard handling.

### Chess robustness

- Rejected malformed square names and invalid promotion pieces in the public move helper.

## 0.2.5 — 2026-12-07

- Replaced the simplified chess example with a legal-move engine based on the FIDE Laws of Chess effective 1 January 2023.
- Added check, checkmate, stalemate, king-safety validation, castling, en passant, selectable promotion, resignation, draw agreement, repetition/move-count rules, common dead-position detection, SAN-style history, board flipping, and move highlighting.
- Added the code help guide, GPT Luna handoff, and embedded offline Studio documentation.

### Studio documentation integration

- Embedded README, code help, specification, migration, changelog, debugging, and GPT Luna handoff documents in Studio.
- Added document selection, generated section outlines, cross-document search, and F1 documentation access.
- Documentation remains available offline in the standalone Studio HTML.

## 0.2.4 — 2026-12-07

- Added the responsive visual keyboard map, simultaneous held-key highlighting, blur cleanup, keyup counts, and keyboard-map regressions.

## 0.2.3 — 2026-12-07

- Removed the keyboard demo from the component dashboard.
- Added a dedicated Keyboard Tester example with key, code, phase, modifier, repeat, count, and history displays.
- Renamed the standalone example from `keyboard-events.lynx` to `keyboard-tester.lynx`.
- Updated Studio’s example library and regression tests.

## 0.2.2 — 2026-12-07

### Fixed

- Replaced the browser-dependent keyboard button demo with a focused input and visible local counter.
- Added a tested keyboard-events example.
- Added a Studio **Focus preview** control for document/window key listeners.
- Normalized legacy browser key values `Esc` and `Spacebar`.
- Added runtime regression coverage for matching and non-matching keyboard filters.

## 0.2.1 — 2026-12-07

### Fixed

- Replaced direct `srcdoc` preview updates with fresh Blob-based preview documents and a safe fallback.
- Added preview readiness, loading, stale, compile-error, and runtime-error states.
- Added Runtime console/error capture, Reload Preview, and Open in Tab.
- Prevented stale HTML downloads after compilation failures.
- Added safer local-storage and file-read handling.
- Removed `allow-same-origin` from the preview sandbox.
- Fixed `.once` events so rerendering does not reactivate them.
- Added final generated-runtime syntax validation and JavaScript reserved-name checks.
- Added duplicate/reserved parameter checks and event timing/modifier validation.
- Component attributes, bindings, and events now report an error instead of being ignored.
- Added inline text as component slot content and made computed values available to named actions.
- Added Studio smoke tests for the compile, preview, download, and runtime-reporting pipeline.

## 0.2.0 — 2026-12-07

### Added

- Reusable components with required/default props and one default slot
- Computed values
- Named actions
- `else if` branches
- Richer built-in actions: increment/decrement amounts, append, remove, clear, and custom dispatch
- Event modifiers, keyboard/mouse filters, debounce, throttle, and window/document targets
- Explicit and modified two-way bindings
- Structured diagnostics with codes, line/column, source excerpts, and hints
- Compile-time expression and statement syntax validation
- Runtime render/event error boundary
- `compileDetailed`, `validate`, and `format` compiler APIs
- CLI `check`, `format`, JSON diagnostics, and generator control
- Expanded offline IDE playground with files, examples, formatter, preview sizes, diagnostics, HTML output, snippets, shortcuts, auto-run, and local recovery
- Component, event/form, and chess examples

### Changed

- Event markers and runtime event attachment were redesigned.
- The project test suite now validates components, computed values, bindings, event modifiers, diagnostics, formatting, and runtime updates.
- Generated applications identify LYNX 0.2 in the generator metadata.

### Compatibility

Most LYNX 0.1 source continues to compile. See `MIGRATION.md` for behavior differences.
