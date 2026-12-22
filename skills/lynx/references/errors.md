# Errors and what to write

Search this page for the code, or for a few plain words of the message. The most common come first. `docs/diagnostics.md` explains every code with a broken and a fixed example; this page covers the ones a newcomer to LYNX hits, keyed by what the message says.

| Code | Seen | Cause | Write |
|---|---|---|---|
| `LNX309` | `Could not understand view line “<div>…”` | HTML tags in the view | `box: "Hello"`, or any lowercase tag name: `div: "Hello"` |
| `LNX309` | `Could not understand view line “on click: increment c”` | The event and its action on one line | `on click:` on its own line, then `increment c` indented below it |
| `LNX309` | `Could not understand view line “each item of items:”` | `of` from JavaScript | `each item in items:` |
| `LNX105` | `Unknown top-level declaration “state count: 0”` | A colon instead of `=` | `state count = 0` |
| `LNX105` | `Unknown top-level declaration “let …”` or `“function …”` | JavaScript declarations at the top level | `state` for data, `computed` for derived values, `action name(a):` for functions |
| `LNX105` | `Unknown top-level declaration “component card(…)”` | A lowercase component name | `component Card(…):` |
| `LNX601` | `Invalid initial value for state count: Unexpected token '}'` | A `// comment` after code on the same line | Move the comment to its own line |
| `LNX601` | `Invalid condition: Unexpected token '>'` | Braces around an `if` condition | `if count > 1:` (no braces) |
| `LNX102` | `Top-level declarations cannot be indented` on the line after `state x = [` | An expression split over lines | Keep each `state`, `computed` and action line on one line, however long |
| `LNX602` | `Invalid code in click event: Unexpected token '='` | `set count += 1` | `increment count`, or `set count = count + 1` |
| `LNX602` | `await is only valid in async functions` | `await` in an action line | `fetch(url).then(r => r.json()).then(...)`, and see "Loading data after start-up" in `SKILL.md` |
| `LNX202` | `A style selector must end with a colon` | CSS braces, such as `body { margin: 0; }` | `body:`, then `margin: 0` indented below it |
| `LNX101` | `Tabs are not allowed for indentation` | Tab characters | Two spaces per level. `format --write` fixes the rest. |
| `LNX106` | `A LYNX file needs a non-empty view: block` | No `view:` | Add `view:` with at least one element |
| `LNX503` | `else: must immediately follow if: or else if:` | Another line between `if` and `else`, or a different indentation | Put `else:` straight after the `if` block, at the same indentation |
| `LNX510` | `Component Card requires prop “t”` | A prop with no default was not passed | `prop t: "value"` beneath `Card:` |
| `LNX508` | Unknown prop | A prop name the component doesn't declare | Add it to `component Card(t, newProp):`, or fix the spelling |
| `LNX519` | `Attributes, bindings, and events cannot be attached directly to component Card` | `on click:` or `@class` under a component use | Put it on an element inside the component, or inside the slot content |
| `LNX512` | `Cannot bind to unknown or read-only value` | `bind` to a `computed`, a prop or a missing name | Bind to a `state` |
| `LNX529` | `bind innerHTML: is not supported` | Binding an HTML property | `text: "{value}"` to show data, `bind value:` for inputs |
| `LNX526` | `@onclick cannot use a dynamic value` | An event-handler attribute | `on click:` with an action block |
| `LNX525` | `box: (<div>) ends up inside text: (<p>)` | A block inside `text:`, `title:`, `p` or `h1`–`h6` | Make it a sibling, or change the outer `text:` to `box:` |
| `LNX530` | `text: (<p>) ends up inside button: (<button>)` | A `text:` or other block inside `button`, `span`, `label` or `strong` | Put the words on the element's line: `button: "Save"` |
| `LNX517` | Text or children inside a void element | Children under `field:`, `image:`, `br` | Use attributes only, and put labels beside the element |
| `LNX528` | `Loop variable “event” is reserved` | A loop name that LYNX or the browser already uses | Another name: `each club in events:` |
| `LNX402` | `Invalid action parameter “n = 1”` | A default value in an action | `action add(n):`, and pass the value at each call |
| `LNX701` | Plugin not registered | `use "name"` without the plugin | Pass `--plugin FILE`, or remove the `use` line |
| `LNX999` | Unexpected internal error | A compiler bug, not your code | Reduce the file to the smallest one that still fails, and report it |

## Warnings

| Code | Cause | Write |
|---|---|---|
| `LNXW01` | Trailing spaces | Run `format --write` |
| `LNXW02` | No `page` title | `page "Your title"` at the top |
| `LNXW03` | A fixed `javascript:` or `vbscript:` URL | A real URL, or an `on click:` block |
| `LNXW05` | A misspelled element such as `buton:` | The real element name, or a custom element with a dash |

## Two examples

A block inside a paragraph:

```lynx-error LNX525
view:
  text:
    box: "Hello"
```

The fix:

```lynx
view:
  box:
    box: "Hello"
```

An event on a component use:

```lynx-error LNX519
component Card(t):
  article: "{t}"

view:
  Card:
    prop t: "Hi"
    on click:
      log "clicked"
```

The fix:

```lynx
component Card(t):
  article: "{t}"
    slot:

view:
  Card:
    prop t: "Hi"
    button: "Open"
      on click:
        log "clicked"
```
