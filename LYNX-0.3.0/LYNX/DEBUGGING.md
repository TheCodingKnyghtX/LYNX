# LYNX Debugging Guide

This release focuses on the LYNX Studio preview pipeline and broad compiler/runtime reliability.

## Confirmed defects fixed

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

## Automated checks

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
- ZIP path and CRC validation

## Remaining prototype limitations

- The isolated build environment does not include Chrome, Firefox, or another full browser, so final cross-browser visual inspection must be performed manually after download.
- LYNX still rerenders the full root rather than using a keyed virtual DOM. Focus is preserved for bindings, but arbitrary DOM state may reset.
- Source event sites identify `.once` listeners across conditional rerenders. Unkeyed loop reordering can still transfer occurrence identity between list items.
- Components have one default slot and no direct component-root attribute/event forwarding yet.
- LYNX expressions and actions are JavaScript-compatible trusted code, not a security sandbox.

## 0.3.0 lessons

- Do not use temporary render-array indexes as persistent event or binding identity. Conditional branches can shift those indexes.
- Event modifiers with overloaded names must be interpreted using the event type. `.left` cannot be tested as both an arrow and a mouse button.
- Preview instrumentation must load before application code or startup failures will be missed.
- A later ready message or timeout must not overwrite an earlier runtime-error state.
- Generated Studio copies must come from a builder and template; manual embedded copies drift quickly.
- CLI parsers must distinguish positional arguments from option values.
- CSS at-rules may contain declarations directly; do not discard them when there is no parent selector.

- Never use ordinary variable names such as `active` for runtime locals inside the render scope; they can shadow user declarations. Internal runtime locals must use the reserved `__` prefix.
