# Contributing to LYNX

LYNX is an experimental 0.3 prototype. The current priority is correctness and a verified baseline, not new features. `AGENTS.md` holds the full rules for human and AI contributors. This page is the short version.

## Before you start

1. Open or find a GitHub issue for the change.
2. Make sure one person or agent owns it.
3. Read the documents that describe the area you are changing:
   - `SPEC.md` for the language contract
   - `LANGUAGE-GUIDE.md` for the tutorial
   - `PLUGIN-GUIDE.md` for plugins
   - `test/` for the executable contracts

New syntax, changed meaning of existing syntax, modules, component-local state, rendering changes, plugin API breaks, and escaping bypasses need an approved RFC first. See `docs/rfcs/README.md`. The project owner approves all user-facing language changes.

## Making a change

1. Work on a focused branch, such as `codex/fix-event-identity` or `claude/rfc-module-syntax`.
2. Add or update tests before or with any behavior change.
3. Make the smallest coherent change. Keep unrelated cleanup, formatting, documentation, and behavior changes in separate pull requests.
4. Edit authoritative sources, never generated files. `compiler/lynx.js`, `playground.html` and `build/` are generated:
   - `npm run build:compiler` bundles `compiler/src/` into `compiler/lynx.js`. Edit the compiler in `compiler/src/`; `npm run check:compiler` fails if the bundle is stale. [docs/architecture.md](docs/architecture.md) explains each stage and how to add a check.
   - `npm run build:studio` rebuilds `playground.html` from `studio/Studio.template.html`, the compiler, the examples, and the documentation.
   - `npm run build:examples` rebuilds `build/`.
5. Update every affected document in the same pull request: `README.md`, `LANGUAGE-GUIDE.md`, `SPEC.md`, `CODE-HELP-GUIDE.md`, `PLUGIN-GUIDE.md`, examples, `CHANGELOG.md`, and `MIGRATION.md` when compatibility changes.

## Verifying

Run the complete suite from the repository root. A recent Node.js LTS release is required; CI runs the maintained LTS versions.

```bash
npm run build:compiler
npm test
npm run check:examples
npm run build:examples
npm run build:studio
```

Mock and VM tests do not prove real-browser behavior. Say exactly which browsers you used, if any.

### Code samples in documentation

`npm test` compiles LYNX fences in the guides listed in `test/docs-samples.js`. Add new guides to that list when their examples are ready for CI.

- Use `lynx` for a complete program.
- Use `lynx declarations` for top-level declarations without a view, `lynx view` for view content, or `lynx action` for statements that belong inside an event.
- Use `lynx input-view` for fragments that use the guide's input-binding state. The test supplies the declarations listed in `inputState`.
- Use `lynx-error LNXnnn` for an intentional compiler error, substituting the expected code. A fragment can add its context after the code, for example `lynx-error LNX308 view`.

The test uses the bundled toolkit plugin and compiles examples without running the generated page.

### Golden output files

`npm test` checks that every example in `examples/` still compiles to exactly the HTML saved in `test/golden/examples/`, and that each input in `test/golden/diagnostic-cases.js` still gives exactly the diagnostic or warnings saved in `test/golden/diagnostics.json`. This is the safety net for the 0.4.0 compiler split (#19).

If a test fails because you meant to change output or a diagnostic, run `node scripts/update-golden.js` and explain the diff in your pull request. Adding an example also needs this step. Never update golden files just to make a failing test pass.

### Fuzz test

`npm test` also runs `test/diagnostics-doc.js`. It checks that `docs/diagnostics.md` has an entry for every code in the compiler and in `SPEC.md`, that each "broken" sample reports its code, and that each "fixed" sample compiles without it. When you add a code, add its entry there too. Samples are fenced as ` ```lynx broken ` and ` ```lynx fixed `, with ` plugins=name ` to load a golden test plugin. `docs/diagnostics.md` is not in the docs-samples list, because its broken samples fail on purpose.

`npm test` also runs `test/fuzz.js`. It makes 5,000 small, random changes to the examples and golden cases, using a fixed seed, and compiles each result. The compiler must never crash, hang (2 seconds per input, timed from a separate process), or report the internal error `LNX999`. Any page it produces must keep exactly one stylesheet and one runtime script, and that script must parse.

A failure prints the seed, the input number and a replay command, for example `node test/fuzz.js --seed 20261217 --index 42`. To search further, run `node test/fuzz.js --seed <any number> --count 50000`. Fix the bug and add a regression test for it. Do not change the seed to make CI pass.

### Browser tests

`npm run test:browser` opens the club events starter (`starters/club-events/`) in a real Chromium through Playwright. It types in a bound field, presses buttons with the keyboard, and checks the rendered text, focus and tab order after each rerender. CI runs it on every pull request. Locally, run `npm ci` and `npx playwright install chromium` first. If a Chromium is already installed, set `LYNX_CHROMIUM_PATH` to its executable instead. `npm test` stays dependency-free.

## Pull requests

Changes reach `main` only through pull requests. A significant pull request states the problem, the behavior before and after, the files changed, the tests and commands run with their results, compatibility and security impact, known limitations, and any decisions needed from the project owner. When practical, one agent authors a change and the other reviews it.

## Recording decisions

- Proposed language or architecture changes go in `docs/rfcs/`.
- Accepted long-term decisions go in `docs/decisions/`.
- User-visible release changes go in `CHANGELOG.md`.
