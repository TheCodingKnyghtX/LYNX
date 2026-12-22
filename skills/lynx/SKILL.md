---
name: lynx
description: Write, fix and explain LYNX (.lynx) web pages. Use for new pages, compiler errors (LNX codes), components, state, events and styles in LYNX.
license: MIT
---

# Writing LYNX

LYNX is an indentation-based language that compiles one `.lynx` file into one standalone HTML page with its own CSS and JavaScript. It is not HTML, JSX, YAML, Python or Pug, so don't write those and call it LYNX. Expressions and action lines are JavaScript, so JavaScript knowledge carries over there and nowhere else.

Paths here start at the root of the LYNX repository. Read `CODE-HELP-GUIDE.md` once (about 800 words). Search `LANGUAGE-GUIDE.md` and `SPEC.md` by heading when you need detail, and don't read them whole. This page adds what those leave you to find out.

## The loop

1. Write the whole page in one `.lynx` file.
2. Run `node bin/lynx-cli.js check app.lynx`. It takes well under a second, so run it after each edit. Add `--json` to read the diagnostics as data.
3. Each error gives a stable code, `line:column` and usually a `hint`. Fix the first error, then run `check` again, since later errors often follow from it. Look the code up in [references/errors.md](references/errors.md), then in `docs/diagnostics.md`, if the hint is not enough.
4. Run `node bin/lynx-cli.js format app.lynx --write` to normalize indentation.
5. Run `node bin/lynx-cli.js build app.lynx -o app.html` and open the page in a browser to check behavior. `check` proves the file compiles, not that the page does what was asked.

You are done when `check` exits with 0, warnings are fixed or explained, and the built page behaves as asked. Never get a pass by deleting the feature that was asked for. If something can't be done in LYNX today, say so and name the limit (see "What LYNX does not have").

## A whole page

```lynx
page "Reading list"
lang "en"

state books = [{ title: "Dune", done: false }, { title: "Emma", done: true }]
state draft = ""
computed left = books.filter(book => !book.done).length

action addBook(title):
  books = [...books, { title: title, done: false }]
  clear draft

component Shelf(heading):
  section.shelf:
    h2: "{heading}"
    slot:

styles:
  body:
    margin: 0
    padding: 2rem
    font-family: system-ui, sans-serif
  .shelf:
    padding: 1rem
    border-radius: .8rem
    background: #f1f5f9
  .done:
    text-decoration: line-through

view:
  main:
    title: "Reading list"
    text: "{left} still to read"
    form:
      on submit.prevent:
        if (draft) addBook(draft)
      field:
        @aria-label: "Book title"
        @placeholder: "Add a book"
        bind value.trim: draft
      button: "Add"
        @type: "submit"
    Shelf:
      prop heading: "My books"
      if books.length === 0:
        text: "Nothing here yet."
      each book, i in books:
        row:
          span: "{book.title}"
            @class: {book.done ? "done" : ""}
          button: "{book.done ? 'Undo' : 'Done'}"
            on click:
              books = books.map((b, n) => n === i ? { ...b, done: !b.done } : b)
```

## The shapes to remember

- **Top level** (never indented): `page`, `lang`, `use`, `state name = value`, `computed name = value`, `action name(a, b):`, `component Name(prop, other = default):`, `styles:`, `ready:`, `view:`. Exactly one non-empty `view:`.
- **Aliases** are short names for HTML tags: `box` is `div`, `row`, `column` and `stack` are a `div` with a layout class, `title` is `h1`, `subtitle` is `h2`, `text` is `p`, `link` is `a`, `image` is `img` and `field` is `input`. Any other lowercase name is used as the HTML tag.
- **A view line** is one of: `element: "text"`, `element.class#id:` with a block, `if cond:` / `else if cond:` / `else:`, `each item, index in list:`, `Component:`, `slot:`.
- **Attributes start with `@`**: `@href: "/docs"`, `@disabled: {busy}`. Without the `@`, `href: "/docs"` is read as an element and builds `<href>/docs</href>` with no error.
- **Events are blocks**: `on click:` on its own line, with the action lines indented below it. `on click: increment count` on one line is `LNX309`.
- **Text is quoted**, and `{expression}` inside quotes inserts an escaped value. `{{name}}` is not a template tag: it shows the value inside literal braces.
- **Actions**: one statement per line. Use the built-in words (`set`, `toggle`, `increment … by`, `append … to`, `remove … from`, `clear`, `show`, `log`, `go`, `dispatch … with`) or a plain JavaScript statement such as `items = items.filter(x => x.ok)`. Replace arrays and objects with new ones rather than calling `push`, so the change is obvious.
- **Components** take data only through `prop name: value` lines beneath the use, where the value is quoted text or `{expression}`. Put events and attributes on an element inside the component or in its slot content. Inside `each item in list:`, slot content can use `item`, so a per-item button usually goes in the slot.
- **Loop names** can't be `event`, `window` or other names the browser already uses (`LNX528`). On an events page, write `each item in events:`.
- **Styles** are CSS with indentation instead of braces: `selector:` then indented `property: value` lines. `&:hover:` nests under its parent, and a nested `h2:` under `.card:` means `.card h2`.
- **Comments** are full lines that start with `//`. A `//` after code on the same line breaks that line.

## Traps that compile without an error

| You write | What happens | Write instead |
|---|---|---|
| `href: "/x"`, `class: "card"` | Becomes an `<href>` or `<class>` element | `@href: "/x"`, or the shorthand `box.card:` |
| `text:` inside `span`, `button` or `label` | `LNX530`: `text` is a `<p>`, and these elements can only hold inline content | Give the element its own text: `button: "Save"`, `span.badge: "{label}"`, with attributes indented below |
| `"Hi {{name}}"` | Shows `Hi {Avery}` | `"Hi {name}"` |
| `state` changed in a `WebSocket` message, a third-party library callback or `addEventListener` | The page does not rerender. Event handlers, actions, `ready:`, and `setTimeout`, `setInterval`, `requestAnimationFrame` and `fetch` callbacks do. | Have the callback dispatch an event, and change state in a LYNX handler. |
| Reordering a list rendered by `each` | Event and binding identity can move between items, since loops are not keyed | Keep order stable where you can. Filtering shifts items too, and focus on a button or bound field inside the loop can land on a different item afterwards. An `@id` does not fix that, because focus follows the binding or event position first. |
| `state` inside a component | There is none. All state is global to the page. | Pass values in as props |

Loading data after start-up:

```lynx
page "Load data"
state items = []
state status = "Loading…"

ready:
  fetch("/items.json").then(response => response.json()).then(data => { items = data; status = "Loaded" }).catch(() => { status = "Could not load" })

view:
  main:
    text: "{status}"
    each item in items:
      text: "{item}"
```

State changed in `setTimeout`, `setInterval`, `requestAnimationFrame` and `fetch` callbacks rerenders the page, including after `await` inside an `async` function. `await` is not allowed directly in action lines (`LNX602`).

## Never

- Don't write raw HTML (`<div>`), JSX, `{% %}` or `{{ }}` templates, or semicolon-and-brace CSS.
- Don't set HTML from data. `bind innerHTML:` is `LNX529` and `@onclick: {…}` is `LNX526`, on purpose. Show data with `text: "{value}"`.
- Don't invent syntax. Imports and modules, named slots, component state, keyed loops, routing, multi-line expressions and end-of-line comments don't exist yet. Check `SPEC.md` before using a construct you have not seen in the docs.
- Don't add `use "plugin"` unless the plugin is passed with `--plugin FILE` (or is `lynx-toolkit` in Studio). A missing plugin is `LNX701`.
- Don't claim a page is secure because it compiles. LYNX source is trusted code, and the compiler has not had a security audit.

## What LYNX does not have

Say so plainly when asked for these, and offer the closest thing that works: no imports or modules (planned for 0.5.0), routing, server rendering, component-local state, lifecycle hooks other than `ready:`, keyed loops, source maps, a test runner for apps, or an async rerender. The current list is under "Current limitations" in `LANGUAGE-GUIDE.md`.
