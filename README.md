# LYNX

**A readable, indentation-based language for building browser applications in one source file.**

LYNX combines page structure, CSS-like styling, reactive state, reusable components, and browser events without the closing tags and brace-heavy syntax normally spread across HTML, CSS, and JavaScript.

A `.lynx` file compiles into portable, standalone HTML that opens in a normal browser. The generated application does not require a proprietary server, hosted compiler, or framework-specific deployment service.

> **Project status:** LYNX 0.3.2 is an experimental working prototype. It is suitable for development, learning, and evaluation, but it has not received a production security audit. Review and test generated output before deployment, and only compile LYNX source and plugins you trust.

## Why LYNX?

Web development often asks beginners to learn several syntaxes and understand how multiple files connect before they can create an interactive page. LYNX keeps the same underlying browser concepts while presenting them through one consistent language:

- Two-space indentation instead of closing tags and most braces
- Structure, styles, data, and behavior kept close together
- Reactive state and computed values
- Components, props, conditions, loops, and a default slot
- Readable browser-event and input-binding syntax
- Stable compiler diagnostics with locations and practical hints
- Standalone HTML output with no implicit network dependency
- An offline LYNX Studio for editing, previewing, and exporting projects
- A CLI and compiler API for repeatable development workflows
- Explicit trusted plugins for extending aliases, actions, styles, and runtime behavior

LYNX is intended to make ordinary web development clearer, not to hide the browser or replace HTML, CSS, JavaScript, and browser APIs.

## Example

```lynx
page "Counter cards"
lang "en"

state name = "Developer"
state count = 0
computed doubled = count * 2

action add(amount):
  increment count by amount

component Card(title, tone = "blue"):
  article.card:
    @class: {tone}
    h2: "{title}"
    slot:

styles:
  body:
    margin: 0
    padding: 2rem
    font-family: system-ui, sans-serif
    background: #eef2ff

  .card:
    padding: 1rem
    border-radius: 1rem
    background: white

  button:
    padding: .7rem 1rem

view:
  main:
    title: "Hello, {name}"

    field:
      @placeholder: "Your name"
      bind value.trim: name

    Card:
      prop title: "Reactive counter"
      prop tone: {count >= 5 ? "green" : "blue"}
      text: "Count: {count}; doubled: {doubled}"
      button: "Add two"
        on click:
          add(2)
```

LYNX compiles the structure to HTML, the style block to CSS, and the reactive behavior to a small browser runtime bundled into the generated page.

## Current language surface

A LYNX document can use these top-level declarations:

| Declaration | Purpose |
| --- | --- |
| `page` | Set the browser-tab title |
| `lang` | Set the document language |
| `use` | Activate an available trusted plugin |
| `state` | Declare mutable reactive data |
| `computed` | Declare a read-only value recalculated during rendering |
| `action` | Define reusable behavior |
| `component` | Define a reusable view block with props and a default slot |
| `styles:` | Define CSS-like rules and common nested selectors or at-rules |
| `ready:` | Run behavior once after the initial render |
| `view:` | Define the required page structure |

LYNX also currently supports:

- Standard lowercase HTML elements and friendly aliases such as `title`, `text`, `row`, and `field`
- CSS-style ID and class shorthand such as `section#account.card`
- Escaped text interpolation with `{expression}`
- Static and dynamic attributes with `@name: value`
- `if`, `else if`, and `else` branches
- `each` loops over iterable values and object entries
- Required and default component props
- Named actions and readable built-in action forms
- Element, document, and window events
- Event filters and modifiers including `.prevent`, `.stop`, `.once`, `.debounce()`, and `.throttle()`
- Two-way input binding with `trim`, `number`, and `lazy` modifiers
- CSS nesting and common at-rules
- Structured compiler warnings and errors

Expressions and free-form action statements use JavaScript-compatible syntax. LYNX source is executable application code, not passive markup.

## Learn LYNX

| Document | Use it for |
| --- | --- |
| `docs/first-15-minutes.md` | Start here: run a page, add a button, fix an error and share it, in about 15 minutes |
| `LANGUAGE-GUIDE.md` | The full tutorial: every language feature with examples |
| `CODE-HELP-GUIDE.md` | A short syntax reference to keep open while coding |
| `SPEC.md` | The compact grammar, rules, and every diagnostic code |
| `docs/diagnostics.md` | What each error and warning code means, with a broken and a fixed example |
| `PLUGIN-GUIDE.md` | Writing and loading trusted plugins |
| `MIGRATION.md` | Upgrading source between LYNX versions |
| `DEBUGGING.md` | Lessons from past debugging work and known prototype limits |

The same documents are built into LYNX Studio's **Docs** tab, along with the error code reference. Type a code like `LNX525` into the Docs search to jump to it, or press **How to fix** under any error in the Diagnostics tab.

## Quick start

### LYNX Studio

Use LYNX Studio online at <https://thecodingknyghtx.github.io/LYNX/>. It is rebuilt from `main` on every push.

1. Open the online Studio, or download or open `playground.html` in Chrome, Edge, or Firefox.
2. Choose an example or write a LYNX document.
3. Select **Run** or press **Ctrl/Cmd+Enter**.
4. Review the preview, diagnostics, runtime output, and generated HTML.
5. Save the `.lynx` source or download the compiled HTML.

LYNX Studio is self-contained and works offline. It opens several files at once in tabs and keeps them in browser storage after a reload. Its preview executes trusted LYNX behavior inside a sandboxed document.

### Command line

A recent Node.js release is required. From the current project checkout:

```bash
node bin/lynx-cli.js build examples/counter.lynx -o counter.html
```

Validate a file without creating output:

```bash
node bin/lynx-cli.js check examples/counter.lynx
```

Format source:

```bash
node bin/lynx-cli.js format app.lynx --write
```

Load a trusted plugin explicitly:

```bash
node bin/lynx-cli.js build examples/plugin-toolkit.lynx \
  --plugin plugins/lynx-toolkit.js \
  -o plugin-demo.html
```

## Compiler API

```js
const LYNX = require("./compiler/lynx.js");

const html = LYNX.compile(source);
const result = LYNX.compileDetailed(source, { includeAst: true });
const validation = LYNX.validate(source);
const formatted = LYNX.format(source);
```

Public APIs in 0.3.2 include:

- `compile(source, options)`
- `compileDetailed(source, options)`
- `validate(source, options)`
- `format(source, indentSize?)`
- `registerPlugin(plugin)`
- `unregisterPlugin(name)`
- `listPlugins()`
- `diagnosticUrl(code)`
- `vocabulary()`
- `version`
- `LynxError`

The internal AST is not yet a stable public contract.

## Plugins

Plugins are trusted JavaScript extensions. A plugin can contribute element aliases, shared CSS, browser-runtime code, custom action compilers, and an optional AST transformation.

A source file opts in explicitly:

```lynx declarations
use "lynx-toolkit"
```

The plugin must also be registered with the compiler, passed through compile options, or loaded by the CLI. Plugins are not sandboxed, signed, permissioned, or automatically verified. Only use reviewed plugins from trusted sources.

See `PLUGIN-GUIDE.md` and `plugins/lynx-toolkit.js` for the current plugin contract and reference implementation.

## Project layout

```text
LYNX/
├── compiler/src/               Compiler source, one module per stage
├── compiler/lynx.js            Bundled compiler (generated by npm run build:compiler)
├── bin/lynx-cli.js             Command-line interface
├── plugins/lynx-toolkit.js     Reference plugin
├── examples/                   Example .lynx programs
├── build/                      Generated example HTML
├── studio/Studio.template.html LYNX Studio source
├── playground.html             Generated LYNX Studio
├── scripts/                    Build and check scripts
├── test/                       Test suite
├── docs/                       Reviews, RFCs, and decision records
├── .github/workflows/          Continuous integration
├── README.md
├── LANGUAGE-GUIDE.md
├── CODE-HELP-GUIDE.md
├── SPEC.md
├── PLUGIN-GUIDE.md
├── CHANGELOG.md
├── MIGRATION.md
├── DEBUGGING.md
├── LYNX-0.3.0-Debugging-Report.md
├── LYNX-0.3.0-Plugin-Report.md
├── LYNX-Project-Roadmap.md
├── CONTRIBUTING.md
└── AGENTS.md
```

`playground.html` and files under `build/` are generated artifacts. Make lasting changes in their source files and rebuild them.

## Development

Run the complete verification workflow before proposing a release:

```bash
npm run check:compiler
npm test
npm run check:examples
npm run build:examples
npm run build:studio
```

CI runs these on the maintained Node.js LTS versions, plus the real-browser tests (`npm run test:browser`, see `CONTRIBUTING.md`). Do not claim native-browser validation when only VM or DOM-mock tests were used.

Read `CONTRIBUTING.md` and `AGENTS.md` before making changes. Language changes require an approved proposal, documentation, diagnostics, compatibility analysis, and tests.

## Current limitations

- Reactive updates currently replace the LYNX application root rather than patching individual nodes.
- Reordering unkeyed loop items can transfer event or binding identity.
- Components have global application state, one default slot, and no local lifecycle hooks.
- There is no module/import system, router, source map, package manager, static type system, server rendering, or hydration.
- CSS support is practical but not a complete standards-level CSS parser or validator.
- Expressions and actions are JavaScript-compatible trusted code rather than a restricted language.
- Plugin transforms depend on an internal AST that may change.
- Large applications can generate large standalone HTML files.
- Cross-browser behavior still requires broader real-browser validation.

## Roadmap

Development is planned in stages:

1. Verify the repository and ship a correctness release (0.3.1) and a security-hardening release (0.3.2).
2. Modularize compiler internals and strengthen browser/runtime testing for 0.4.
3. Add an installable CLI for 0.4.5, then multi-file modules and imports for 0.5.
4. Improve DOM reconciliation and component identity for 0.6–0.7.
5. Add editor-independent language services and begin a public beta.
6. Stabilize compatibility, security, documentation, and real-world workflows before 1.0.

See `LYNX-Project-Roadmap.md` for the proposed responsibilities, release gates, and timeline.

## Design principles

A feature belongs in LYNX when it:

1. Solves a frequent web-development problem.
2. Is materially clearer than the equivalent HTML, CSS, and JavaScript workflow.
3. Remains teachable to a beginner.
4. Compiles predictably to portable output.
5. Has an understandable failure mode.
6. Preserves escaping and explicit trust boundaries.
7. Can be documented and tested completely.
8. Avoids ambiguity with existing syntax.

Prefer reliability, diagnostics, and clarity over shorthand that only saves a few characters.

## Security

- Compile and run only trusted LYNX source.
- Load only trusted plugins.
- Interpolated text and dynamic attributes are escaped by default.
- LYNX actions, expressions, plugins, navigation, and browser APIs can still perform executable behavior.
- No production security audit has been completed.
- Apply normal web security review and an appropriate Content Security Policy before production deployment.

## License

MIT. See `LICENSE`.
