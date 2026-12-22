# 0001: Modules and imports

- **Status:** Accepted
- **Date:** 2026-12-17
- **Decided by:** the project owner, on RFC 0001

## Context

A LYNX program is a single file, so components can't be shared between pages or split up as an app grows. RFC 0001 (`docs/rfcs/0001-modules-and-imports.md`) proposes local imports between `.lynx` files for 0.5.0, in roadmap Phase 3. The design must keep the output a standalone HTML file, need no network access, and remain fully compatible with valid 0.3 programs.

## Decision

1. Imports use `import Card, Badge from "./components/cards.lynx"`.
2. Every top-level component and action in a module file can be imported. There is no `export` keyword yet.
3. Only the entry file declares `state` and `computed`.
4. When module code reads entry-file state, the compiler gives the `LNXW04` warning. Modules don't declare the state they expect.
5. Module-resolution errors use a new `LNX8xx` family.
6. Each file declares the plugins it uses with its own `use` lines.
7. Studio first shows a diagnostic saying imports need the CLI (Phase A).
8. Without `lynx.config.json`, the project root is the entry file's directory.
9. Importing a styles-only file is accepted as a small follow-up, specified in a short addendum before it is built.

## Alternatives considered

RFC 0001 section 8 covers them. In short: whole-file `include` and overloading `use` were rejected because they hide where names come from or blur the plugin trust boundary. Python-style `from ... import` was the strong second choice for syntax. An `export` keyword and state in modules were deferred because they can be added later without breaking files.

## Consequences

- Implementation waits for the Phase 2 compiler stage split and the owner's approval of the final RFC.
- Codex owns the parser, resolver, CLI resolver, and the security review that `AGENTS.md` requires. Claude Code owns the spec, documentation, examples, and Studio Phase A. Each reviews the other's work.
- `SPEC.md`, `AGENTS.md` (the `LNX8xx` family), and the guides listed in RFC section 9 must be updated along with the implementation.

## Amendments

- 2026-12-18: the owner approved `LNXW04` for the module warning in item 4 (TheCodingKnyghtX/LYNX#25). Earlier drafts used `LNXW03`, which TheCodingKnyghtX/LYNX#23 assigned to the fixed dangerous-URL warning.
