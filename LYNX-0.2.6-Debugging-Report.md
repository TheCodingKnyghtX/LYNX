# LYNX 0.2.6 Debugging Report

> This report was originally titled "LYNX 0.3.0 Full Debugging Report". Its fixes shipped as version 0.2.6 according to `CHANGELOG.md`; version 0.3.0 added plugins. The `active` shadowing fix and class merging (items 17 and 18) and the documentation cleanup (item 19) are not listed in the 0.2.6 changelog entry.

## Scope

The pass reviewed the compiler/parser, generated runtime, CLI, Studio preview and embedded docs, all examples, packaging workflow, and chess public helper behavior. Existing tests were supplemented with adversarial regressions.

## Confirmed defects corrected

1. `.left` and `.right` were tested as both arrow keys and mouse buttons, preventing valid events.
2. `.once`, debounce, throttle, and bound-input focus used temporary render indexes that shifted when conditional content changed.
3. Top-level CSS at-rules such as `@font-face` discarded direct declarations.
4. Component default props were evaluated outside component scope and could not refer to earlier props.
5. Duplicate timing modifiers, attributes, binding modifiers, element IDs, page declarations, and lang declarations lacked clear diagnostics.
6. Compiler warnings disappeared when a later fatal error occurred.
7. CSS containing a raw `</style>` sequence could break the generated document structure.
8. `prevent` and `stop` inside named actions could reference no active event.
9. The CLI could mistake an option value for the input file and silently ignored unknown options.
10. Studio still used a version-specific 0.2.1 recovery key, forgot filenames, overwrote dirty source without confirmation, and did not refresh when Auto-run was re-enabled.
11. Studio preview instrumentation loaded after application code, missing startup errors.
12. Preview-ready messages and fallback timers could overwrite a runtime-error status.
13. One runtime error could appear twice through console and `lynx:error` reporting.
14. Relative resources inside Blob previews had no useful base URL.
15. Studio was manually embedded without a reproducible compiler/examples/docs build pipeline.
16. Chess's public `play()` helper could throw on malformed squares or accept invalid promotion symbols.
17. A runtime local named `active` shadowed valid user state/computed values named `active`, breaking common dynamic-class expressions. Internal render locals now use reserved `__` names.
18. Static shorthand classes plus dynamic `@class` generated duplicate attributes; they now merge and deduplicate. Shorthand `#id` plus `@id` is rejected.
19. Release documentation contained duplicate/misnumbered version sections and stale debugging artifacts.

## Added regression coverage

- Arrow-key and mouse-button direction filters
- Conditional `.once` identity
- CSS at-rule declarations and raw-text terminators
- Component defaults referencing props
- User state named `active` and dynamic/static class merging
- Duplicate declaration diagnostics
- Warning preservation on failure
- Named-action event context
- CLI option ordering and validation
- Studio docs, preview startup, storage, Auto-run, and error-state behavior
- Chess malformed-input and promotion validation

## Remaining limitations

No full browser was available when this report was written. DOM/runtime logic and generated scripts were tested with Node-based mocks, but Chrome, Edge, Firefox, and Safari visual/focus behavior still requires manual testing. LYNX also remains a full-root rerendering prototype without keyed loop reconciliation, modules, source maps, component-local state, or a restricted expression sandbox.
