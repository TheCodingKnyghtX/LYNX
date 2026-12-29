# LYNX Language Guide

This guide teaches the LYNX language as implemented in the current 0.3 prototype. Read `README.md` first for an overview, use `CODE-HELP-GUIDE.md` as a quick reference while you code, and see `SPEC.md` for the compact grammar and the full list of diagnostic codes.

> LYNX source is executable application code. Expressions and actions run as JavaScript in the browser, so only compile and run source you trust.

## Start in one minute

### LYNX Studio

1. Open `playground.html` in Chrome, Edge, or Firefox.
2. Choose an example or write code in the editor.
3. Select **Run** or press **Ctrl/Cmd+Enter**.
4. Review compiler diagnostics and the live preview.
5. Select **Download HTML** to export a standalone webpage.
6. Select **Save .lynx** to keep the editable source.

While you type, Studio suggests what fits at the cursor, such as elements, events after `on`, and your own state names inside `{ }`. On a computer, use the arrow keys and Enter or Tab to insert one, Esc to close the list, and Ctrl+Space (Option+Esc on a Mac, where macOS keeps Ctrl+Space) to open it. On a phone, tap a suggestion in the strip above the keyboard. Enter keeps your indentation and indents one more level after a line ending in `:`. When an error says "Did you mean …?", the **Fix** button in Diagnostics makes the change.

Studio is self-contained and works offline. It can keep several files open at once, one per tab, and remembers your open tabs in this browser after a reload (see [Files and tabs](#files-and-tabs)).

### Command line

A recent Node.js release is required. No package installation is needed inside the project checkout.

```bash
node bin/lynx-cli.js build examples/component-dashboard.lynx -o dashboard.html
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
| --- | --- |
| `page` | Browser-tab title |
| `lang` | Document language |
| `use` | Activate a trusted plugin (see Plugins below) |
| `state` | Mutable reactive data |
| `computed` | Read-only value recalculated during rendering |
| `action` | Reusable behavior |
| `component` | Reusable view block with props and a slot |
| `styles:` | CSS-like rules |
| `ready:` | Behavior that runs once after the initial render |
| `view:` | Required page structure |

Declarations can appear in any top-level order. Defining data, actions, components, and styles before the view is usually easiest to read. A file needs exactly one non-empty `view:` block, and allows at most one `ready:` block. Several `styles:` blocks are merged.

## Indentation

LYNX uses indentation instead of closing tags or braces. A line ending in `:` owns the more-indented lines beneath it.

```lynx
view:
  section.card:
    h2: "Heading"
    text: "This paragraph belongs to the section."
```

Use spaces, not tabs. Tabs in indentation are an error (`LNX101`). The formatter uses two spaces per level.

## Comments

A line whose first non-space characters are `//` is ignored:

```lynx declarations
// This is a comment.
state count = 0
```

Comments at the end of a line of code are not supported.

## Page metadata

```lynx declarations
page "Inventory dashboard"
lang "en"
```

`page`, `lang`, and `use` also accept a colon after the keyword, so `page: "Inventory dashboard"` means the same thing. The form without a colon is the recommended style.

If `page` is omitted, LYNX uses `LYNX App` and reports warning `LNXW02`. If `lang` is omitted, the document language is `en`.

## State

State is mutable data that survives rerenders:

```lynx declarations
state count = 0
state signedIn = false
state user = { name: "Avery", role: "Editor" }
state tasks = ["Design", "Build", "Test"]
```

Initial values are JavaScript-compatible expressions. Changing state inside an event causes the view to rerender.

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

```lynx view
text: "Hello, {user.name}. You have {tasks.length} tasks."
```

Interpolated text is HTML-escaped by default, so ordinary values are never interpreted as markup.

Expressions use JavaScript-compatible syntax:

```lynx view
text: "{count + 1}"
text: "{signedIn ? 'Sign out' : 'Sign in'}"
text: "{tasks.filter(task => task.done).length} complete"
```

The compiler checks expression syntax and reports the source line if an expression cannot be parsed (`LNX601`). An expression must fit on one line. It can contain braces inside strings and objects, such as `{'}'}` or `{ {low: 1, high: 3}[level] }`.

To show a curly brace as text, put a backslash before it:

```lynx view
text: "Write \{name\} to insert a value."
```

This shows `Write {name} to insert a value.` An empty `{}` is also shown as-is.

## Elements

Use standard HTML element names in lowercase:

```lynx
view:
  main:
    section:
      h1: "Heading"
      p: "Paragraph"
      button: "Save"
```

An element can have inline text after the colon, an indented block of children, or both.

Friendly aliases are also available:

| LYNX alias | HTML output |
| --- | --- |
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

Elements that cannot have content in HTML, such as `image`, `field`, `img`, `input`, and `br`, cannot have text or child elements (`LNX517`). They can still have attributes, bindings, and events.

### IDs and classes

Element names accept CSS-like shorthand:

```lynx view
section#account.card.featured:
  title: "Account"
```

This produces a `section` with ID `account` and classes `card featured`. An element can declare only one ID.

## Attributes

Prefix HTML attributes with `@`:

```lynx view
link: "Documentation"
  @href: "/docs"
  @target: "_blank"
  @rel: "noreferrer"
```

Use `{expression}` when the whole attribute is dynamic:

```lynx view
button: "Save"
  @disabled: {saving || !formValid}
  @class: {saving ? "button busy" : "button"}
  @aria-label: {saving ? "Saving" : "Save changes"}
```

Dynamic attribute values are escaped. An attribute whose value is `false`, `null`, or `undefined` is left out; `true` writes the attribute with no value.

Dynamic `class` attributes can be strings, arrays, or objects. They merge with shorthand classes such as `.card`:

```lynx view
button:
  @class: {["button", active && "active"]}
button:
  @class: {{ active: active, disabled: disabled }}
```

Dynamic `style` attributes can use an object. Property names in camelCase become CSS names:

```lynx view
text:
  @style: {{ color: textColor, fontSize: size + "px" }}
```

Each attribute can be declared once per element.

## Conditional rendering

```lynx view
if score >= 90:
  text: "Excellent"
else if score >= 70:
  text: "Passing"
else:
  text: "Keep practicing"
```

`else if` and `else` must immediately follow the preceding branch at the same indentation.

## Loops

```lynx view
each task, taskIndex in tasks:
  article.task:
    text: "{taskIndex + 1}. {task.title}"
```

The index name is optional and defaults to `index`:

```lynx view
each user in users:
  text: "{index}: {user.name}"
```

Arrays and other iterable values are supported. Plain objects loop over `[key, value]` entries. `null` and `undefined` produce no items.

## Components

Components are reusable view blocks. Component names must begin with a capital letter.

```lynx declarations
component Badge(label, tone = "neutral"):
  span: "{label}"
    @class: {"badge " + tone}
```

Use the component in the view by supplying props:

```lynx
component Badge(label, tone = "neutral"):
  span: "{label}"
    @class: {"badge " + tone}

view:
  Badge:
    prop label: "Ready"
    prop tone: "success"
```

Required props have no default value. The compiler reports a missing (`LNX510`) or unknown (`LNX508`) prop. A default value can refer to earlier props.

Attributes, bindings, and events cannot be attached directly to a component use (`LNX519`). Put them on an HTML element inside the component or inside the slot content.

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

Everything inside a component use other than `prop` lines fills the slot. Inline text, as in `Panel: "Hello"`, also fills the slot.

Components can use other components. Direct or indirect recursive component cycles are rejected (`LNX518`).

## Named actions

Define reusable behavior at the top level:

```lynx declarations
action addTask(label):
  tasks = [...tasks, { title: label, done: false }]

action reset():
  set count = 0
  clear message
```

Call actions from events like normal functions:

```lynx view
button: "Add task"
  on click:
    addTask("New task")
```

Actions accept comma-separated parameter names. Default parameter values are not supported in actions.

## Built-in action statements

Event, action, and `ready:` blocks accept these readable shortcuts. Each shortcut must be written on its own line.

| LYNX action | Effect |
| --- | --- |
| `set value = expression` | Assign a value |
| `toggle value` | Toggle a Boolean |
| `increment value` | Add one |
| `increment value by amount` | Add an amount |
| `decrement value` | Subtract one |
| `decrement value by amount` | Subtract an amount |
| `append item to items` | Replace `items` with a new array that ends with `item` |
| `remove index from items` | Replace `items` with a new array without the item at `index` |
| `clear value` | Set an array to `[]`, otherwise set it to `""` |
| `show message` | Display `alert(message)` |
| `log value` | Write to the browser console |
| `go url` | Navigate to a URL |
| `dispatch name with detail` | Dispatch a bubbling custom event |
| `prevent` | Call `event.preventDefault()` |
| `stop` | Call `event.stopPropagation()` |

A line that is not a built-in action is treated as a JavaScript-compatible statement:

```lynx action
items = items.filter(item => item.active)
user.profile.name = event.target.value
```

Plugins can add more action words. See `PLUGIN-GUIDE.md`.

## Browser events

Attach an event beneath an element:

```lynx view
button: "Save"
  on click:
    set saved = true
```

Any DOM event name can be used, including `click`, `dblclick`, `input`, `change`, `submit`, `focus`, `blur`, `keydown`, `keyup`, `pointerdown`, `pointermove`, `pointerup`, `dragstart`, `drop`, `contextmenu`, `animationend`, and `transitionend`.

The current browser event is available as `event`.

For an element keyboard event, the element needs keyboard focus. Use an input, a button reached with Tab, or an element with `@tabindex: 0`.

### Event modifiers

Append modifiers with periods:

```lynx view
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
- Keyboard keys: `.enter`, `.escape` (or `.esc`), `.space`, `.tab`, `.up`, `.down`, `.left`, `.right`, `.delete`, `.backspace`
- Modifier keys: `.ctrl`, `.shift`, `.alt`, `.meta`
- Mouse buttons: `.left`, `.middle`, `.right`
- Timing: `.debounce(milliseconds)`, `.throttle(milliseconds)`, from 0 to 60000

`.left` and `.right` depend on the event type: they mean the arrow keys on `keydown`, `keyup`, and `keypress`, and mouse buttons on `click`, `dblclick`, `auxclick`, `contextmenu`, `mousedown`, `mouseup`, `pointerdown`, and `pointerup`. `.middle` is mouse-only. Key filters such as `.enter` need a keyboard event.

These combinations are errors: `.passive` with `.prevent`, `.debounce` with `.throttle`, and the same modifier twice.

### Window and document events

Global listeners are removed and reattached safely when the view rerenders:

```lynx view
main:
  on window resize.throttle(100):
    set width = window.innerWidth
  on document keydown.escape:
    set menuOpen = false
```

In LYNX Studio, click inside the preview or select **Focus preview** before testing document or window keyboard listeners.

### Custom events

Dispatch a bubbling event:

```lynx view
button:
  on click:
    dispatch "profile-saved" with user
```

Listen on an ancestor:

```lynx view
section:
  on profile-saved:
    log event.detail
```

## Input binding

Two-way binding keeps an input property synchronized with mutable state.

Automatic property selection uses `checked` for checkboxes and radio buttons, and `value` otherwise:

```lynx input-view
field:
  @type: "text"
  bind: name
```

Explicit property:

```lynx input-view
field:
  @type: "checkbox"
  bind checked: accepted
```

Binding modifiers:

```lynx input-view
field:
  bind value.trim: username
field:
  bind value.number: age
field:
  bind value.lazy: searchQuery
field:
  bind value.trim.lazy: email
```

- `.trim` removes surrounding whitespace before updating state.
- `.number` converts non-empty values to numbers and empty values to `null`.
- `.lazy` updates on `change` instead of every `input` event.

Bindings must target `state`. Computed values and component props are read-only. An element can have only one `bind` line. A focused bound field keeps its focus and text selection when the view rerenders.

## CSS-like styles

Styles use normal CSS properties with indentation instead of braces and semicolons:

```lynx declarations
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

Common at-rules are supported:

```lynx declarations
styles:
  @media (max-width: 600px):
    .grid:
      grid-template-columns: 1fr
```

At-rules such as `@font-face` can hold declarations directly. LYNX is not a complete CSS parser, so complex keyframes and unusual at-rule layouts may need care.

## Ready block

`ready:` runs once after the first render:

```lynx declarations
ready:
  log "Application started"
  set startedAt = Date.now()
```

Use it for startup behavior. Browser APIs are available. If `ready:` changes state, the view rerenders. There is no matching teardown block yet.

### Loading data and timers

State changed inside a `setTimeout`, `setInterval`, `requestAnimationFrame` or `fetch` callback also rerenders the view, so loading data works the way you would expect:

```lynx
page "Load data"
state users = []
state status = "Loading…"

ready:
  fetch("https://example.com/users.json").then(response => response.json()).then(data => { users = data; status = "Loaded" }).catch(() => { status = "Could not load users" })

view:
  main:
    text: "{status}"
    each user in users:
      text: "{user.name}"
```

`await` is not allowed directly in `ready:` or action lines (`LNX602`), but it works inside an `async` function you call there. For other callbacks, such as a `WebSocket` message, dispatch an event and change state in an `on document name:` handler.

## Error handling and diagnostics

Compiler errors include:

- A stable error code such as `LNX303`
- The line and column
- The source line with a caret marking the location
- A practical hint when available

For example, combining `.passive` and `.prevent` on the same event fails:

```lynx-error LNX303
page "Scroll example"
view:
  main:
    on scroll.passive.prevent:
      log "Scrolling"
```

The CLI reports:

```text
app.lynx:4:5 - LNX303 An event cannot be both passive and prevent its default action.
     4 |     on scroll.passive.prevent:
       |     ^
  hint: Remove either .passive or .prevent.
```

Studio shows diagnostics in a dedicated panel. Selecting a diagnostic moves the editor cursor to the relevant line.

Generated applications include a runtime error boundary. An uncaught render or event error is logged and shown in a visible error panel instead of silently stopping the application.

`SPEC.md` lists every diagnostic code.

## Compiler API

Use the compiler from Node.js:

```js
const LYNX = require("./compiler/lynx.js");

const html = LYNX.compile(source);
const result = LYNX.compileDetailed(source, { includeAst: true });
const validation = LYNX.validate(source);
const formatted = LYNX.format(source);
```

| API | Result |
| --- | --- |
| `compile(source, options)` | Standalone HTML string, or throws `LynxError` |
| `compileDetailed(source, options)` | `{ html, warnings, plugins, ast?, version }` |
| `validate(source, options)` | `{ ok, diagnostics, version }` |
| `format(source, indentSize?)` | Formatted LYNX source |
| `registerPlugin(plugin)` | Registers a trusted plugin |
| `unregisterPlugin(name)` | Removes a registered plugin |
| `listPlugins()` | Names, versions, and descriptions of registered plugins |
| `version` | Compiler version |
| `LynxError` | Structured compiler error class |

`LynxError` includes `code`, `line`, `column`, `hint`, `format(filename)`, and `toDiagnostic()`. The AST returned by `includeAst` is internal and may change between versions.

## Command-line reference

```text
lynx build input.lynx [-o output.html] [--no-generator] [--plugin FILE]
lynx check input.lynx [--json] [--plugin FILE]
lynx format input.lynx [--write]
lynx --help
lynx --version
```

From a project checkout, run these as `node bin/lynx-cli.js ...`. `build` is the default command, so `lynx input.lynx` also builds.

Options:

- `-o`, `--output`: output filename (build only)
- `--json`: machine-readable diagnostics
- `--no-generator`: omit the generator meta tag (build only)
- `--write`: overwrite the source file (format only)
- `--plugin FILE`: load a trusted JavaScript plugin; can be repeated

## LYNX Studio features

- Offline, self-contained compiler
- Several `.lynx` files open at once in tabs, kept after a reload
- Open several files at once, save one or all, or download them all as a ZIP
- Download compiled HTML
- Live preview with manual **Run** and Auto-run
- Desktop, tablet, and mobile preview sizes
- Generated HTML viewer
- Diagnostics panel with line navigation
- Runtime panel for console output and errors
- Source formatter
- Example library and snippet insertion
- Embedded offline documentation with search

Keyboard shortcuts:

- **Ctrl/Cmd+Enter:** compile and run
- **Ctrl/Cmd+S:** save the file in the current tab
- **Ctrl/Cmd+Shift+F:** format source
- **Tab / Shift+Tab:** indent or unindent selected lines
- **F1:** open the documentation

### Files and tabs

Each open file has a tab above the editor. The preview always shows the tab you're on, and each file is its own page: one file can't use another yet (imports arrive with modules in 0.5.0).

- **New** or **+** opens a new file in its own tab. Choosing an example opens it in a tab too, or switches to it if it's already open.
- **Open** can pick several files at once. Each one gets a tab. If a tab with the same name is already open, the file replaces it, and Studio asks first when that tab has changes.
- Double-click a tab, or click the file name above the editor, to rename the file. Names end in `.lynx`, can't contain folders, and two tabs can't share a name, so Studio adds a number when a name is taken.
- A dot after a name means the file has changes you haven't saved to a file yet. × closes a tab, and Studio asks first when the file has such changes.
- **Save .lynx** (Ctrl/Cmd+S) downloads the current file. **Save all** downloads each file that has a dot. Your browser may ask once whether Studio can download several files. **ZIP** downloads every open file together as `lynx-files.zip`. All three clear the dots of the files they download.

Your open tabs, their text and the cursor position are kept in this browser (in IndexedDB) and come back after a reload or when you reopen Studio. That copy belongs to this browser on this device: clearing site data removes it, and a private window forgets it when closed, so save files you want to keep. If the browser refuses storage, the status bar says so. Studio 0.3 kept one recovery copy in local storage; the first time the tabbed Studio starts, that copy becomes your first tab. Two Studio windows open at once share the same tabs, and the last one to change something wins.

### Preview and troubleshooting

Studio compiles the editor contents into a fresh sandboxed preview document whenever **Run** is selected or Auto-run completes. The preview status reports loading, ready, out-of-date, compile-failure, and runtime-error states.

- Use **Reload preview** to restart the current page from a clean state.
- Use **Open in tab** when you need a full browser tab instead of the sandboxed Studio frame.
- Open **Runtime** for console output, uncaught exceptions, rejected promises, and LYNX runtime errors.
- Open **Diagnostics** for compiler errors and warnings.
- A compile error replaces the preview with an error page. Studio will not download an older successful build as if it matched broken source.
- If Blob URLs are unavailable, Studio falls back to `srcdoc` and records a runtime warning.

The preview has no network dependency, but LYNX event code is still executable, so only run source you trust.

## Plugins

Plugins are trusted JavaScript extensions. A plugin can add lowercase element aliases, CSS, runtime JavaScript, custom action statements, and an optional AST transform.

Activate a loaded plugin in source:

```lynx declarations
use "lynx-toolkit"
```

The plugin must also be supplied to the compiler: with `--plugin FILE` on the command line, with `LYNX.registerPlugin(plugin)`, or through compile options. LYNX Studio registers the included `lynx-toolkit` plugin automatically; choose **Plugin Toolkit** from the examples menu to try it.

Plugins are not sandboxed, signed, or verified. See `PLUGIN-GUIDE.md` for the plugin contract.

## Security model

LYNX source is executable application source, not passive markup.

- Only compile and run trusted LYNX source and plugins.
- Expressions and action statements can use browser JavaScript APIs.
- Interpolated text and dynamic attributes are escaped, but trusted source can still deliberately execute code or navigate.
- Studio does not send source to a server, but a generated application may use network APIs if its source does.
- The compiler has not received a production security audit.
- Apply a suitable Content Security Policy and normal web security review before production use.

## Current limitations

- Rerendering replaces the LYNX root rather than patching individual nodes.
- Reordering items in loops can move event or binding identity between items, because loops are not keyed.
- Components have one default slot and share the application's global state; named slots, component-local state, and lifecycle hooks are not implemented.
- Components are compile-time reusable blocks, not browser Custom Elements.
- Recursive components are not supported.
- There is no module/import system, router, server rendering, source map, package manager, static type checker, or test runner for application code.
- Multi-line expressions and end-of-line comments are not supported.
- CSS nesting and common at-rules are supported, but LYNX does not provide a complete standards-level CSS parser or validator.
- Focus and text selection are preserved for bound fields. A focused button or other control with an `on` event or an `@id` keeps focus too. Rerendering can reset other temporary DOM state.
