# LYNX Development Handoff for GPT Luna

## Mission

Continue developing **LYNX**, an experimental beginner-friendly web language that combines HTML-like structure, CSS-like styling, reactive state, components, and browser events in one indentation-based source file. LYNX should reduce repetitive punctuation and setup without hiding the browser platform. It compiles to portable standalone HTML rather than requiring a hosted service or proprietary runtime server.

## Product goals

1. Make common web pages understandable to a beginner.
2. Keep structure, style, state, and interaction close together.
3. Preserve an escape path to normal HTML, CSS, and JavaScript concepts.
4. Produce deterministic, reviewable, standalone HTML.
5. Escape interpolated text and attributes by default.
6. Give precise diagnostics with stable codes, source locations, and useful fixes.
7. Keep Studio usable offline as one downloadable HTML file.
8. Favor small, testable features over large undocumented syntax additions.

## Non-goals for the current prototype

- Replacing browsers, JavaScript, or CSS.
- Claiming production security without an audit.
- Silently accepting ambiguous syntax.
- Adding server-side behavior without a separate, explicit design.
- Hiding executable code risk: LYNX source is trusted code.

## Current release

Version 0.3.0 contains:

- Compiler API and Node CLI.
- Standalone offline LYNX Studio.
- Mutable state and render-time computed values.
- Conditions and loops.
- Components, props, and one default slot.
- Named actions and built-in action shorthand.
- Element, document, and window events with filters/modifiers.
- Two-way input binding.
- Structured diagnostics and source formatting.
- Examples including counter, todo, forms, components, keyboard tester, and legal chess.

Read these files in order:

1. `README.md` — user tutorial and supported behavior.
2. `CODE-HELP-GUIDE.md` — concise syntax reference.
3. `SPEC.md` — implemented grammar.
4. `compiler/lynx.js` — parser, validation, generator, and browser runtime template.
5. `test/` — executable behavior contracts.
6. `DEBUGGING.md` and release debugging reports — known lessons.

## Syntax principles

- Two-space indentation is canonical; tabs are errors.
- Top-level declarations are explicit: `page`, `lang`, `state`, `computed`, `action`, `component`, `styles`, `ready`, `view`.
- Blocks end with `:` and own more-indented lines.
- HTML elements are lowercase or aliases; components begin uppercase.
- Text interpolation uses `{expression}` and is escaped.
- A whole dynamic attribute or prop can use `{expression}`.
- HTML attributes use `@name: value`.
- Component values use `prop name: value`.
- Bindings target mutable state only.
- Event syntax is `on [window|document] event.modifier:`.
- New syntax must be unambiguous under indentation parsing and must receive validation, diagnostics, docs, and tests.

## Implementation rules

### Compiler

Keep compilation stages separate:

1. Normalize/tokenize source.
2. Parse to a simple AST.
3. Validate declarations, scopes, directives, expressions, and component use.
4. Generate CSS and HTML/runtime JavaScript.
5. Syntax-check generated runtime JavaScript before returning output.

Do not silently ignore a parsed directive. Either implement it or report a stable diagnostic.

### Runtime

- State-changing events schedule one rerender.
- Preserve focused bound inputs and selection where practical.
- Clean up global listeners before rerendering.
- Keep `.once` consumed across rerenders.
- Catch render/event failures and surface them both in-page and to Studio.
- Avoid implicit network dependencies.

### Studio

- Keep Studio self-contained and offline.
- Rebuild Studio with `npm run build:studio`; it generates the embedded compiler, examples, and documentation from project sources. Do not hand-maintain divergent copies.
- Treat compile failure as invalid output: clear stale downloadable HTML.
- Run previews in a sandboxed fresh document.
- Preserve readiness/error messaging, Runtime output, reload, focus, and open-in-tab controls.
- The application preview may disable scripts; instruct users to download Studio and open it in a browser.

### Security

- Interpolated text and attributes must remain escaped by default.
- Never describe untrusted LYNX source as safe merely because interpolation is escaped; actions and expressions execute code.
- Avoid enabling same-origin access in Studio preview unless a documented feature requires it and tests cover the risk.
- Avoid automatically loading remote scripts or resources.

## Required change workflow

For every release:

1. Start from the latest verified ZIP/project.
2. Add or update tests before or with the implementation.
3. Update compiler version, package version, Studio embedded compiler, docs, examples, changelog, and migration notes together.
4. Run `npm test`.
5. Run `npm run build:examples` and `npm run build:studio`.
6. Validate every example with the CLI.
7. Syntax-check the compiler, CLI, Studio scripts, and generated runtime scripts.
8. Parse Studio and generated HTML structurally.
9. Reopen the final ZIP, verify unique relative paths and CRCs, rerun tests from the reopened package, and compare expected files.
10. Report structural validity, behavioral coverage, visual limitations, and delivery separately.

Do not claim browser visual validation unless a real browser was used. Mock/VM tests validate logic, not pixel layout or native focus behavior.

## Testing expectations

Tests should cover:

- Parser success and each diagnostic path.
- Runtime state updates and binding.
- Components, props, slot rendering, and recursion rejection.
- Event filters/modifiers, global listener cleanup, debounce/throttle, and `.once`.
- Studio compile, preview creation, readiness handshake, stale-output prevention, runtime messages, file download, and focus control.
- Every example compiling and executing at least one important interaction.
- Regression tests for every reported user bug.

The chess example additionally tests checkmate, king safety, castling, en passant, promotion, stalemate, and prohibition on king capture. Its rules are based on the official FIDE Laws of Chess effective 1 January 2023. Tournament procedures such as physical touch-move, clocks, score sheets, and arbiter penalties are outside the web example.

## Important current limitations

- The runtime replaces the root HTML rather than using a virtual DOM.
- Component state is global; components do not have isolated local state or lifecycle hooks.
- Only one default slot exists.
- There is no module/import system, router, source map, static type system, SSR, hydration, or package manager.
- Expressions and actions are JavaScript-compatible trusted code, not a sandboxed language.
- Complex CSS at-rules and nested interpolation braces need further design.
- Browser behavior must be tested in real Chrome, Edge, Firefox, and Safari before production claims.

## Recommended roadmap

1. Source maps and generated-code line mapping.
2. Multi-file modules/imports with deterministic bundling.
3. Named slots and component-local state.
4. Keyed list reconciliation or a minimal DOM patcher.
5. Accessibility diagnostics for images, form labels, headings, and keyboard access.
6. A formal expression grammar or optional restricted-expression mode.
7. CSS parser improvements, variables, and keyframe validation.
8. Testable lifecycle hooks and effect cleanup.
9. Router and URL-state primitives.
10. Reproducible browser integration tests and release automation.

## Decision standard

A feature belongs in LYNX when it makes a frequent web task materially clearer, remains teachable, compiles predictably, produces portable output, has an understandable failure mode, and can be fully documented and tested. Prefer improving diagnostics or tooling over adding shorthand that creates ambiguity.

## Official chess reference used for 0.3.0

- FIDE Handbook, **FIDE Laws of Chess**, approved 7 August 2022 and effective 1 January 2023: `https://handbook.fide.com/chapter/E012023`

## Plugin architecture added in 0.3.0

Plugins are trusted JavaScript extension objects. Preserve the public APIs `registerPlugin`, `unregisterPlugin`, and `listPlugins`, source-level `use "name"`, repeatable CLI `--plugin FILE`, and Studio's built-in toolkit registration. Keep plugin resolution deterministic, reject alias conflicts, wrap plugin failures in stable LNX700-series diagnostics, and never imply that third-party plugins are sandboxed. The included `plugins/lynx-toolkit.js` is the reference implementation and `examples/plugin-toolkit.lynx` is its integration example.
