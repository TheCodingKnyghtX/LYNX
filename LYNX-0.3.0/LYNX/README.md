# LYNX 0.3.0

LYNX is an experimental, indentation-based web-development language that combines page structure, CSS-like styling, reactive state, reusable components, and browser events in one readable file. A LYNX source file compiles to a standalone `.html` file that opens in a normal browser.

> **Status:** LYNX 0.3.0 is a working prototype, not a production web standard. Review and test generated HTML before deployment. LYNX source can execute JavaScript-compatible expressions, so only compile source you trust.

## 0.3.0 full debugging and reliability update

Version 0.3.0 is a compatibility-focused debugging release. It fixes ambiguous left/right event filters, stabilizes event and binding identity across conditional rerenders, preserves top-level CSS at-rule declarations such as `@font-face`, supports component defaults that refer to earlier props, retains warnings when compilation also fails, improves duplicate declaration diagnostics, hardens the CLI argument parser, and makes Studio preview/runtime states more reliable.

Studio now builds reproducibly from `studio/Studio.template.html` using `npm run build:studio`. It migrates older recovery data to a stable storage key, remembers the working filename, confirms before replacing unsaved source, refreshes when Auto-run is re-enabled, loads its preview bridge before application code, captures startup errors, prevents later ready/timer messages from hiding runtime failures, and gives relative preview resources a useful base URL.

## Embedded documentation in LYNX Studio

LYNX Studio 0.3.0 includes an offline **Docs** tab containing the full language guide, code help guide, language specification, migration guide, changelog, debugging guide, and GPT Luna development handoff. Choose a document from the Docs menu, use the generated outline to jump between sections, or search across every embedded document. Press **F1** to open documentation and focus the search field.

## 0.2.4 visual keyboard-map update

The separate **Keyboard Tester** example now includes a full visual keyboard map. It uses `event.code` to identify physical keys, highlights every key currently held down, supports multi-key combinations such as Ctrl+K, clears stuck highlights when the preview loses focus, and keeps the existing key/code/phase/counter/history diagnostics. The map represents a common US keyboard layout; labels and physical positions can differ on other keyboard layouts.

## 0.2.3 example cleanup

The component dashboard now focuses only on reusable components, props, slots, computed values, and named actions. Keyboard testing has moved into its own **Keyboard Tester** example, which reports the last key, browser `code`, event phase, modifier keys, repeat count, total keydowns, and recent history.

## 0.2.2 reliability update

LYNX 0.2.2 is a debugging and preview-reliability release. LYNX Studio now loads previews through a fresh isolated Blob document, waits for a readiness handshake, captures preview console output and runtime errors, provides explicit reload/open-in-tab controls, and prevents stale HTML from being downloaded after a compile failure. Compiler fixes include persistent `.once` behavior across reactive rerenders, generated-runtime syntax validation, reserved-name and parameter checks, component directive errors instead of silently ignored syntax, computed values available to named actions, and inline component slot text.


## 0.2.2 keyboard-event update

Version 0.2.2 replaces the ambiguous button-based keyboard demo with a focusable input and a counter beside it. Mouse clicks do not focus buttons consistently in every browser, while text fields are reliable keyboard targets. LYNX Studio also includes **Focus preview** for document/window keyboard listeners. The runtime normalizes legacy `Esc` and `Spacebar` key names.

For an element keyboard event, the element must have keyboard focus. Use an input, button reached with Tab, or an element with `@tabindex: 0`. For `on document keydown...`, click inside the preview or select **Focus preview** first.

## Start in one minute

### Browser playground

1. Open `playground.html` in Chrome, Edge, or Firefox.
2. Choose an example or write code in the editor.
3. Select **Run** or press **Ctrl/Cmd+Enter**.
4. Review compiler diagnostics and the live preview.
5. Select **Download HTML** to export a standalone webpage.
6. Select **Save .lynx** to keep the editable source.

The playground is self-contained and works offline. It stores a recovery copy in browser local storage.

### Command line

A recent Node.js release is required. No package installation is required inside the extracted project.

```bash
node bin/lynx-cli.js examples/component-dashboard.lynx -o dashboard.html
```

Open `dashboard.html` in a browser. The generated file contains its own CSS and JavaScript runtime.

Validate without creating HTML:

```bash
node bin/lynx-cli.js check examples/component-dashboard.lynx
```

Format a source file:

```bash
node bin/lynx-cli.js format app.lynx --write
```

Rebuild the standalone IDE after changing the compiler, examples, or documentation:

```bash
npm run build:studio
```

## A complete small example

```lynx
page "Counter cards"
lang "en"

state name = "Developer"
state count = 0
computed doubled = count * 2

action add(amount):
  increment count by amount

component Card(title, tone = "blue"):
  article:
    @class: {"card " + tone}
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
    &:hover:
      transform: translateY(-2px)
  button:
    padding: .7rem 1rem

ready:
  log "The app is ready"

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
        on click.prevent:
          add(2)
```

## Language structure

A LYNX file can contain these top-level declarations:

| Declaration | Purpose |
|---|---|
| `page` | Browser-tab title |
| `lang` | Document language |
| `state` | Mutable reactive data |
| `computed` | Read-only value recalculated during rendering |
| `action` | Reusable behavior/function |
| `component` | Reusable UI block with props and a slot |
| `styles:` | CSS-like rules |
| `ready:` | Code that runs once after the initial render |
| `view:` | Required page structure |

Declarations can appear in any top-level order, although defining data, actions, components, styles, and then the view is easiest to read.

## Indentation

LYNX uses indentation instead of closing tags or braces.

```lynx
view:
  section.card:
    h2: "Heading"
    text: "This paragraph belongs to the section."
```

Use spaces, not tabs. The formatter uses two spaces per level.

## Comments

A line beginning with `//` is ignored:

```lynx
// This is a comment.
state count = 0
```

Inline comments are not supported in version 0.2.

## Page metadata

```lynx
page "Inventory dashboard"
lang "en"
```

If `page` is omitted, LYNX uses `LYNX App` and returns a warning.

## State

State is mutable data that survives rerenders:

```lynx
state count = 0
state signedIn = false
state user = { name: "Avery", role: "Editor" }
state tasks = ["Design", "Build", "Test"]
```

Initial values are JavaScript-compatible expressions. Updating state inside an event causes the view to rerender.

## Computed values

Computed values are recalculated before every render:

```lynx
state price = 12
state quantity = 3
computed total = price * quantity
computed label = total > 30 ? "Large order" : "Standard order"

view:
  text: "Total: {total}"
```

Use computed values for display logic. They are read-only and cannot be binding targets.

## Text and interpolation

Insert expressions with braces:

```lynx
text: "Hello, {user.name}. You have {tasks.length} tasks."
```

Interpolated text is HTML-escaped by default. This prevents ordinary values from being interpreted as markup.

Expressions use JavaScript-compatible syntax:

```lynx
text: "{count + 1}"
text: "{signedIn ? 'Sign out' : 'Sign in'}"
text: "{tasks.filter(task => task.done).length} complete"
```

LYNX 0.2 checks expression syntax while compiling and reports the source line if an expression cannot be parsed.

## Elements

Use standard HTML element names:

```lynx
view:
  main:
    section:
      h1: "Heading"
      p: "Paragraph"
      button: "Save"
```

Friendly aliases are also available:

| LYNX alias | HTML output |
|---|---|
| `box` | `div` |
| `row` | `div.lynx-row` |
| `column` | `div.lynx-column` |
| `stack` | `div.lynx-stack` |
| `title` | `h1` |
| `subtitle` | `h2` |
| `text` | `p` |
| `link` | `a` |
| `image` | `img` |
| `field` | `input` |

### IDs and classes

Element names accept CSS-like shorthand:

```lynx
section#account.card.featured:
  title: "Account"
```

This produces a `section` with ID `account` and classes `card featured`.

## Attributes

Prefix HTML attributes with `@`:

```lynx
link: "Documentation"
  @href: "/docs"
  @target: "_blank"
  @rel: "noreferrer"
```

Use `{expression}` when the whole attribute is dynamic:

```lynx
button: "Save"
  @disabled: {saving || !formValid}
  @class: {saving ? "button busy" : "button"}
  @aria-label: {saving ? "Saving" : "Save changes"}
```

Dynamic `class` attributes can be strings, arrays, or objects:

```lynx
@class: {["button", active && "active"]}
@class: {{ active: active, disabled: disabled }}
```

Dynamic `style` attributes can use an object:

```lynx
@style: {{ color: textColor, fontSize: size + "px" }}
```

## Conditional rendering

```lynx
if score >= 90:
  text: "Excellent"
else if score >= 70:
  text: "Passing"
else:
  text: "Keep practicing"
```

`else if` and `else` must immediately follow the preceding branch at the same indentation.

## Loops

```lynx
each task, taskIndex in tasks:
  article.task:
    text: "{taskIndex + 1}. {task.title}"
```

The index name is optional and defaults to `index`:

```lynx
each user in users:
  text: "{index}: {user.name}"
```

Arrays and other iterable values are supported. Plain objects loop over `[key, value]` entries.

## Components

Components are reusable view blocks. Component names must begin with a capital letter.

```lynx
component Badge(label, tone = "neutral"):
  span:
    @class: {"badge " + tone}
    text: "{label}"
```

Use the component by supplying props:

```lynx
Badge:
  prop label: "Ready"
  prop tone: "success"
```

Required props have no default value. The compiler reports a missing or unknown prop.

### Slots

A component can expose one default `slot` for child content:

```lynx
component Panel(title):
  section.panel:
    h2: "{title}"
    slot:

view:
  Panel:
    prop title: "Profile"
    text: "Slot content appears inside the panel."
    button: "Edit"
```

Components can use other components. Direct or indirect recursive component cycles are rejected in version 0.2.

## Named actions

Define reusable behavior at the top level:

```lynx
action addTask(label):
  tasks = [...tasks, { title: label, done: false }]

action reset():
  set count = 0
  clear message
```

Call actions from events like normal functions:

```lynx
button: "Add task"
  on click:
    addTask("New task")
```

Actions accept comma-separated parameter names. Default action parameters are not supported in version 0.2.

## Built-in action statements

Event and action blocks accept these readable shortcuts:

| LYNX action | Effect |
|---|---|
| `set value = expression` | Assign a value |
| `toggle value` | Toggle a Boolean |
| `increment value` | Add one |
| `increment value by amount` | Add an amount |
| `decrement value` | Subtract one |
| `decrement value by amount` | Subtract an amount |
| `append item to items` | Create an array with an added item |
| `remove index from items` | Remove an array item by index |
| `clear value` | Set an array to `[]`, otherwise set to `""` |
| `show message` | Display `alert(message)` |
| `log value` | Write to the browser console |
| `go url` | Navigate to a URL |
| `dispatch name with detail` | Dispatch a bubbling custom event |
| `prevent` | Call `event.preventDefault()` |
| `stop` | Call `event.stopPropagation()` |

JavaScript-compatible statements also work:

```lynx
items = items.filter(item => item.active)
user.profile.name = event.target.value
```

## Browser events

Attach an event beneath an element:

```lynx
button: "Save"
  on click:
    set saved = true
```

Any normal DOM event name can be used, including `click`, `dblclick`, `input`, `change`, `submit`, `focus`, `blur`, `keydown`, `keyup`, `pointerdown`, `pointermove`, `pointerup`, `dragstart`, `drop`, `contextmenu`, `animationend`, and `transitionend`.

The current browser event is available as `event`.

### Event modifiers

Append modifiers with periods:

```lynx
form:
  on submit.prevent:
    saveForm()

button:
  on click.stop.once:
    set opened = true

field:
  on input.debounce(300):
    search(event.target.value)
```

Supported modifiers:

- Flow: `.prevent`, `.stop`, `.self`
- Listener options: `.once`, `.capture`, `.passive`
- Keyboard: `.enter`, `.escape`, `.space`, `.tab`, `.up`, `.down`, `.left`, `.right`, `.delete`, `.backspace`
- Mouse buttons: `.left`, `.middle`, `.right` on click/mouse-button/pointer-button events

`.left` and `.right` are interpreted by event type: arrow keys for keyboard events and mouse buttons for click or button events. Incompatible combinations now produce a compiler error.
- Modifier keys: `.ctrl`, `.shift`, `.alt`, `.meta`
- Mouse buttons: `.left`, `.middle`, `.right`
- Timing: `.debounce(milliseconds)`, `.throttle(milliseconds)`

`.passive` cannot be combined with `.prevent`.

### Window and document events

Global listeners are cleaned up and reattached safely when the view rerenders:

```lynx
main:
  on window resize.throttle(100):
    set width = window.innerWidth
  on document keydown.escape:
    set menuOpen = false
```

### Custom events

Dispatch a bubbling event:

```lynx
button:
  on click:
    dispatch "profile-saved" with user
```

Listen on an ancestor:

```lynx
section:
  on profile-saved:
    log event.detail
```

## Input binding

Two-way binding keeps an input property synchronized with mutable state.

Automatic value/checked selection:

```lynx
field:
  @type: "text"
  bind: name
```

Explicit property:

```lynx
field:
  @type: "checkbox"
  bind checked: accepted
```

Binding modifiers:

```lynx
bind value.trim: username
bind value.number: age
bind value.lazy: searchQuery
bind value.trim.lazy: email
```

- `.trim` removes surrounding whitespace before updating state.
- `.number` converts non-empty values to numbers and empty values to `null`.
- `.lazy` updates on `change` instead of every `input` event.

Bindings must target `state`; computed values and component props are read-only.

## CSS-like styles

Styles use normal CSS properties with indentation instead of braces and semicolons:

```lynx
styles:
  body:
    margin: 0
    font-family: system-ui, sans-serif
  .card:
    padding: 1rem
    border-radius: .8rem
    &:hover:
      box-shadow: 0 1rem 2rem rgba(0, 0, 0, .12)
  .card strong:
    color: rebeccapurple
```

Nested selectors containing `&` replace `&` with the parent selector. Other nested selectors become descendants.

Basic at-rules are supported:

```lynx
styles:
  @media (max-width: 600px):
    .grid:
      grid-template-columns: 1fr
```

Complex keyframes and unusual at-rule declaration layouts remain limited in version 0.2.

## Ready block

`ready:` runs once after the first render:

```lynx
ready:
  log "Application started"
  set startedAt = Date.now()
```

Use it for startup behavior. Browser APIs are available. There is not yet a matching application teardown block.

## Error handling and diagnostics

Compiler errors include:

- A stable error code such as `LNX303`
- Line and column
- The offending source line
- A caret location
- A practical hint when available

Example command-line output:

```text
app.lynx:8:1 - LNX303 An event cannot be both passive and prevent its default action.
     8 |     on scroll.passive.prevent:
       | ^
  hint: Remove either .passive or .prevent.
```

The playground displays diagnostics in a dedicated panel. Selecting a diagnostic moves the editor cursor to the relevant line.

Generated applications also include a runtime error boundary. An uncaught render or event error is logged and displayed in a visible error panel instead of silently stopping the application.

## Compiler API

Use the compiler from Node.js:

```js
const LYNX = require("./compiler/lynx.js");

const html = LYNX.compile(source);
const result = LYNX.compileDetailed(source, { includeAst: true });
const validation = LYNX.validate(source);
const formatted = LYNX.format(source);
```

API members:

| API | Result |
|---|---|
| `compile(source, options)` | Standalone HTML string or throws `LynxError` |
| `compileDetailed(source, options)` | `{ html, warnings, ast?, version }` |
| `validate(source)` | `{ ok, diagnostics, version }` |
| `format(source, indentSize?)` | Formatted LYNX source |
| `version` | Compiler version |
| `LynxError` | Structured compiler error class |

`LynxError` includes `code`, `line`, `column`, `hint`, `format(filename)`, and `toDiagnostic()`.

## Command-line reference

```text
lynx input.lynx [-o output.html]
lynx build input.lynx [-o output.html]
lynx check input.lynx [--json]
lynx format input.lynx [--write]
```

Options:

- `-o`, `--output`: output filename
- `--json`: machine-readable diagnostics
- `--no-generator`: omit the generator meta tag
- `--write`: overwrite a file when formatting

## Playground features

The LYNX 0.2 playground includes:

- Offline, self-contained compiler
- Open `.lynx` file
- Save `.lynx` source
- Download compiled HTML
- Live preview and manual Run
- Auto-run with a short delay
- Desktop, tablet, and mobile preview sizes
- Generated HTML viewer
- Diagnostics panel with line navigation
- Source formatter
- Example library, including components, events/forms, tasks, counter, and chess
- Snippet insertion
- Line and column status
- Browser local-storage recovery
- Keyboard shortcuts

Keyboard shortcuts:

- **Ctrl/Cmd+Enter:** compile and run
- **Ctrl/Cmd+S:** save `.lynx`
- **Ctrl/Cmd+Shift+F:** format source
- **Tab / Shift+Tab:** indent or unindent selected lines

## Project layout

```text
LYNX/
├── README.md
├── SPEC.md
├── CHANGELOG.md
├── MIGRATION.md
├── playground.html
├── compiler/lynx.js
├── bin/lynx-cli.js
├── scripts/build-examples.js
├── examples/
│   ├── component-dashboard.lynx
│   ├── events-and-forms.lynx
│   ├── counter.lynx
│   ├── todo.lynx
│   └── chess.lynx
├── build/
└── test/test.js
```

## Security model

LYNX source is executable application source, not passive markup.

- Only compile and run trusted LYNX source.
- Expressions and action statements can access browser JavaScript APIs.
- Interpolated text and dynamic attributes are escaped, but trusted source can still deliberately execute code or navigate.
- The compiler has not received a production security audit.
- The standalone playground does not send source to a server, but the generated application may do so if its trusted source uses network APIs.
- Apply a suitable Content Security Policy and normal web security review before production use.


### Visual Keyboard Tester

Choose **Keyboard Tester** in LYNX Studio, run it, then click the capture field or select **Focus preview**. The on-screen board lights keys according to the browser's physical `event.code` values. Holding multiple keys lights them simultaneously. `keyup` removes each highlight, and a window `blur` event clears the board if focus leaves the preview before keyup is received.

The example demonstrates:

```lynx
state downCodes = []
state keyClass = (key) => "key" + (downCodes.includes(key.code) ? " active" : "")

action recordDown(keyEvent):
  set downCodes = downCodes.includes(keyEvent.code) ? downCodes : [...downCodes, keyEvent.code]

action recordUp(keyEvent):
  set downCodes = downCodes.filter((code) => code !== keyEvent.code)

view:
  main:
    on document keydown:
      recordDown(event)
    on document keyup:
      recordUp(event)
```

## Studio preview and troubleshooting

LYNX Studio compiles the editor contents into a fresh sandboxed preview document whenever **Run** is selected or Auto-run completes. The preview status reports loading, ready, out-of-date, compilation-failure, and runtime-error states.

- Use **Reload preview** to restart the current compiled page from clean state.
- Use **Open in tab** when you need a full browser tab instead of the sandboxed Studio frame.
- Open **Runtime** for console output, uncaught exceptions, rejected promises, and LYNX runtime errors.
- Open **Diagnostics** for compiler errors and warnings.
- A compile error replaces the preview with an error page. Studio will not download an older successful build as if it matched broken source.
- If Blob URLs are unavailable, Studio falls back to `srcdoc` and records a runtime warning.
- Download Studio and open it in a normal browser. The application attachment preview does not execute JavaScript.

The preview has no network dependency. LYNX event code is still executable JavaScript-compatible code, so only run source you trust.

## Plugins

LYNX 0.3 introduces trusted compiler plugins. A plugin can add lowercase element aliases, CSS, runtime JavaScript, custom action statements, and an optional AST transform. Plugins are JavaScript code and must be treated as fully trusted.

Activate a loaded plugin in source:

```lynx
use "lynx-toolkit"
```

Command-line use:

```bash
node bin/lynx-cli.js build examples/plugin-toolkit.lynx \
  --plugin plugins/lynx-toolkit.js -o plugin-demo.html
```

Compiler API:

```js
const LYNX = require("./compiler/lynx.js");
const toolkit = require("./plugins/lynx-toolkit.js");
LYNX.registerPlugin(toolkit);
const html = LYNX.compile(source);
```

The included `lynx-toolkit` plugin provides `panel`, `badge`, and `toolbar` aliases plus `toast expression` and `copy expression` actions. LYNX Studio registers this built-in plugin automatically, so choose **Plugin Toolkit** from the examples menu to try it.

A plugin object has this shape:

```js
module.exports = {
  name: "my-plugin",
  version: "1.0.0",
  aliases: { panel: { tag: "section", classes: ["panel"] } },
  styles: ".panel { padding: 1rem; }",
  runtime: "const MyPluginRuntime = {};",
  actions: {
    hello({ argument }) { return `alert(${argument})`; }
  },
  transformDocument(ast, api) { /* optional trusted AST transform */ }
};
```

Plugins must not silently change unrelated syntax, depend on network access by default, or bypass LYNX escaping. Every plugin feature should include tests and documentation.

## Current limitations

- Rerendering replaces the LYNX root rather than using a virtual DOM or fine-grained updates.
- Components have one default slot; named slots and local component state are not implemented.
- Components are compile-time reusable blocks, not browser Custom Elements.
- Recursive components are not supported.
- There is no module/import system, router, server rendering, source map, package manager, static type checker, or test runner for application code.
- Multiline expression literals and inline comments are not supported.
- CSS nesting and common at-rules are supported, but LYNX still does not provide a complete standards-level CSS parser or semantic validator.
- Focus and text selection are preserved for bound fields when possible, but rerendering can reset other temporary DOM state.
- Event and binding sites remain stable across ordinary conditional rerenders. Reordering items inside unkeyed loops can still transfer DOM identity because keyed reconciliation is not implemented.

## Suggested next releases

Potential 0.3 work includes modules/imports, named slots, component-local state, source maps, TypeScript-style checking, incremental DOM updates, accessibility linting, scoped component styles, async actions, fetch helpers, routing, application tests, and a language-server extension.

## License

MIT. See `LICENSE`.

## 0.2.5 chess and handoff update

The chess example enforces legal movement and king safety, check/checkmate, stalemate, castling, en passant, selectable promotion, resignation, draw agreement, current-position repetition and move-count draw claims, common dead positions, and SAN-style history. Tournament-only procedures such as clocks, touch-move, arbiter penalties, and score-sheet administration are outside this browser example. The board-state implementation was checked against the official FIDE Laws of Chess effective 1 January 2023. Formal pre-move claims, clocks, touch-move procedure, score sheets, and arbiter administration remain outside this local hot-seat example.

The project also includes `LUNA-DEVELOPMENT-HANDOFF.md` for another AI developer and `CODE-HELP-GUIDE.md` as a compact coding reference.
