# 0002: Literal braces in text

- **Status:** Accepted
- **Date:** 2026-12-18
- **Decided by:** the project owner, choosing the escape style for RFC 0002

## Context

Quoted text had no way to show a literal `{` or `}`, and expressions couldn't contain braces. RFC 0002 (`docs/rfcs/0002-literal-braces.md`) covers the details.

## Decision

1. `\{` and `\}` are literal braces in quoted text.
2. Braces inside an expression's strings, template literals and object literals are allowed.
3. Text without `\{` or `\}` that compiled in 0.3 keeps its exact meaning.

## Alternatives considered

Doubled braces (`{{`, `}}`) were rejected because they look like other frameworks' interpolation and would change what `{{name}}` means today.

## Consequences

- Ships in 0.3.2 with PR #23.
- Text that used `\{` or `\}` before changes meaning, as described in `MIGRATION.md`.
