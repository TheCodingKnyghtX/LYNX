# LYNX Development Roadmap and Agent Responsibilities

**Planning baseline:** latest release `v0.3.1`; merged working baseline `main` at `17c96e5a602723399b777c7f99639307c14944af` (merge of PR #23)  
**Next checkpoint:** 0.3.2 (prospective, not yet tagged)  
**Planning date:** December 18, 2026 (replaces the December 7, 2026 plan; see [History](#history))  
**Planning decisions:** approved by the project owner on TheCodingKnyghtX/LYNX#25 (2026-12-18)  
**Assumption:** Part-time development by the project owner, assisted by Claude Code and Codex

## Executive direction

LYNX should be developed as two complementary products:

1. **The LYNX language and toolchain:** parser, compiler, runtime, CLI, module resolver, formatter, diagnostics, plugins, and tests.
2. **LYNX Studio:** a beginner-friendly, offline-capable environment for learning, experimentation, and small projects.

The CLI should become the primary interface for serious projects. LYNX Studio should remain the easiest entry point, but it should not become a required proprietary environment. Long term, a Language Server Protocol implementation should allow LYNX to work in VS Code, Zed, JetBrains editors, Vim, and other editors.

Standalone HTML should remain a supported output target. The development implementation can be modular even when the final application is bundled into one portable HTML file.

**Release rule:** one good feature at a time. Each release finishes one coherent goal before the next one starts building on it.

### Long-term goals

The owner's stated goal is an easy web language that people can use in their own editor, with:

- IDE and VS Code support
- plugins
- API calls

These goals have no committed release dates and no approved syntax. Any expansion of plugin capabilities or web API and network access needs explicit documentation and a security and trust review first. Generated standalone HTML stays a supported target, with no implicit external services or remote imports.

## Where we are

Status on 2026-12-18. Existing issues and PRs remain the implementation trackers.

| Status | Work | Tracker |
| --- | --- | --- |
| **Released** | `v0.3.1` correctness release | TheCodingKnyghtX/LYNX#1 (closed), TheCodingKnyghtX/LYNX#15 |
| **Merged, unreleased** | Docs code samples checked in CI | TheCodingKnyghtX/LYNX#13, TheCodingKnyghtX/LYNX#17 |
| | RFC 0001 (modules and imports) accepted, targets 0.5.0 | TheCodingKnyghtX/LYNX#9 |
| | Golden outputs and plugin-order tests | TheCodingKnyghtX/LYNX#21 |
| | Security hardening, fuzz test, RFC 0002 (literal braces), the paragraph fix | TheCodingKnyghtX/LYNX#23, TheCodingKnyghtX/LYNX#22 (closed) |
| **In progress** | `bind` and dynamic `style` security follow-up (`LNX529`) | TheCodingKnyghtX/LYNX#24, PR TheCodingKnyghtX/LYNX#26 (open) |
| | RFC 0001 correction: module warning becomes `LNXW04` | PR TheCodingKnyghtX/LYNX#27 (open) |
| | This roadmap and `AGENTS.md` update | TheCodingKnyghtX/LYNX#25 |
| **Approved, not started** | 0.4.0 core engine | TheCodingKnyghtX/LYNX#19 |
| | CLI workflow (0.4.0, 0.4.5 and 0.5.0 slices) | TheCodingKnyghtX/LYNX#20 |
| | Studio hosting, install, tabs and folders (parallel track) | TheCodingKnyghtX/LYNX#18 |
| | Diagnostic reference | TheCodingKnyghtX/LYNX#14 |
| **Deferred** | Public npm publication (needs separate owner approval) | TheCodingKnyghtX/LYNX#4 |
| | Comprehensive automated browser tests and compiler resource budgets (moved to 0.4.0) | TheCodingKnyghtX/LYNX#19 |

"Merged, unreleased" work is on `main` but not in any tagged release. The package still reports 0.3.1. Do not describe it as released until the 0.3.2 tag exists.

## Ownership

| Owner | Primary responsibility | Approval boundary |
| --- | --- | --- |
| Project owner (Knyght) | Product direction, beginner experience, priorities, naming, syntax and semantics, release scope, publication, and RFC acceptance | Final authority. Approves user-facing language changes, releases, and npm publication |
| Claude Code | Default author and implementer. Domain focus: language surface, RFCs, specification, documentation, Studio, tutorials, and examples | Proposes syntax through RFCs; does not merge syntax changes without owner approval |
| Codex | Default independent reviewer and verifier: runs the checks, adversarial and regression testing, release verification. Domain focus: parser, validation, compiler, runtime, CLI, module resolution, plugins, security, CI | Blocks releases that fail the defined quality gates; may propose designs |
| Both agents | Weak-spot reviews, regression analysis, architectural alternatives, and design proposals | One authors a change; the other reviews it |

**Default workflow (owner direction, 2026-12-17, recorded on TheCodingKnyghtX/LYNX#19 and TheCodingKnyghtX/LYNX#25):** Claude Code authors and implements; Codex independently reviews, verifies, and does adversarial and regression testing. An issue may name a different author or reviewer; that exception is stated in the issue. The domain focus above describes expertise, not exclusive control.

The project owner remains the language designer. Agents provide options and implementation evidence, not silent redefinitions of LYNX.

## Collaboration rules

1. Protect `main`; changes enter through pull requests.
2. Use one issue and one branch per coherent change.
3. Each issue has one primary author and one reviewer. By default Claude Code authors and Codex reviews; exceptions are named in the issue. Avoid simultaneous edits to the same subsystem.
4. Require a regression test for every confirmed compiler or runtime defect.
5. Require an RFC for new syntax, changed semantics, modules, component behavior, or plugin API changes.
6. Require owner approval before implementing an accepted language RFC.
7. Keep generated artifacts separate from authoritative sources. Rebuild `playground.html` and `build/` rather than hand-editing them.
8. Record durable decisions in the repository, not only in chat transcripts.
9. Do not call a feature complete merely because generated code looks correct. Test compiler output and browser behavior, and state which real browsers were used.
10. Keep pull requests small enough to review. Split large architectural changes into preparatory and behavioral changes.
11. Compatibility claims name their reference point: a prior tagged release, the pinned 0.3.2 checkpoint once it exists, or an explicitly approved exception.

## Repository communication

| Artifact | Purpose |
| --- | --- |
| GitHub issue | Bug, task, investigation, or bounded feature |
| `docs/rfcs/` | Proposed language or architecture change |
| Pull request | Reviewed implementation linked to an issue or RFC |
| PR review | Agent-to-agent technical criticism and requested corrections |
| `docs/decisions/` | Final architectural decisions and rejected alternatives |
| `LYNX-Project-Roadmap.md` | Current release order and priorities |
| `AGENTS.md` | Agent responsibilities, commands, safety boundaries, and repository rules |
| `CONTRIBUTING.md` | Human and agent development workflow |
| `CHANGELOG.md` | User-visible release changes |

## Quality gates for every release

These apply from 0.3.2 onward, in addition to the definition of done in `AGENTS.md`.

- `npm test`, `npm run check:examples`, `npm run build:examples` and `npm run build:studio` pass on Node 22, 24 and 26.
- **Generated-artifact drift check:** after the rebuild steps, tracked files are unchanged (for example `git diff --exit-code`). Added in 0.3.2.
- Every confirmed defect has a regression test.
- Real-browser checks name the browsers and versions actually used. Mock and VM tests do not count as browser coverage.
- `CHANGELOG.md`, `MIGRATION.md`, `SPEC.md` and the package version agree with the release.
- A short known-limitations note states the trusted-source and trusted-plugin model and the open risks. Green CI is not a security guarantee.
- The owner approves the release scope and the tag.

## Release ladder

Timelines are loose estimates measured from the previous milestone, not deadlines. They are re-estimated after each release.

### 0.3.2: Security hardening checkpoint

**Status:** prospective, not yet tagged. Most of the work is merged (TheCodingKnyghtX/LYNX#23).  
**Rough size:** days to about two weeks part-time.

**Goals (owner-approved scope):**

- Finish the TheCodingKnyghtX/LYNX#23 and TheCodingKnyghtX/LYNX#24 hardening. TheCodingKnyghtX/LYNX#24 is fixed by PR TheCodingKnyghtX/LYNX#26: `bind` accepts only `value`, `checked` or no property (`LNX529`), and dynamic `style` data cannot add CSS declarations.
- Focused regression checks, including a targeted real-browser verification in Chromium of the TheCodingKnyghtX/LYNX#24 fixes: blocked bindings, ordinary binds that still work, and the dynamic-style policy. This is a documented manual or scripted check, not a new CI browser job.
- Add the generated-artifact drift check to CI.
- Compatibility and migration notes, a known-limitations note, version alignment, and release preparation.

**Not in 0.3.2:** comprehensive automated browser testing and compiler resource budgets. Both move to 0.4.0. Resource-limit risks are listed in the known-limitations note and linked to TheCodingKnyghtX/LYNX#19. A new finding severe enough to block the release reopens this decision with the owner.

**Dependencies:** PR TheCodingKnyghtX/LYNX#26 merged.

**Exit gate:**

- The quality gates above pass, including the drift check.
- The Chromium verification of TheCodingKnyghtX/LYNX#24 is recorded in the release PR.
- The owner approves and the `v0.3.2` tag exists.
- The tagged commit, golden outputs and verification results are recorded here as the pinned 0.3.2 checkpoint. 0.4.0 compares against that checkpoint.

### 0.4.0: Solid core engine

**Tracker:** TheCodingKnyghtX/LYNX#19 (original Phase 2).  
**Rough size:** one to two months part-time.

**Goals:**

- No new language syntax. Programs that compile on the released 0.3.2 produce the same HTML and diagnostics, compared against the pinned 0.3.2 golden outputs. Intended bug fixes are listed explicitly and approved.
- Before any code moves: the club-events starter project (two reusable components) and one real-browser state and focus smoke test running in CI.
- Split the compiler by stage in small PRs, one stage per PR. Keep the current order, with plugins resolved and applied before semantic validation, and keep the public 0.3 API. Parse moves first; the runtime generator moves last.
- Source-line mapping in its own PR, after the split.
- Expanded real-browser test suite in CI.
- Compiler resource budgets, and a size and speed report for the examples and the starter.
- A versioned plugin contract: version number, predictable order and conflicts, plugin name and hook in errors. No new plugin features. Plugin capability metadata from the December 7 plan is deferred.
- CLI contract tests for the existing commands (`build`, `check`, `check --json`, `format`) with fixed exit codes and documented JSON. No new commands (TheCodingKnyghtX/LYNX#20).
- The diagnostic reference (TheCodingKnyghtX/LYNX#14).
- `docs/architecture.md` and `SECURITY.md` (threat model).

**Dependencies:** 0.3.2 tagged and pinned.

**Exit gate:** the "Done when" list on TheCodingKnyghtX/LYNX#19, plus the release quality gates.

### 0.4.5: Installable CLI and build-to-browser workflow

**Trackers:** TheCodingKnyghtX/LYNX#20, TheCodingKnyghtX/LYNX#4. Owner-approved as a named milestone on TheCodingKnyghtX/LYNX#25.  
**Rough size:** a few weeks part-time.

**Goals:**

- A clean packed install (`npm pack`, installed into a clean temporary project) tested in CI on Linux and Windows.
- A `files` allowlist and package metadata, with a test of the packed file list.
- One reliable build-to-browser flow, such as `lynx build app.lynx --open`. Opening the browser is a best-effort step after a successful write; on failure the file stays and its path is printed. Machine-readable output stays separate from color and launch status.
- A short guide for editing the starter in an ordinary editor, building, opening and reading an error.

**Not in 0.4.5:** public npm publication. It stays on hold until the owner approves it separately. Live development (`lynx dev`) and imports are 0.5.0.

**Dependencies:** 0.4.0 CLI contract tests.

**Exit gate:** a new user can install from the packed tarball on Linux and Windows, build the starter, open it in a browser, and understand a diagnostic, all verified from a clean environment.

### 0.5.0: Modules and multi-file projects

**Tracker:** accepted RFC 0001 (`docs/rfcs/0001-modules-and-imports.md`, TheCodingKnyghtX/LYNX#9). Original Phase 3.  
**Rough size:** one to three months part-time.

**Goals:**

- Implement RFC 0001 after the 0.4.0 stage split: deterministic local imports, project-root and path protections, cycle diagnostics, and file-qualified diagnostics.
- Output is still one standalone HTML file. No remote imports.
- `LNXW04` is approved and reserved for module code that depends on entry-file state (PR TheCodingKnyghtX/LYNX#27). `LNXW03` stays the fixed dangerous-URL warning.
- CLI: `lynx dev` with a private local preview, workspace configuration, and runtime-error-to-source tracing, as broken down on TheCodingKnyghtX/LYNX#20.
- Studio step 4 of TheCodingKnyghtX/LYNX#18: workspace imports in Studio.

**Decide explicitly, do not assume:** separated web assets as a second build target, static-asset handling, and `lynx.config.json`. These were in the December 7 Phase 3 list but are not in RFC 0001.

**Dependencies:** 0.4.0 stage split; 0.4.5 CLI install path.

**Exit gate:** a new user can install LYNX, start a project, import local components, run a development preview, get useful cross-file diagnostics, and build deployable standalone HTML from a clean checkout.

### 0.6 to 0.7: Component and rendering maturity

Original Phase 4. Each item below needs its own RFC where `AGENTS.md` requires one.

- Keyed loops and stable DOM identity.
- Minimal DOM reconciliation or another well-tested update strategy.
- Component-local state, named slots and lifecycle or cleanup primitives, each after its semantics are testable.
- Better preservation of focus, selection, media and scroll state.
- Accessibility diagnostics for images, labels, headings, buttons, links and keyboard use.
- Evaluate scoped styles without making ordinary global CSS harder to understand.

**Exit gate:** medium-sized apps update predictably without routinely replacing the whole root, and component instances have stable, documented identity.

### 0.8 beta: Editor tooling and public beta

Original Phase 5.

- An early VS Code preview (file recognition, highlighting, indentation, snippets, then compiler diagnostics and formatting) may come earlier, once the CLI workflow is usable.
- An editor-independent language server: diagnostics, formatting, completion, hover help, symbols and go-to-definition.
- Workspace-plugin execution in editors gated on explicit trust.
- Plugin discovery and local installation without silently running remote code.
- Project templates, a small example gallery, and static-hosting deployment docs.
- A closed beginner usability study. Telemetry policy defined before any collection; default to none.

**Exit gate:** outside testers can install the toolchain, learn the core language, build a multi-file app, understand failures, and use normal editor workflows without developer help.

### 1.0: Stable release

Original Phase 6. At least a few months of beta use after 0.8.

- Frozen core grammar, a published compatibility policy, and deprecation and migration procedures.
- Security review of the compiler, CLI, preview, path resolution and plugin loading.
- Performance budgets and large-project benchmarks.
- Tested operating systems, Node versions and browsers.
- Complete language reference, tutorial path, troubleshooting guide and plugin API reference.
- Reproducible release artifacts, checksums where practical, and clean-install verification.
- Project name, package name, domain and trademark questions resolved before broad promotion.

**Exit gate:** the core syntax is stable, upgrades are predictable, releases are reproducible, major workflows have automated coverage, and beta users have finished real projects without relying on undocumented behavior.

## Studio track (parallel)

**Tracker:** TheCodingKnyghtX/LYNX#18, approved by the owner on 2026-12-17. No language change and no RFC of its own.

| Step | Work | Depends on |
| --- | --- | --- |
| 1 | GitHub Pages deployment and installable, offline Studio | Owner enabling Pages (Settings, Pages, Source: GitHub Actions). Blocked until then |
| 2 | Tabs and a multi-file workspace | Step 1 |
| 3 | Open Folder, with honest per-browser save behavior | Step 2 |
| 4 | Workspace imports in Studio | RFC 0001 implementation (0.5.0) |

Rules for the track:

- Separate small PRs. Coordinate generated-file changes (`playground.html`) with core work so two PRs do not rebuild it at once.
- Keep the downloadable offline Studio and the sandboxed preview.
- Studio work does not delay the security or core release gates.

## Ongoing reliability practice

- Independent audits of a pinned commit at each release checkpoint, comparing findings from both agents.
- A short risk register linked to issues: DOM sinks, CSS policy, compiler resource exhaustion, plugins and Studio, CLI and path handling, and future imports.
- Real-browser tests, growing from targeted checks (0.3.2) to CI suites (0.4.0).
- Multi-seed fuzzing with replayable failures.
- Clean-checkout reproducibility and the generated-artifact drift check.
- Honest limitations in every release. LYNX is an experimental prototype; never claim production security.

## Rough timeline

Loose estimates for part-time work, each measured from the previous milestone. They are quality-oriented, not deadlines, and agent speed is not a reason to shorten them.

| Milestone | Rough size |
| --- | --- |
| 0.3.2 hardening checkpoint | Days to about two weeks |
| 0.4.0 core engine | One to two months |
| 0.4.5 installable CLI | A few weeks |
| 0.5.0 modules | One to three months |
| 0.6 to 0.7 components and rendering | Several months |
| 0.8 beta | Several months, overlapping 0.6 to 0.7 |
| 1.0 | At least a few months of beta use after 0.8 |

Agent help can speed up implementation, documentation and testing. It cannot replace compatibility testing, security review, or feedback from beginners using LYNX without its creators present.

## Weak-spot checklist

Carried over from the December 7 plan, with current status where it changed.

- Documentation and implementation drift (docs samples now checked in CI, TheCodingKnyghtX/LYNX#17)
- Monolithic compiler maintenance pressure (stage split in 0.4.0)
- Full-root rerendering and DOM identity
- Unkeyed loop reordering
- Global-only component state
- Lack of source mapping (source-line map in 0.4.0)
- Plugin authority, API stability, and conflict behavior (versioned contract in 0.4.0)
- Local path traversal and cycle handling in future imports (0.5.0)
- Generated HTML size growth (size report and budgets in 0.4.0)
- CSS parsing edge cases and dynamic-style policy (TheCodingKnyghtX/LYNX#24)
- Embedded JavaScript expression semantics
- Browser-specific focus and event behavior
- Studio preview isolation and error reporting
- CLI packaging and cross-platform path behavior (0.4.5)
- Accessibility defaults and diagnostics
- Absence of external beginner usability testing

## History

### December 7, 2026 plan

The first roadmap used a 0.3.0 planning baseline and six phases: Phase 0 (verified baseline), Phase 1 (0.3.1 correctness), Phase 2 (0.4.0 compiler and runtime foundation), Phase 3 (0.5.0 installable CLI and multi-file projects), Phase 4 (0.6 to 0.7 components and rendering), Phase 5 (0.8 beta editor ecosystem) and Phase 6 (1.0 stabilization). Its first objectives were: no new features during the baseline run, record every build and test command, separate authoritative sources from generated files, open issues for defects, establish CI, review the architecture before splitting files, write the module RFC without implementing it, keep 0.3.1 to correctness, and give each issue one author and one reviewer.

### Phase 0 and Phase 1: complete

- **Phase 0 (verified baseline):** complete. The baseline, specification and CI were established in TheCodingKnyghtX/LYNX#2 and tracked in TheCodingKnyghtX/LYNX#1.
- **Phase 1 (0.3.1 correctness):** complete. Released as `v0.3.1` through TheCodingKnyghtX/LYNX#15, with documentation work in TheCodingKnyghtX/LYNX#6 and correctness fixes in TheCodingKnyghtX/LYNX#10 and TheCodingKnyghtX/LYNX#11. TheCodingKnyghtX/LYNX#1 is closed.

The December 7 estimate for reaching 0.3.1 was one to three weeks; it shipped in about ten days.

### What changed on December 18, 2026

Agreed on TheCodingKnyghtX/LYNX#25 and approved by the owner:

- A 0.3.2 security hardening checkpoint was added before 0.4.0.
- 0.4.0 keeps Phase 2's goal, with no new syntax. Plugin capability metadata was deferred, and CLI contract tests, the diagnostic reference, resource budgets and a size and speed report were added.
- 0.4.5 was added as a named tooling milestone for the installable CLI and build-to-browser workflow. Public npm publication remains a separate owner decision.
- 0.5.0 now centers on accepted RFC 0001. Separated assets and project configuration are open decisions rather than commitments.
- Studio became an approved parallel track (TheCodingKnyghtX/LYNX#18).
- The default workflow became Claude Code authors, Codex reviews and verifies.
- `LNXW04` was reserved for the RFC 0001 module warning; `LNXW03` stays the dangerous-URL warning.

## Definition of a successful project

LYNX succeeds when a beginner can create a genuinely useful website quickly, understand what their code means, receive helpful errors, and gradually learn the browser concepts underneath it—while an experienced developer can build, test, review, and deploy a multi-file LYNX project using ordinary development tools.
