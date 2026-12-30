# LYNX compiler architecture

This guide explains how the compiler turns a `.lynx` file into one HTML page. Read it before you change the compiler. For the language itself, see `SPEC.md`. For plugins, see `PLUGIN-GUIDE.md`.

## The short version

The compiler runs six stages in a fixed order. Each stage lives in its own file in `compiler/src/`, and the top of each file says what the stage receives, what it returns, and which errors it raises. `test/stages.js` checks those contracts.

```text
source text
  1. tokenize   compiler/src/tokenize.js   lines with indentation
  2. parse      compiler/src/parse.js      the document tree (AST)
  3. plugins    compiler/src/plugins.js    the plugins named by `use` lines
  4. plugins    compiler/src/plugins.js    plugin aliases, then plugin transforms
  5. validate   compiler/src/validate.js   names, expressions, nesting rules
  6. generate   compiler/src/generate.js   CSS, HTML and the runtime
                compiler/src/runtime.js    the script inside the page
one HTML file
```

`compiler/src/index.js` is the entry point. Its `compileDetailed` function runs the stages in this order and returns `{ html, warnings, plugins, version }`, plus the tree as `ast` when called with `includeAst: true`.

## Source and the shipped file

You edit `compiler/src/`. Everything else loads `compiler/lynx.js`: the CLI, LYNX Studio, `package.json` and pages that use a `<script>` tag.

`npm run build:compiler` bundles `compiler/src/` into `compiler/lynx.js`. The bundle wraps each source file in a small module function inside the same UMD wrapper, so `compiler/lynx.js` stays a single file that works in Node and in browsers. `npm run check:compiler` fails if the bundle is out of date, and CI runs it.

After changing the compiler, rebuild in this order:

```bash
npm run build:compiler
node scripts/update-golden.js   # only if the output is meant to change
npm run build:examples
npm run build:studio            # last, because Studio embeds the compiler and the docs
```

## The stages

**1. Tokenize** (`tokenize.js`). This stage splits the source into lines and drops blank lines and `//` comments. Each remaining line becomes `{ indent, text, raw, line, column }`. It rejects tabs used for indentation (`LNX101`), invisible line separators (`LNX111`) and nesting deeper than 200 levels (`LNX110`), and it warns about trailing spaces (`LNXW01`).

**2. Parse** (`parse.js`). This stage builds the document tree: page title and language, `use` lines, state, computed values, actions, components, styles, the view and the `ready:` steps. It only checks the shape of each line and its indentation. It resolves the built-in aliases such as `box:` and `text:`. Action steps stay as raw text until later stages.

**3. Load plugins** (`plugins.js`, `loadPlugins`). This stage finds each plugin that a `use` line names, either in the registry or in `options.plugins`, and returns them in `use` order. An unknown plugin is `LNX701`.

**4. Apply plugins** (`plugins.js`, `applyPlugins`). This stage applies plugin aliases to the tree first. Then it runs each plugin's `transformDocument` hook, in `use` order. Because this happens before stage 5, every check also covers anything a plugin adds.

**5. Validate** (`validate.js`). This stage checks meaning:
- Names must be declared and must not use reserved words.
- Expressions and action code must compile.
- Events, `bind` targets and attributes must be allowed (for example `LNX526` and `LNX529`).
- Text and inline elements must not hold blocks (`LNX525`, `LNX530`). This check runs on the tree as it will render, with components expanded.

It throws the first error it finds and records warnings.

**6. Generate** (`generate.js` and `runtime.js`). This stage writes the CSS, turns the view into an HTML template, and fills in the browser runtime: state, actions, computed values, the view template, `ready:` steps and plugin runtime code. The runtime is checked as JavaScript (`LNX603`), and `</script` and `</style` inside data are escaped.

The output is deterministic: the same input and options always give the same bytes.

## Shared modules

The stages share a few modules:

- `diagnostics.js` holds `LynxError`, `errorAt`, `warningAt`, and `suggestion` for "Did you mean …?" hints with fixes that editors can apply.
- `language.js` holds the language's word lists and element sets: aliases, reserved names, modifiers, known elements, and the phrasing and inline sets.
- `interpolation.js` splits quoted text into literal parts and `{expression}` parts, including the `\{` escape.
- `actions.js` compiles action steps such as `set`, `toggle` and `go` into JavaScript. Stages 5 and 6 both use it.
- `text.js` holds small helpers: closest-word matching and quote stripping.
- `version.js` holds the compiler version. A release bumps it here and in `package.json`.

`compiler/lynx-assist.js` is separate from the compiler. It powers Studio autocomplete and quick fixes, and it reads the word lists through `LYNX.vocabulary()`.

## How changes are checked

- **Golden files** (`test/golden/`) save the exact output for every example and one input for each diagnostic code. A change that alters output must update them on purpose, with `node scripts/update-golden.js`.
- **Stage contracts** (`test/stages.js`) test each stage on its own.
- **Fuzz test** (`test/fuzz.js`) compiles thousands of randomly changed programs and fails on any crash (`LNX999`) or hang.
- **Security tests** (`test/security.js`) cover each security fix.
- **Browser tests** (`npm run test:browser`) run compiled pages and Studio in real Chromium.

## Adding to the compiler

- **A new error or warning:** raise it with `errorAt` or `warningAt` in the stage that can detect it. Give it its own code, which must never be reused, and a hint. Add an entry to `docs/diagnostics.md` and the `SPEC.md` table, and a golden case.
- **A new word in the language:** add it to `language.js`, so the parser, the checks and Studio autocomplete all see it. New syntax needs an RFC in `docs/rfcs/` first.
- **A change to page output:** make it in `generate.js` or `runtime.js`, then update the golden files and explain the change in the PR.
