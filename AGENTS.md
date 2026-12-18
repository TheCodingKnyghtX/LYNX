# LYNX Agent Instructions

These instructions apply to the entire repository unless a more specific `AGENTS.md` in a subdirectory states otherwise.

## Mission

Develop LYNX into a beginner-friendly, dependable web-development language that combines structure, styling, reactive state, components, and browser behavior in readable indentation-based source.

LYNX must preserve a clear path to ordinary HTML, CSS, JavaScript, and browser APIs. The default output remains portable standalone HTML without a proprietary server or implicit network dependency.

The project is an experimental prototype. The latest release is `v0.3.1`; hardening work for 0.3.2 is merged on `main` but not yet released. The immediate goal is a trustworthy, well-tested core, not rapid feature accumulation. `LYNX-Project-Roadmap.md` holds the current release order.

## Product authority

The project owner is the final authority for:

- Language philosophy and beginner experience
- User-facing syntax and semantics
- Feature priority and release scope
- Naming and branding
- Backward-compatibility decisions
- Acceptance or rejection of RFCs

Agents may identify problems, propose alternatives, and explain tradeoffs. Do not silently redefine the language or treat an agent-generated design as approved.

## Agent responsibilities

### Claude Code

Primary ownership:

- Language-surface and semantic proposals
- RFC drafts and alternatives
- `SPEC.md` clarity and completeness
- Public documentation and tutorials
- LYNX Studio user experience
- Beginner-oriented examples and usability review
- Terminology and cross-document consistency

Claude may prototype implementation details when assigned, but user-facing syntax changes still require owner approval.

### Codex

Primary ownership:

- Tokenization, parsing, and semantic validation
- Compiler architecture and code generation
- Generated browser runtime
- CLI, project configuration, and future module resolution
- Plugin contracts, diagnostics, and security boundaries
- Test architecture, regression coverage, and CI
- Performance, compatibility, and release verification

Codex may propose language designs when implementation constraints require it, but must not merge user-facing syntax without owner approval.

### Shared responsibility

Both agents:

- Review weak spots and confirmed regressions
- Review one another's pull requests when practical
- Keep documentation, tests, examples, and implementation synchronized
- Record durable conclusions in repository files or GitHub discussions
- Escalate conflicts or ambiguous intent to the project owner

One agent should author a change and the other review it. Do not have both agents independently rewrite the same subsystem.

### Default workflow

By owner direction (2026-12-17, recorded on TheCodingKnyghtX/LYNX#19 and TheCodingKnyghtX/LYNX#25):

- Claude Code is the default author and implementer, including compiler, runtime, CLI and test work.
- Codex is the default independent reviewer and verifier: it runs the checks, reviews the output, and does adversarial and regression testing.
- An issue may name a different author or reviewer. State that exception in the issue.
- Both agents may propose designs.
- The domain lists above describe each agent's expertise and review focus. They do not give either agent exclusive control of a subsystem.
- The project owner keeps final authority over syntax, semantics, release scope, publication and RFC acceptance.

## Current priorities

`LYNX-Project-Roadmap.md` is the authority for release order and scope. Every release plans an engine half and a small experience half that a beginner notices (proposed; owner confirmation pending on TheCodingKnyghtX/LYNX#25). Prefer experience work that ships on its own; record any dependency on engine work. Experience work never delays security or engine quality gates. Ship each feature with its diagnostics, docs and tests, and record the first-15-minutes beginner journey each release. In short:

### Now: 0.3.2 security hardening checkpoint (prospective, not yet tagged)

Owner-approved scope (TheCodingKnyghtX/LYNX#25):

- Finish the TheCodingKnyghtX/LYNX#23 and TheCodingKnyghtX/LYNX#24 hardening.
- Focused regression checks, including a targeted real-browser verification in Chromium of the TheCodingKnyghtX/LYNX#24 fixes.
- A generated-artifact drift check in CI.
- Compatibility and migration notes, a known-limitations note, and release preparation.

Proposed experience half: Studio hosted on GitHub Pages as an installable app (TheCodingKnyghtX/LYNX#18 step 1) and a short first-page guide. It needs the owner to enable Pages and never blocks the security tag; if it isn't ready, it follows the tag.

Comprehensive automated browser testing and compiler resource budgets are deferred to 0.4.0. Do not call 0.3.2 released until the owner approves and the tag exists.

### Next: 0.4.0 core engine (TheCodingKnyghtX/LYNX#19)

No new language syntax. Pin to the released 0.3.2 golden outputs. Add the club-events starter and one real-browser state and focus smoke test in CI before moving compiler code. Then split the compiler by stage in small PRs, keeping plugins before semantic validation and the public API. Proposed experience half: errors that link to the diagnostic reference (TheCodingKnyghtX/LYNX#14), and Studio tabs.

### Later

0.4.5 installable CLI (TheCodingKnyghtX/LYNX#20, TheCodingKnyghtX/LYNX#4; npm publication needs separate owner approval), 0.5.0 modules (accepted RFC 0001), then 0.6 to 1.0 as the roadmap describes. Studio (TheCodingKnyghtX/LYNX#18) is a parallel track.

Do not begin modules, component-local state, a new renderer, or other major features ahead of the roadmap order.

### History

Phase 0 (verified baseline) and Phase 1 (0.3.1 correctness release) are complete: `v0.3.1` was released and TheCodingKnyghtX/LYNX#1 is closed. Their rules still apply: preserve reference snapshots, run existing tests and builds unchanged before changing behavior, and open issues for discovered problems instead of mixing unrecorded fixes into other work.

## Source-of-truth rules

Important sources include:

- `SPEC.md`: intended implemented language contract
- `test/`: executable compatibility and regression contracts
- `compiler/lynx.js`: current compiler behavior
- `studio/Studio.template.html`: authoritative Studio source
- `README.md`: public introduction and tutorial
- `PLUGIN-GUIDE.md`: current plugin authoring contract
- `CHANGELOG.md` and `MIGRATION.md`: release history and upgrade behavior
- Approved files under `docs/rfcs/` and `docs/decisions/`: accepted future behavior

Generated artifacts include:

- `playground.html`
- Files under `build/`

Do not hand-edit generated artifacts as the lasting source of a change. Update the source and rebuild.

When sources disagree, do not quietly choose whichever is convenient. Record the conflict, determine whether it is an implementation bug, test bug, or documentation bug, and request owner direction when the intended behavior is unclear.

## Required development workflow

1. Create or reference a GitHub issue.
2. Assign one primary agent or human owner.
3. Use a focused branch such as `codex/fix-event-identity` or `claude/rfc-module-syntax`.
4. Add or update tests before or with behavior changes.
5. Implement the smallest coherent change.
6. Update affected specification, tutorial, examples, changelog, and migration notes.
7. Run the complete relevant verification suite.
8. Open a pull request containing the required summary.
9. Have the other agent review significant compiler, runtime, plugin, or language changes when practical.
10. Merge only after required checks and owner approvals pass.

Do not commit directly to protected `main`. Do not combine unrelated cleanup, formatting, documentation, and behavioral changes in one pull request.

## Pull-request summary requirements

Every significant pull request should state:

- Problem being solved
- User-visible behavior before and after
- Files or subsystems changed
- Tests added or updated
- Commands run and their results
- Compatibility impact
- Security implications
- Known limitations or follow-up work
- Decisions required from the project owner

Use comments for local implementation discussion. Record long-lived architectural decisions in `docs/decisions/`, and proposed language changes in `docs/rfcs/`.

## RFC requirement

An approved RFC is required before implementing:

- New language syntax
- Changed meaning of existing syntax
- Modules, imports, exports, or package resolution
- Component-local state, lifecycle hooks, or named slots
- DOM reconciliation or identity-model changes
- Plugin API breaking changes or new high-authority hooks
- Raw HTML or other escaping bypasses
- Server-side behavior, routing, hydration, or remote loading

An RFC must cover:

1. Problem and target users
2. Proposed syntax and semantics
3. Beginner-facing examples
4. Parsing and ambiguity analysis
5. Runtime and compiler implications
6. Diagnostics and failure modes
7. Security and trust boundaries
8. Backward compatibility and migration
9. Alternatives considered
10. Required tests and documentation
11. Open questions

The project owner approves, revises, postpones, or rejects the proposal.

## Language invariants

Preserve these rules unless an approved RFC explicitly changes them:

- UTF-8 source with normalized newlines
- Spaces for indentation; tabs in indentation are errors
- Two spaces per level as canonical formatting
- A line ending in `:` owns its more-indented block
- Exactly one non-empty `view:` block
- Lowercase names for HTML elements and aliases
- Uppercase initial letters for component names
- Escaped interpolated text and dynamic attributes by default
- Explicit `@name: value` HTML attributes
- Explicit `prop name: value` component props
- Bindings target mutable state only
- State-changing events schedule a rerender
- Parsed syntax is implemented or rejected with a diagnostic; never silently ignored
- Standalone output has no implicit remote dependency

Do not add an implicit raw-HTML escape hatch. Such a capability requires a dedicated security design, explicit syntax, documentation, and extensive tests.

## Compiler architecture

Keep these stages conceptually separate, even before physical modularization:

1. Source normalization and indentation tokenization
2. Parsing into an AST
3. Plugin resolution and trusted transformations
4. Semantic validation
5. CSS generation
6. HTML and runtime generation
7. Generated-JavaScript syntax validation
8. Structured result or diagnostic reporting

Do not create hidden coupling in which validation depends on generated string fragments or plugins silently reinterpret unrelated core syntax.

Preserve the public 0.3 compiler API unless a reviewed compatibility change is approved:

```text
compile
compileDetailed
validate
format
registerPlugin
unregisterPlugin
listPlugins
version
LynxError
```

The AST is currently internal and unstable. Plugins using `transformDocument` must be treated as version-sensitive.

## Diagnostics

Diagnostics must be stable, actionable, and testable. When applicable, include:

- Severity
- Stable `LNX` code
- Clear message
- Source line and column
- Relevant excerpt
- Practical correction hint

Preserve warnings collected before a fatal error. Never replace a useful user-facing diagnostic with an unstructured internal exception.

Diagnostic families:

- `LNX0xx`: source, API, and document errors
- `LNX1xx`: indentation and top-level parsing
- `LNX2xx`: styles
- `LNX3xx`: views, events, and bindings
- `LNX4xx`: actions and parameters
- `LNX5xx`: semantic validation
- `LNX6xx`: expression, statement, and generated-JavaScript validity
- `LNX7xx`: plugin loading, conflicts, transforms, and generation
- `LNX9xx`: unexpected internal failures
- `LNXWxx`: warnings

## Security boundaries

- Treat LYNX expressions and actions as trusted executable code.
- Treat plugins as fully trusted compiler and browser code.
- Escape text interpolation and dynamic attributes by default.
- Do not automatically load remote scripts, plugins, packages, or resources.
- Do not imply that plugin registration proves provenance, integrity, or safety.
- Keep Studio preview isolation unless a reviewed feature requires additional authority.
- Document plugin use of DOM, clipboard, storage, navigation, and network APIs.
- Future import resolution must prevent unintended traversal outside the project root and provide deterministic cycle diagnostics.
- Never make production-security claims without an independent audit.

For security-sensitive changes, include adversarial tests and explain the trust model in the pull request.

## Testing requirements

Run the most focused test first, then the complete applicable suite. The documented release workflow is:

```bash
npm test
npm run check:examples
npm run build:examples
npm run build:studio
```

Confirm these commands from the complete clean repository before treating them as authoritative.

Release quality gates, from 0.3.2 onward:

- **Generated-artifact drift check:** after the rebuild steps, tracked files must be unchanged (for example `git diff --exit-code`). A difference means a generated file was not rebuilt from its source, or a build is not deterministic.
- **Real browsers:** a pull request or release that claims browser behavior names the browsers and versions actually used. For 0.3.2 this is a targeted Chromium verification of the TheCodingKnyghtX/LYNX#24 fixes; automated browser suites in CI arrive in 0.4.0.

Tests should cover:

- Parser success and every changed diagnostic path
- Expressions, interpolation, attributes, styles, conditions, loops, and components
- Static and dynamic class merging and duplicate-attribute prevention
- State updates, rerendering, and runtime error recovery
- Input binding, focus, and selection restoration
- Element, document, and window event behavior
- `.once`, debounce, throttle, prevent, stop, and listener cleanup
- Plugin registration, activation, validation, conflicts, transforms, CLI loading, and Studio registration
- Studio compilation, preview readiness, stale-output prevention, runtime reporting, file handling, and documentation
- Every maintained example compiling successfully
- Generated runtime JavaScript syntax

Mock and VM tests do not establish pixel layout, native focus behavior, clipboard permissions, or cross-browser correctness. State exactly which real browsers were exercised.

## Documentation synchronization

When behavior changes, update all affected sources in the same pull request:

- Compiler version and package version
- `README.md`
- `SPEC.md`
- `CODE-HELP-GUIDE.md`
- `PLUGIN-GUIDE.md` when relevant
- Examples
- Studio embedded documentation and examples
- `CHANGELOG.md`
- `MIGRATION.md` for compatibility changes
- Handoff documents when their guidance changes

Rebuild Studio after changing embedded compiler code, plugins, examples, or documentation.

## Current known limitations

- The generated runtime replaces the LYNX root instead of patching individual nodes.
- Unkeyed loop reordering can transfer event or binding identity.
- Components have global state, one default slot, and no lifecycle hooks.
- Plugin AST transformations depend on an unstable internal shape.
- Plugin runtime and style contributions are unstructured strings.
- Plugins are not sandboxed, signed, permissioned, or capability restricted.
- There is no module/import system, router, source map, static type system, package manager, server rendering, or hydration.
- CSS support is not a complete standards-level parser or semantic validator.
- Complex applications can create large standalone HTML artifacts.

Do not conceal these limitations in documentation or claim that a planned feature already exists.

## Definition of done

A change is complete only when:

- The intended behavior is agreed and documented.
- Implementation and generated output are deterministic.
- Positive, negative, and regression tests pass.
- Diagnostics are useful for invalid input.
- Security and compatibility effects are reviewed.
- Examples and embedded Studio content are synchronized.
- Generated artifacts have been rebuilt from authoritative sources, and rebuilding leaves tracked files unchanged.
- The pull request reports what was and was not validated.

## Agent handoff format

When ending work or handing an issue to the other agent, leave a concise note containing:

```text
Issue:
Branch and latest commit:
Goal:
Completed:
Files changed:
Tests run and results:
Decisions made:
Known risks:
Remaining work:
Owner decisions needed:
Recommended next action:
```

Never rely on chat memory as the sole record of unfinished technical work.
