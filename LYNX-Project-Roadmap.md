# LYNX Development Roadmap and Agent Responsibilities

**Planning baseline:** latest release `v0.3.2`, tagged at `687c95d` (the merge of PR #45 on `main`, covering PRs #9 to #45)  
**Next checkpoint:** 0.4.0, compared against the `v0.3.2` tag  
**Planning date:** December 18, 2026 (replaces the December 7, 2026 plan; see [History](#history))  
**Planning decisions:** approved by the project owner on TheCodingKnyghtX/LYNX#25 (2026-12-18). The two-half release design and the milestone moves that come with it were proposed by Claude Code at the owner's request on 2026-12-18 and confirmed by the owner on 2026-12-22 ([decision record on TheCodingKnyghtX/LYNX#25](https://github.com/TheCodingKnyghtX/LYNX/issues/25#issuecomment-7955663387)).  
**Assumption:** Part-time development by the project owner, assisted by Claude Code and Codex

## Executive direction

LYNX should be developed as two complementary products:

1. **The LYNX language and toolchain:** parser, compiler, runtime, CLI, module resolver, formatter, diagnostics, plugins, and tests.
2. **LYNX Studio:** a beginner-friendly, offline-capable environment for learning, experimentation, and small projects.

The CLI should become the primary interface for serious projects. LYNX Studio should remain the easiest entry point, but it should not become a required proprietary environment. Long term, a Language Server Protocol implementation should allow LYNX to work in VS Code, Zed, JetBrains editors, Vim, and other editors.

Standalone HTML should remain a supported output target. The development implementation can be modular even when the final application is bundled into one portable HTML file.

**Release rule:** one good feature at a time. Each release finishes one coherent goal before the next one starts building on it.

### Every release has two halves

LYNX has to be easy to use and well engineered. To keep both moving, every release from 0.3.2 on has:

- **An engine half:** correctness, security, architecture, CI, limits and tooling internals. This is most of the work, and its quality gates don't relax.
- **An experience half:** one improvement a beginner notices. It is deliberately small. Prefer improvements that can ship on their own. When one depends on the release's engine work (for example, `lynx new` needs the installable CLI), record the dependency and ship it once that foundation is ready.

Three rules connect them:

- **Experience work never delays security or engine quality gates.** If optional experience work isn't ready, the release ships without it, and the release notes record the reason and the new target. A milestone whose exit gate is an end-to-end workflow (0.4.5, 0.5.0) keeps that gate unless the owner revises the scope.

- **Each feature ships complete.** Its diagnostics, documentation, tests and security notes land in the same PR, not in a later "docs release".
- **The first 15 minutes are tracked.** We keep one written beginner journey: open or install LYNX, make a first page, add something interactive, hit an error and fix it, then share the page. Each release records the path, whether it can be completed, the approximate time, and the points of friction or error recovery. A step that gets harder becomes a tracked issue. Real people who haven't used LYNX try it at 0.4.5, 0.6 and 0.8, and we record where they get stuck.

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
| | `bind` and dynamic `style` security follow-up (`LNX529`) | TheCodingKnyghtX/LYNX#24 (closed), PR TheCodingKnyghtX/LYNX#26 |
| | RFC 0001 correction: module warning becomes `LNXW04` | PR TheCodingKnyghtX/LYNX#27 |
| | This roadmap and `AGENTS.md` update | PR TheCodingKnyghtX/LYNX#28 |
| **In progress** | Owner-approval relay policy in `AGENTS.md` | PR TheCodingKnyghtX/LYNX#30, TheCodingKnyghtX/LYNX#25 |
| | Club-events starter, real-browser smoke test, focus after rerender | PR TheCodingKnyghtX/LYNX#29, TheCodingKnyghtX/LYNX#19 |
| **Approved, partly prepared** | 0.4.0 core engine: early tests delivered in TheCodingKnyghtX/LYNX#21 and TheCodingKnyghtX/LYNX#23; compiler extraction not started | TheCodingKnyghtX/LYNX#19 |
| | CLI workflow (0.4.0, 0.4.5 and 0.5.0 slices) | TheCodingKnyghtX/LYNX#20 |
| | Studio hosting, install, tabs and folders (parallel track) | TheCodingKnyghtX/LYNX#18 |
| | Diagnostic reference | TheCodingKnyghtX/LYNX#14 |
| **Deferred** | Public npm publication (needs separate owner approval) | TheCodingKnyghtX/LYNX#4 |
| | Comprehensive automated browser tests and compiler resource budgets (moved to 0.4.0) | TheCodingKnyghtX/LYNX#19 |

"Merged, unreleased" work is on `main` but not in any tagged release. `v0.3.2` was tagged on 2026-12-22 at `687c95d`; work merged after that commit is unreleased.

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
- **Generated-artifact drift check:** after the rebuild steps, tracked files are unchanged (for example `git diff --exit-code`). Required from 0.3.2; not yet in CI, which this roadmap does not change.
- Every confirmed defect has a regression test.
- Real-browser checks name the browsers and versions actually used. Mock and VM tests do not count as browser coverage.
- `CHANGELOG.md`, `MIGRATION.md`, `SPEC.md` and the package version agree with the release.
- A short known-limitations note states the trusted-source and trusted-plugin model and the open risks. Green CI is not a security guarantee.
- The release's experience half is done, or the release notes record why it moved and its new target.
- The first-15-minutes journey is recorded for the release. Any step that got harder has a tracked issue.
- The owner may approve an urgent security release that skips these two experience checks, with the follow-up recorded.
- The owner approves the release scope and the tag.

## Release ladder

Timelines are loose estimates measured from the previous milestone, not deadlines. They are re-estimated after each release.

| Version | Engine half | Experience half |
| --- | --- | --- |
| 0.3.2 | Finish the security hardening | Try LYNX from a link: hosted, installable Studio |
| 0.4.0 | Compiler split by stage, browser CI | Errors that teach, and Studio tabs |
| 0.4.5 | Installable CLI, packaging tests, plugin contract version | Install and go: `lynx new` and `lynx build --open` |
| 0.5.0 | Modules (RFC 0001), source-line mapping | Real projects: folders, imports and live preview |
| 0.6.0 | Keyed loops and DOM identity | VS Code preview and accessibility warnings |
| 0.7.0 | Component-local state, slots, lifecycle, plugin capabilities | API calls with loading and error states |
| 0.8 beta | Language server, plugin API v1 candidate | Templates, deploy guide, public beta |
| 0.9 RC | Grammar freeze, deprecation policy, outside security review | Complete docs and migration guide |
| 1.0 | Stable compatibility, security and release policy | The first-15-minutes journey works without help |

### 0.3.2: Security hardening checkpoint

**Status:** released as [`v0.3.2`](https://github.com/TheCodingKnyghtX/LYNX/releases/tag/v0.3.2) on 2026-12-22, tagged at `687c95de1720ce6d15812b361768bac65484d7da` (the merge of PR TheCodingKnyghtX/LYNX#45 on `main`).

**Actual scope: wider than planned.** The approved plan was a scoped release from the checkpoint `d40cf3e` on `release/0.3.2` (TheCodingKnyghtX/LYNX#44). The tag was made on `main` instead, so 0.3.2 covers every PR from TheCodingKnyghtX/LYNX#9 to TheCodingKnyghtX/LYNX#45. Besides the hardening below, that includes early 0.4.0 work:

- the club-events starter, a real-browser smoke test and focus after rerenders (TheCodingKnyghtX/LYNX#29)
- the error and warning code reference, with help links in the CLI and Studio's How to fix buttons (TheCodingKnyghtX/LYNX#33, TheCodingKnyghtX/LYNX#35)
- Studio on GitHub Pages, its phone layout, autocomplete, smart Enter and tap-to-fix (TheCodingKnyghtX/LYNX#32, TheCodingKnyghtX/LYNX#34, TheCodingKnyghtX/LYNX#41)
- automatic rerendering after timer and `fetch` callbacks, and `LNX530` for blocks inside inline elements (TheCodingKnyghtX/LYNX#40)
- compiler split stages 1 and 2: source modules, tokenizer and parser (TheCodingKnyghtX/LYNX#42, TheCodingKnyghtX/LYNX#43)

The release notes list all of it. `CHANGELOG.md` and `MIGRATION.md` at the tag are the original release record, which covers `computed` names under the reserved timer names. Neither tagged file says that the page now redraws after every timer callback, even one that changes no state; the current `MIGRATION.md` on `main` explains it and how to opt out. The published notes miss both details, and an addition is waiting for the owner to paste. On 2026-12-24 the owner accepted the published scope and kept the tag as it is ([decision record](https://github.com/TheCodingKnyghtX/LYNX/issues/44#issuecomment-8036419114)). `d40cf3e` was never released.

The plan as approved on TheCodingKnyghtX/LYNX#25 is kept below for the record.

**Engine half (owner-approved scope, TheCodingKnyghtX/LYNX#25):**

- Finish the TheCodingKnyghtX/LYNX#23 and TheCodingKnyghtX/LYNX#24 hardening. PR TheCodingKnyghtX/LYNX#26 (merged 2026-12-22) implements the TheCodingKnyghtX/LYNX#24 fix. `bind` accepts only `value`, `checked` or no property (`LNX529`). In dynamic `style` objects, entries with an invalid property name or a value containing `;`, `{` or `}` are dropped, and the same values become empty when interpolated into quoted `@style` text. By design, a whole-string `@style: {s}` is used as written and values may still use `url(...)`; the release notes must say so.
- Focused regression checks, including a targeted real-browser verification in Chromium of the TheCodingKnyghtX/LYNX#24 fixes: blocked bindings, ordinary binds that still work, and the dynamic-style policy. This is a documented manual or scripted check, not a new CI browser job.
- Add the generated-artifact drift check to CI. It is a planned gate; this docs PR doesn't install it.
- Compatibility and migration notes, a known-limitations note, version alignment, and release preparation.

**Experience half:** Studio on GitHub Pages as an installable, offline app (TheCodingKnyghtX/LYNX#18 step 1), a "Try LYNX" link in the README, and a short "your first page in 5 minutes" guide. This needs the owner to enable Pages. It does **not** block the `v0.3.2` tag: if Pages isn't ready, it ships right after the tag and the release notes say so.

**Not in 0.3.2:** comprehensive automated browser testing and compiler resource budgets. Both move to 0.4.0. Resource-limit risks are listed in the known-limitations note and linked to TheCodingKnyghtX/LYNX#19. A new finding severe enough to block the release reopens this decision with the owner.

**Dependencies:** PR TheCodingKnyghtX/LYNX#26 merged.

**Exit gate:**

- The quality gates above pass, including the drift check.
- The Chromium verification of TheCodingKnyghtX/LYNX#24 is recorded in the release PR.
- The owner approves and the `v0.3.2` tag exists.
- The tagged commit, golden outputs and verification results are recorded here as the pinned 0.3.2 checkpoint. 0.4.0 compares against that checkpoint.

**Outcome:** tagged at `687c95d`, which is the pinned 0.3.2 checkpoint, and `test/golden/` at that commit holds its golden outputs. The Chromium verification of TheCodingKnyghtX/LYNX#24 is in PR TheCodingKnyghtX/LYNX#26. The generated-artifact drift check was not added to CI and moves to 0.4.0.

### 0.4.0: Solid core engine

**Tracker:** TheCodingKnyghtX/LYNX#19 (original Phase 2).  
**Rough size:** one to two months part-time.

**Engine half:**

- No new language syntax. Programs that compile on the released 0.3.2 (`687c95d`) produce the same HTML and diagnostics, compared against its golden outputs. Intended bug fixes are listed explicitly and approved.
- Before any code moves: the club-events starter project (two reusable components) and one real-browser state and focus smoke test running in CI.
- Split the compiler by stage in small PRs, one stage per PR. Keep the current order, with plugins resolved and applied before semantic validation, and keep the public 0.3 API. Parse moves first; the runtime generator moves last.
- Expanded real-browser test suite in CI.
- The generated-artifact drift check in CI (planned for 0.3.2, not added).
- Basic compiler resource budgets, and a size and speed report for the examples and the starter.
- CLI contract tests for the existing commands (`build`, `check`, `check --json`, `format`) with fixed exit codes and documented JSON. No new commands (TheCodingKnyghtX/LYNX#20).
- `docs/architecture.md` and `SECURITY.md` (threat model).

**Experience half:**

- **Errors that teach:** the diagnostic reference (TheCodingKnyghtX/LYNX#14), with every error code linking to its page: what went wrong, a broken example, and the fix. The CLI and Studio show the link. The reference and its links in the CLI and Studio shipped early, in 0.3.2.
- Studio tabs and a multi-file workspace (TheCodingKnyghtX/LYNX#18 step 2).

**Moved out of 0.4.0 to keep it focused:** source-line mapping goes to 0.5.0. The versioned plugin contract goes to 0.4.5.

**Dependencies:** none left. 0.3.2 is tagged and pinned at `687c95d`. Some 0.4.0 work already shipped in it (see 0.3.2 above); compiler split stages 3 and later start from there.

**Exit gate:** the "Done when" list on TheCodingKnyghtX/LYNX#19, adjusted for the items moved above, plus the release quality gates.

### 0.4.5: Installable CLI and build-to-browser workflow

**Trackers:** TheCodingKnyghtX/LYNX#20, TheCodingKnyghtX/LYNX#4. Owner-approved as a named milestone on TheCodingKnyghtX/LYNX#25.  
**Rough size:** a few weeks part-time.

**Engine half:**

- A clean packed install (`npm pack`, installed into a clean temporary project) tested in CI on Linux and Windows.
- A `files` allowlist and package metadata, with a test of the packed file list. The allowlist includes the starter that `lynx new` copies (TheCodingKnyghtX/LYNX#4).
- A versioned plugin contract: a version number, predictable order and conflicts, and the plugin name and hook in errors. No new plugin features.

**Experience half:**

- **Install and go:** `lynx new` creates the club-events starter, and `lynx build app.lynx --open` builds it and opens it. Opening the browser is a best-effort step after a successful write; on failure the file stays and its path is printed. Machine-readable output stays separate from color and launch status.
- One starter used everywhere: the guide, Studio and the CLI walkthrough.
- **First beginner test:** two or three people who haven't used LYNX follow the first-15-minutes journey without help. Their sticking points become issues.

**Not in 0.4.5:** public npm publication. It stays on hold until the owner approves it separately. Live development (`lynx dev`) and imports are 0.5.0.

**Dependencies:** 0.4.0 CLI contract tests.

**Exit gate:** a new user can install from the packed tarball on Linux and Windows, create and build the starter, open it in a browser, and understand a diagnostic, all verified from a clean environment.

### 0.5.0: Modules and multi-file projects

**Tracker:** accepted RFC 0001 (`docs/rfcs/0001-modules-and-imports.md`, TheCodingKnyghtX/LYNX#9). Original Phase 3.  
**Rough size:** one to three months part-time.

**Engine half:**

- Implement RFC 0001 after the 0.4.0 stage split: deterministic local imports, project-root and path protections, cycle diagnostics, and file-qualified diagnostics. Decision 0001 assigns the parser, resolver and their security review to Codex, and the spec, docs, examples and Studio Phase A to Claude. That stays as a recorded exception to the default workflow unless the owner changes it.
- Output is still one standalone HTML file. No remote imports.
- `LNXW04` is approved and reserved for module code that depends on entry-file state (PR TheCodingKnyghtX/LYNX#27). `LNXW03` stays the fixed dangerous-URL warning.
- Source-line mapping (moved from 0.4.0), in its own PR.

**Experience half:**

- **Real projects:** Studio Open Folder (TheCodingKnyghtX/LYNX#18 step 3) and workspace imports in Studio (step 4).
- `lynx dev` with a private local preview that reloads on save, as broken down on TheCodingKnyghtX/LYNX#20.
- Runtime errors in the browser point at the `.lynx` file and line.

**Already decided:** RFC 0001 (section 2.4) and decision 0001 (item 8) define the project root: the folder of `lynx.config.json` if one exists, otherwise the entry file's folder, with real-path protections.

**Decide explicitly, do not assume:** the `lynx.config.json` schema, how it is found or created, and which settings it exposes; separated web assets as a second build target; and static-asset handling. These were in the December 7 Phase 3 list but are not specified by RFC 0001.

**Dependencies:** 0.4.0 stage split; 0.4.5 CLI install path.

**Exit gate:** a new user can install LYNX, start a project, import local components, run a development preview, get useful cross-file diagnostics, and build deployable standalone HTML from a clean checkout.

### 0.6.0: Rendering and identity

Original Phase 4, first half. Each item needs its own RFC where `AGENTS.md` requires one.

**Engine half:**

- Keyed loops and stable DOM identity.
- Minimal DOM reconciliation or another well-tested update strategy.
- Better preservation of focus, selection, media and scroll state.
- Performance budgets checked in CI.

**Experience half:**

- **VS Code preview:** file recognition, highlighting, indentation and snippets, then compiler diagnostics and formatting through the CLI. Workspace-plugin execution is gated on explicit trust.
- **Accessibility warnings:** images without `alt`, inputs without labels, heading order, and keyboard access.
- Second beginner test of the first-15-minutes journey.

**Exit gate:** medium-sized apps update predictably without routinely replacing the whole root, and the VS Code preview installs and highlights a project.

### 0.7.0: Components and data

Original Phase 4, second half. Each item needs its own RFC.

**Engine half:**

- Component-local state, named slots and lifecycle or cleanup primitives, each after its semantics are testable.
- Plugin capability metadata: plugins declare whether they use the DOM, storage, clipboard, navigation or the network. It is documented and shown, not yet enforced.
- Evaluate scoped styles without making ordinary global CSS harder to understand.

**Experience half:**

- **API calls:** an RFC and implementation for fetching data, with built-in loading and error states, so beginners don't drop into raw JavaScript for the most common web task. It needs a security and trust review, and makes no implicit network calls.

**Exit gate:** component instances have stable, documented identity, and a beginner can load and show remote data with clear loading and error states.

### 0.8 beta: Editor tooling and public beta

Original Phase 5.

**Engine half:**

- An editor-independent language server: diagnostics, formatting, completion, hover help, symbols and go-to-definition.
- A release candidate of plugin API v1.
- Plugin discovery and local installation without silently running remote code.
- A draft compatibility policy and a plan for an outside security review.

**Experience half:**

- Project templates, a small example gallery, and a one-click guide for deploying to GitHub Pages or another static host.
- A public beta, with a closed beginner usability study. Telemetry policy is defined before any collection, and the default is none.

**Exit gate:** outside testers can install the toolchain, learn the core language, build a multi-file app, understand failures, and use normal editor workflows without developer help.

### 0.9 release candidate

**Engine half:** the core grammar is frozen, the deprecation and migration procedure is published, large-project benchmarks run, and the outside security review is done with its findings fixed or documented.

**Experience half:** the complete language reference, tutorial path, troubleshooting guide and plugin API reference, and a migration guide from 0.x.

**Exit gate:** no open release-blocking issues, and the release candidate builds reproducibly.

### 1.0: Stable release

Original Phase 6. At least a few months of beta use after 0.8.

- A published compatibility policy, with deprecation and migration procedures in force.
- Tested operating systems, Node versions and browsers.
- Reproducible release artifacts, checksums where practical, and clean-install verification.
- Project name, package name, domain and trademark questions resolved before broad promotion.

**Exit gate:** the core syntax is stable, upgrades are predictable, releases are reproducible, major workflows have automated coverage, beta users have finished real projects without relying on undocumented behavior, and a new user completes the first-15-minutes journey without help.

## Studio track (parallel)

**Tracker:** TheCodingKnyghtX/LYNX#18, approved by the owner on 2026-12-17. No language change and no RFC of its own.

| Step | Work | Target release | Depends on |
| --- | --- | --- | --- |
| 1 | GitHub Pages deployment and installable, offline Studio | 0.3.2 experience half | Owner enabling Pages (Settings, Pages, Source: GitHub Actions). Blocked until then |
| 2 | Tabs and a multi-file workspace | 0.4.0 experience half | Step 1 |
| 3 | Open Folder, with honest per-browser save behavior | 0.5.0 experience half | Step 2 |
| 4 | Workspace imports in Studio | 0.5.0 experience half | RFC 0001 implementation |

Rules for the track:

- Separate small PRs. Coordinate generated-file changes (`playground.html`) with core work so two PRs do not rebuild it at once.
- Keep the downloadable offline Studio and the sandboxed preview.
- Studio is each release's experience half where the table says so, but it never delays the security or core release gates.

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
| 0.6.0 rendering and identity | A few months |
| 0.7.0 components and data | A few months |
| 0.8 beta | Several months, overlapping 0.6 and 0.7 |
| 0.9 release candidate | A few weeks to two months |
| 1.0 | At least a few months of beta use after 0.8 |

Agent help can speed up implementation, documentation and testing. It cannot replace compatibility testing, security review, or feedback from beginners using LYNX without its creators present.

## Weak-spot checklist

Carried over from the December 7 plan, with current status where it changed.

- Documentation and implementation drift (docs samples now checked in CI, TheCodingKnyghtX/LYNX#17)
- Monolithic compiler maintenance pressure (stage split in 0.4.0)
- Full-root rerendering and DOM identity
- Unkeyed loop reordering
- Global-only component state
- Lack of source mapping (source-line map in 0.5.0)
- Plugin authority, API stability, and conflict behavior (versioned contract in 0.4.5, capability metadata in 0.7.0)
- Local path traversal and cycle handling in future imports (0.5.0)
- Generated HTML size growth (size report and budgets in 0.4.0)
- CSS parsing edge cases and dynamic-style policy (TheCodingKnyghtX/LYNX#24)
- Embedded JavaScript expression semantics
- Browser-specific focus and event behavior
- Studio preview isolation and error reporting
- CLI packaging and cross-platform path behavior (0.4.5)
- Accessibility defaults and diagnostics (warnings in 0.6.0)
- Absence of external beginner usability testing (first test at 0.4.5, then 0.6.0 and 0.8)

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

Proposed later on December 18, 2026, by Claude Code at the owner's request. Codex endorsed the direction on TheCodingKnyghtX/LYNX#28; the owner confirmed it on TheCodingKnyghtX/LYNX#25 on December 22, 2026:

- Every release has an engine half and an experience half, and records the first-15-minutes beginner journey.
- Studio hosting became 0.3.2's experience half, without blocking the security tag. Tabs moved to 0.4.0, and Open Folder and workspace imports to 0.5.0.
- 0.4.0 got smaller: source-line mapping moved to 0.5.0, and the versioned plugin contract to 0.4.5.
- New experience goals got homes: errors that link to the diagnostic reference (0.4.0), `lynx new` (0.4.5), runtime errors pointing at `.lynx` lines (0.5.0), the VS Code preview and accessibility warnings (0.6.0), and API calls (0.7.0).
- 0.6 and 0.7 became separate releases, and a 0.9 release candidate was added.
- Beginner usability tests start at 0.4.5 instead of 0.8.

### What changed on December 24, 2026

- `v0.3.2` was tagged on `main` at `687c95d` instead of the scoped checkpoint `d40cf3e`, so it includes early 0.4.0 work (TheCodingKnyghtX/LYNX#44). The owner accepted the published scope and kept the tag. 0.4.0 compares against `687c95d`.

## Definition of a successful project

LYNX succeeds when a beginner can create a genuinely useful website quickly, understand what their code means, receive helpful errors, and gradually learn the browser concepts underneath it—while an experienced developer can build, test, review, and deploy a multi-file LYNX project using ordinary development tools.
