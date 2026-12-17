# LYNX Development Roadmap and Agent Responsibilities

**Planning baseline:** LYNX 0.3.0 experimental prototype  
**Planning date:** December 7, 2026  
**Assumption:** Part-time development by the project owner, assisted by Codex and Claude Code

## Executive direction

LYNX should be developed as two complementary products:

1. **The LYNX language and toolchain:** parser, compiler, runtime, CLI, module resolver, formatter, diagnostics, plugins, and tests.
2. **LYNX Studio:** a beginner-friendly, offline-capable environment for learning, experimentation, and small projects.

The CLI should become the primary interface for serious projects. LYNX Studio should remain the easiest entry point, but it should not become a required proprietary environment. Long term, a Language Server Protocol implementation should allow LYNX to work in VS Code, Zed, JetBrains editors, Vim, and other editors.

Standalone HTML should remain a supported output target. The development implementation can be modular even when the final application is bundled into one portable HTML file.

## Ownership

| Owner | Primary responsibility | Approval boundary |
| --- | --- | --- |
| Project owner | Product direction, beginner experience, priorities, naming, and final syntax decisions | Approves all user-facing language changes and releases |
| Claude Code | Language-surface proposals, specification, documentation, Studio experience, tutorials, and representative examples | Proposes syntax through RFCs; does not merge syntax changes without owner approval |
| Codex | Parser, semantic validation, compiler, generated runtime, CLI, module resolver, plugins, security review, CI, and automated testing | Implements accepted specifications and blocks releases that fail defined quality gates |
| Both agents | Weak-spot reviews, regression analysis, pull-request review, architectural alternatives, and release verification | One authors a change; the other reviews it when practical |

The project owner remains the language designer. Agents should provide options and implementation evidence, not silently redefine LYNX.

## Collaboration rules

1. Protect `main`; changes enter through pull requests.
2. Use one issue and one branch per coherent change.
3. Assign one primary author to each issue. Avoid simultaneous edits to the same subsystem.
4. Require a regression test for every confirmed compiler or runtime defect.
5. Require an RFC for new syntax, changed semantics, modules, component behavior, or plugin API changes.
6. Require owner approval before implementing an accepted language RFC.
7. Keep generated artifacts separate from authoritative sources. Rebuild `playground.html` rather than hand-editing it.
8. Record durable decisions in the repository, not only in chat transcripts.
9. Do not call a feature complete merely because generated code looks correct. Test compiler output and browser behavior.
10. Keep pull requests small enough to review. Large architectural changes should be split into preparatory and behavioral changes.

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

## Phase 0: Repository and verified baseline

**Estimated duration:** 1–3 focused days after the complete repository is available  
**Target release:** No new release; establish the verified 0.3.0 baseline

### Objectives

- Import the complete project without restructuring it first.
- Preserve the original ZIP or snapshot as a read-only reference.
- Inventory source files, generated files, tests, examples, documentation, and build scripts.
- Run the existing test suite, example checks, example builds, and Studio build unchanged.
- Compile every example and record failures, warnings, sizes, and output hashes.
- Perform real-browser smoke tests in Chrome, Firefox, and Edge when available.
- Confirm package metadata, licensing, Node requirements, and exact build commands.
- Add branch protection, issue templates, pull-request templates, and CI.
- Create `AGENTS.md`, `CONTRIBUTING.md`, and an initial `ROADMAP.md`.

### Primary ownership

- **Codex:** baseline execution, build/test inventory, CI draft, compiler and runtime smoke tests.
- **Claude Code:** documentation inventory, beginner walkthrough, Studio usability review, terminology consistency.
- **Project owner:** confirms intended behavior where code and documentation disagree.

### Exit gate

The project can be cloned into a clean environment, tested, rebuilt, and smoke-tested using documented commands. Every existing failure is recorded rather than silently repaired during baseline creation.

## Phase 1: Audit and correctness release

**Estimated duration:** 1–2 weeks part-time  
**Target release:** LYNX 0.3.1

### Objectives

- Freeze new features temporarily.
- Reconcile `README.md`, `SPEC.md`, plugin documentation, handoffs, and implemented behavior.
- Add `use` to the formal grammar and `LNX7xx` to the diagnostic-family specification.
- Remove stale version 0.2 wording where it incorrectly describes 0.3 behavior.
- Test all public compiler APIs and CLI commands from clean processes.
- Review escaping, generated-script termination, attribute handling, navigation, preview sandboxing, and plugin trust boundaries.
- Add negative tests for malformed indentation, ambiguous directives, plugin conflicts, invalid generated JavaScript, path handling, and duplicate declarations.
- Establish a conformance structure for valid input, expected output, expected diagnostics, and runtime behavior.
- Measure current compiler, Studio, generated-runtime, and example sizes.

### Exit gate

Documentation accurately describes the implementation, all known correctness defects are triaged, security boundaries are explicit, and CI passes reproducibly.

## Phase 2: Compiler and runtime foundation

**Estimated duration:** 2–4 weeks part-time  
**Target release:** LYNX 0.4.0

### Objectives

- Separate the compiler internally into normalization/tokenization, parsing, semantic analysis, plugin resolution, CSS generation, HTML/runtime generation, and diagnostics.
- Preserve the public compiler API while modularizing internal code.
- Define and test the AST invariants used between stages.
- Add source-to-generated-code location mapping as a precursor to full source maps.
- Version the plugin API and define deterministic plugin ordering and conflict behavior.
- Improve plugin diagnostics with plugin name, hook, source location, and generated-code context.
- Add optional plugin capability metadata for compiler AST access, DOM, clipboard, storage, network, and navigation.
- Build real-browser automation for critical runtime behavior: state updates, bindings, focus, `.once`, debounce, throttle, global listeners, errors, and Studio preview messaging.

### Exit gate

Internal modules have clear contracts; public 0.3 behavior remains compatible; browser-critical behavior is automated; plugin compatibility is versioned.

## Phase 3: Installable CLI and multi-file projects

**Estimated duration:** 3–5 weeks part-time  
**Target release:** LYNX 0.5.0

### Objectives

- Publish or package an installable CLI.
- Define commands such as `lynx init`, `lynx dev`, `lynx build`, `lynx check`, and `lynx format`.
- Add `lynx.config.json` or an equivalent minimal project configuration.
- Complete and approve a module/import RFC before implementation.
- Implement deterministic local imports, dependency-graph construction, cycle diagnostics, and project-root path protections.
- Define public and private declarations across files.
- Define style merging or scoping across modules.
- Add a local development server with watch mode and reliable rebuild errors.
- Support at least two build targets: a portable standalone HTML file and separated web assets.
- Define static-asset behavior for images, fonts, and other local resources.

### Illustrative project layout

```text
my-site/
  lynx.config.json
  src/
    main.lynx
    components/
      Header.lynx
      TaskCard.lynx
    styles/
      theme.lynx
  public/
  dist/
```

### Exit gate

A new user can install LYNX, initialize a project, import local components, run a development server, receive useful cross-file diagnostics, and build deployable output from a clean checkout.

## Phase 4: Component and rendering maturity

**Estimated duration:** 4–8 weeks part-time  
**Target releases:** LYNX 0.6.0 and 0.7.0

### Objectives

- Design and implement keyed loops.
- Introduce minimal DOM reconciliation or another well-tested update strategy.
- Add component-local state with defined creation, update, and cleanup behavior.
- Add named slots after specifying fallback content and validation.
- Add lifecycle or effect-cleanup primitives only after their semantics are testable.
- Improve preservation of focus, selection, media state, scroll state, and transient DOM behavior.
- Add accessibility diagnostics for images, form labels, headings, buttons, links, and keyboard interaction.
- Evaluate scoped styles without making ordinary global CSS harder to understand.

### Exit gate

Medium-sized applications can update predictably without routinely replacing the entire application root, and component instances have stable, documented identity.

## Phase 5: Editor ecosystem and public beta

**Estimated duration:** 6–12 weeks part-time, overlapping later Phase 4 work  
**Target release:** LYNX 0.8 beta

### Objectives

- Create a TextMate grammar or equivalent syntax-highlighting definition.
- Implement a Language Server Protocol service for diagnostics, formatting, completion, hover help, symbols, and go-to-definition.
- Release an initial VS Code extension while keeping the language server editor-independent.
- Add project templates and a small, curated example gallery.
- Define plugin discovery and local installation without silently executing remote code.
- Document deployment to ordinary static hosts.
- Run a closed beginner usability study and collect confusion points rather than only feature requests.
- Define telemetry policy before collecting any usage information; default to none.

### Exit gate

External testers can install the toolchain, learn the core language, build a multi-file application, understand failures, and use normal editor workflows without developer intervention.

## Phase 6: Stabilization toward 1.0

**Estimated duration:** At least 2–4 months of beta use after 0.8  
**Target release:** LYNX 1.0

### Objectives

- Freeze the core grammar and publish a compatibility policy.
- Define deprecation and migration procedures.
- Complete security review of compiler, CLI, preview environment, path resolution, and plugin loading.
- Establish performance budgets and large-project benchmarks.
- Test supported operating systems, Node versions, and browsers.
- Publish a complete language reference, tutorial path, troubleshooting guide, and plugin API reference.
- Require reproducible release artifacts, signed checksums where practical, and clean-install verification.
- Resolve the project name, package name, domain, and trademark landscape before broad promotion.

### Exit gate

The core syntax is stable, upgrades are predictable, releases are reproducible, major supported workflows have automated coverage, and beta users have completed real projects without relying on undocumented behavior.

## Realistic total timeline

Assuming part-time work with productive agent assistance:

| Milestone | Likely elapsed time |
| --- | --- |
| Verified repository and 0.3.1 | 1–3 weeks |
| Modular compiler and stronger runtime tests, 0.4 | 1–2 months |
| Installable CLI and multi-file projects, 0.5 | 2–3 months |
| Mature components and rendering, 0.6–0.7 | 4–6 months |
| Editor tooling and public beta, 0.8 | 6–9 months |
| Credible 1.0 candidate | Approximately 9–15 months |

These estimates are quality-oriented, not deadlines. Agent assistance can accelerate implementation, documentation, and testing, but it cannot replace compatibility testing, security review, or feedback from beginners using LYNX without its creators present.

## First objectives when the repository becomes available

1. Do not add features during the initial baseline run.
2. Run and record every existing build and test command.
3. Identify authoritative source files versus generated artifacts.
4. Open issues for confirmed defects and documentation drift.
5. Establish CI and clean-checkout reproducibility.
6. Review the compiler architecture and test coverage before splitting files.
7. Write the module/import RFC, but do not implement imports yet.
8. Create a 0.3.1 milestone focused only on correctness and consistency.
9. Assign every issue to one primary agent and one reviewer.
10. Keep the project owner informed through concise PR summaries containing behavior changed, tests added, risks, and decisions needed.

## Initial weak-spot checklist

- Documentation and implementation drift
- Monolithic compiler maintenance pressure
- Full-root rerendering and DOM identity
- Unkeyed loop reordering
- Global-only component state
- Lack of source mapping
- Plugin authority, API stability, and conflict behavior
- Local path traversal and cycle handling in future imports
- Generated HTML size growth
- CSS parsing edge cases
- Embedded JavaScript expression semantics
- Browser-specific focus and event behavior
- Studio preview isolation and error reporting
- CLI packaging and cross-platform path behavior
- Accessibility defaults and diagnostics
- Absence of external beginner usability testing

## Definition of a successful project

LYNX succeeds when a beginner can create a genuinely useful website quickly, understand what their code means, receive helpful errors, and gradually learn the browser concepts underneath it—while an experienced developer can build, test, review, and deploy a multi-file LYNX project using ordinary development tools.
