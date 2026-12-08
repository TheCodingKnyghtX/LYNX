# LYNX RFCs

An RFC (request for comments) proposes a change to the LYNX language or architecture. The project owner approves, revises, postpones, or rejects each RFC. An approved RFC is required before implementing:

- New language syntax, or a changed meaning for existing syntax
- Modules, imports, exports, or package resolution
- Component-local state, lifecycle hooks, or named slots
- DOM reconciliation or identity-model changes
- Plugin API breaking changes or new high-authority hooks
- Raw HTML or other escaping bypasses
- Server-side behavior, routing, hydration, or remote loading

## Process

1. Copy `0000-template.md` to `NNNN-short-title.md`, using the next free number.
2. Fill in every section. Write "None" rather than deleting a section.
3. Open a pull request containing only the RFC, with status **Draft**.
4. The project owner records the decision in the RFC's status line. An accepted RFC that sets a lasting architectural direction also gets a record in `docs/decisions/`.

Implementation happens in separate pull requests that link to the accepted RFC.
