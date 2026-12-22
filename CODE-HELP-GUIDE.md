# LYNX 0.3.2 Code Help Guide

This is the quick coding reference. Read `LANGUAGE-GUIDE.md` for the full tutorial and `SPEC.md` for the compact language specification and diagnostic codes.

## Minimal page

```lynx
page "My application"
lang "en"

state message = "Hello"

styles:
  body:
    font-family: system-ui, sans-serif
    padding: 2rem

view:
  main:
    title: "{message}"
```

LYNX uses spaces and indentation. Use two spaces per level. Tabs are rejected.

`page`, `lang`, and `use` also accept an optional colon (`page: "My application"`); the form without a colon is recommended.

## Top-level declarations

```lynx
page "Browser title"
lang "en"
state count = 0
computed doubled = count * 2
action add(amount):
  increment count by amount
component Card(title, tone = "normal"):
  article:
    @class: {"card " + tone}
    h2: "{title}"
    slot:
styles:
  body:
    margin: 0
ready:
  log "mounted"
view:
  Card:
    prop title: "Hello"
```

## Elements and text

```lynx
view:
  section#intro.card:
    h1: "Normal HTML works"
    text: "text is an alias for p"
    row:
      button.primary: "Save"
      link: "Help"
        @href: "/help"
```

Aliases include `box`, `row`, `column`, `stack`, `title`, `subtitle`, `text`, `link`, `image`, and `field`.

## Expressions and interpolation

Use `{expression}` inside text or quoted attributes:

```lynx view
text: "Hello, {user.name}. Total: {items.length}."
button:
  @class: {active ? "active" : "inactive"}
  @disabled: {saving || items.length === 0}
```

Expressions use JavaScript-compatible syntax. Keep source trusted because event and state expressions execute as JavaScript.

## State and computed values

```lynx declarations
state count = 0
state items = ["one", "two"]
computed total = items.length
computed label = count === 1 ? "click" : "clicks"
```

`state` is mutable. `computed` is recalculated during rendering and cannot be a binding target.

## Conditions and loops

```lynx view
if signedIn:
  text: "Welcome"
else if loading:
  text: "Loading"
else:
  text: "Sign in"

each item, itemIndex in items:
  text: "{itemIndex + 1}. {item}"
```

## Components, props, and slots

```lynx
component Card(title, tone = "blue"):
  article:
    @class: {"card " + tone}
    h2: "{title}"
    slot:

view:
  Card:
    prop title: "Profile"
    prop tone: "green"
    text: "This becomes slot content."
```

Component names must begin with an uppercase letter. Required props have no default. Each component has one default slot.

## Actions

```lynx declarations
action addItem(label):
  append label to items

action reset():
  clear items
  set count = 0
```

Built-ins:

- `set value = expression`
- `toggle value`
- `increment value` or `increment value by amount`
- `decrement value` or `decrement value by amount`
- `append expression to array`
- `remove index from array`
- `clear value`
- `show expression`
- `log expression`
- `go expression`
- `dispatch name with detail`
- `prevent` and `stop`

A valid one-line JavaScript statement can also be used.

## Events

```lynx view
button:
  on click.prevent:
    increment count

field:
  on keydown.enter.prevent:
    save()

main:
  on window resize.throttle(100):
    set width = window.innerWidth
  on document keydown.escape:
    set open = false
```

Modifiers include `.prevent`, `.stop`, `.once`, `.capture`, `.passive`, `.self`, `.ctrl`, `.shift`, `.alt`, `.meta`, mouse buttons, key filters, `.debounce(ms)`, and `.throttle(ms)`.

## Binding

```lynx input-view
field:
  bind value.trim: name
field:
  @type: "number"
  bind value.number: age
field:
  @type: "checkbox"
  bind checked: accepted
```

Modifiers: `.trim`, `.number`, and `.lazy`.

## Styling

```lynx declarations
styles:
  .card:
    padding: 1rem
    border-radius: .75rem
    &:hover:
      transform: translateY(-2px)
  @media (max-width: 700px):
    .grid:
      grid-template-columns: 1fr
```

Styles are CSS-like but indentation replaces braces and semicolons. Complex at-rules remain an experimental area.

## Debugging checklist

1. Use two spaces, not tabs.
2. Ensure every block header ends with `:`.
3. Put `@attributes`, `prop`, `bind`, and `on` beneath the correct element.
4. Capitalize component names.
5. Bind only to mutable `state`.
6. Check braces, quotes, parentheses, and commas in expressions.
7. In Studio, inspect **Diagnostics**, **Runtime**, and generated **HTML**.
8. Use **Open in tab** when iframe behavior differs from a standalone page.
9. Run `node bin/lynx-cli.js check app.lynx` for line-numbered compiler errors.
10. Add a regression test before fixing a compiler or runtime bug.

## CLI

```bash
node bin/lynx-cli.js build app.lynx -o app.html
node bin/lynx-cli.js check app.lynx
node bin/lynx-cli.js format app.lynx --write
npm test
npm run check:examples
npm run build:examples
npm run build:studio
```

`build` is the default command, so `node bin/lynx-cli.js app.lynx` also builds.

## Directional event filters

```lynx view
button:
  on keydown.left:
    log "Left Arrow"

button:
  on click.left:
    log "Left mouse button"
```

`.left` and `.right` follow the event type. Keyboard events mean arrow keys; click and mouse/pointer button events mean physical mouse buttons. `.middle` is mouse-only.

## Studio suggestions and fixes

| Where you are | Studio suggests |
| --- | --- |
| Start of a top-level line | `page`, `state`, `action`, `component`, `styles:`, `view:` … |
| Start of a view line | elements, aliases, your components, `if`, `each`, `on`, `bind`, `@` |
| After `on ` / `on click.` | event names / modifiers |
| After `bind ` / `bind value.` / `bind value: ` | `value`, `checked` / `trim`, `number`, `lazy` / state names |
| After `@` / `prop ` / `element.` | attributes / the component's props / classes from `styles:` |
| Inside `{ }`, `if`, and `on` blocks | state, computed, action, loop and parameter names |
| Inside `styles:` | selectors, CSS properties, common values |

Computer: arrow keys, Enter or Tab to insert, Esc to close, Ctrl+Space or Option/Alt+Esc to open (macOS keeps Ctrl+Space for switching input sources). Phone: tap a chip above the keyboard. A **Fix** button appears in Diagnostics when an error or warning says "Did you mean …?".

## Rebuilding Studio

After changing the compiler, examples, or any embedded documentation, run:

```bash
npm run build:studio
```

## Plugins

```lynx
use "lynx-toolkit"

view:
  panel:
    badge: "Ready"
    button: "Notify"
      on click:
        toast "Hello from a plugin"
```

Load trusted plugins with `--plugin FILE` or `LYNX.registerPlugin(plugin)`.
