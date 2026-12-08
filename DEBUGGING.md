# LYNX Debugging Guide

This guide records defects found in earlier LYNX releases, the lessons learned from them, and the limits that still apply to the prototype. For help with a compiler error, see the diagnostic codes in `SPEC.md` and the troubleshooting section of `LANGUAGE-GUIDE.md`.

The release-by-release history is in `CHANGELOG.md`. Detailed reports are in `LYNX-0.3.0-Debugging-Report.md` and `LYNX-0.3.0-Plugin-Report.md`.

## Defects fixed in 0.2.1

Version 0.2.1 focused on the LYNX Studio preview pipeline and broad compiler/runtime reliability.

1. **Stale preview after compiler errors** — a failed build now replaces the old application with a compiler-error preview.
2. **Stale HTML export** — Download HTML now recompiles changed source and refuses to export when that compilation fails.
3. **Inconsistent `srcdoc` execution** — Studio now prefers a fresh Blob URL for every preview and falls back to `srcdoc` only if needed.
4. **No preview readiness signal** — the preview sends a token-scoped ready message to Studio.
5. **Hidden runtime failures** — console output, uncaught errors, rejected promises, and `lynx:error` events are shown in the Runtime panel.
6. **Preview race conditions** — Studio ignores messages from older preview generations.
7. **Overly permissive iframe origin** — `allow-same-origin` was removed from the sandbox.
8. **Unclear stale state** — editing with Auto-run off marks the preview as out of date.
9. **Unsafe storage assumptions** — local-storage failures no longer stop Studio initialization or compilation.
10. **Unhandled file/format operations** — file reads and formatter failures now produce visible feedback.
11. **`.once` reset on rerender** — consumed once-handlers remain consumed for their stable generated handler position.
12. **Silently ignored component directives** — attributes, bindings, and events on component uses now produce `LNX519`.
13. **Invalid generated JavaScript discovered too late** — the compiler syntax-checks its generated runtime before returning HTML.
14. **Reserved declaration and parameter names** — JavaScript/runtime-reserved names now receive compiler errors.
15. **Weak event configuration validation** — duplicate modifiers, debounce+throttle conflicts, and excessive delays are rejected.
16. **Computed values unavailable to named actions** — computed bindings now remain in runtime scope and refresh before rendering.
17. **Inline component text discarded** — `Card: "text"` now contributes text to the component slot.

## Automated checks added in 0.2.1

The current test suite runs with `npm test`; see `package.json` for the full list.

- Compiler unit/regression tests
- Initial runtime execution for every included example
- Counter reactive click test
- Chess selection and legal move test
- Studio initialization and compilation test using a DOM mock
- Blob preview construction and ready-message handshake
- Preview bridge and generated runtime syntax checks
- Compile-failure preview replacement
- Stale-download prevention
- Runtime error message handling

## Remaining prototype limitations

- The automated tests use Node-based DOM mocks, not real browsers. Cross-browser visual and focus behavior must still be checked manually in Chrome, Edge, Firefox, and Safari.
- LYNX still rerenders the full root rather than using a keyed virtual DOM. Focus is preserved for bindings, but arbitrary DOM state may reset.
- Source event sites identify `.once` listeners across conditional rerenders. Unkeyed loop reordering can still transfer occurrence identity between list items.
- Components have one default slot and no direct component-root attribute/event forwarding yet.
- LYNX expressions and actions are JavaScript-compatible trusted code, not a security sandbox.

## Lessons from the 0.3.0 debugging pass

- Do not use temporary render-array indexes as persistent event or binding identity. Conditional branches can shift those indexes.
- Event modifiers with overloaded names must be interpreted using the event type. `.left` cannot be tested as both an arrow and a mouse button.
- Preview instrumentation must load before application code or startup failures will be missed.
- A later ready message or timeout must not overwrite an earlier runtime-error state.
- Generated Studio copies must come from a builder and template; manual embedded copies drift quickly.
- CLI parsers must distinguish positional arguments from option values.
- CSS at-rules may contain declarations directly; do not discard them when there is no parent selector.

- Never use ordinary variable names such as `active` for runtime locals inside the render scope; they can shadow user declarations. Internal runtime locals must use the reserved `__` prefix.
