# LYNX 0.3.1 Language Specification

This document defines the implemented LYNX 0.3.1 prototype. `README.md` is the overview, `LANGUAGE-GUIDE.md` is the tutorial, and this file is the compact implementation reference.

## Lexical rules

- Source is UTF-8 text.
- Newlines are normalized to LF.
- Tabs in indentation are errors. Tabs elsewhere in a line are kept.
- U+2028 and U+2029 (invisible line separators) are errors anywhere in a line.
- Blocks can be nested at most 200 levels deep.
- Blank lines and full-line `//` comments (lines whose first non-space characters are `//`) are ignored by the parser. End-of-line comments are not supported.
- Blocks are determined by increasing indentation.
- Identifiers follow JavaScript identifier-like ASCII syntax: `[A-Za-z_$][\w$]*`.
- Component names begin with an uppercase ASCII letter.

## Document grammar

```text
document        := top-level-declaration+
top-level       := page | lang | use | state | computed | action | component | styles | ready | view
page            := "page" ":"? string
lang            := "lang" ":"? string
use             := "use" ":"? string
state           := "state" identifier "=" expression
computed        := "computed" identifier "=" expression
action          := "action" identifier "(" parameters? ")" ":" action-block
component       := "component" ComponentName "(" component-parameters? ")" ":" view-block
styles          := "styles:" style-block
ready           := "ready:" action-block
view            := "view:" view-block
```

Exactly one non-empty `view:` block is required. One `ready:` block is permitted. Multiple `styles:` blocks are merged. Top-level declarations can appear in any order and cannot be indented. `page`, `lang`, and `use` accept an optional colon after the keyword, so `page "Title"` and `page: "Title"` are equivalent; the form without a colon is canonical. `page` and `lang` can each appear once; when omitted, the title is `LYNX App` (with warning `LNXW02`) and the language is `en`.

`use` names must be lowercase kebab-case (`[a-z][a-z0-9-]*`) and can each appear once. Action parameters are plain names without defaults. Each declaration and parameter must be on one line; multi-line expressions are not supported.

## View nodes

```text
view-node       := element | component-use | if | else-if | else | each | slot
if              := "if" expression ":" view-block
else-if         := "else if" expression ":" view-block
else            := "else:" view-block
each            := "each" identifier ("," identifier)? "in" expression ":" view-block
element         := selector (":" inline-text)? child-block?
component-use   := ComponentName ":" component-child-block
slot            := "slot" | "slot:"
```

Element children may include elements, components, conditions, loops, attributes, bindings, and events. An element may have inline text, a child block, or both. `p`, `h1`–`h6` and aliases that produce them (`text`, `title`, `subtitle`) can contain only inline elements. A block element among their descendants (any element the HTML parser moves out of a paragraph, for example `div`, `p`, `section`, `ul`, `li`, `dd`, `dt` or `table`, directly, inside inline elements such as `span`, through `if` or `each`, through a component whose content is block-level, or passed into a component slot that sits inside a paragraph) is `LNX525`, because browsers would move it out of the paragraph or heading. Inline elements that may only hold inline content (`button`, `span`, `label`, `strong`, `em`, `b`, `i`, `small`, `code`, `abbr`, `cite`, `q`, `sub`, `sup`, `mark`, `s`, `u`, `time`, `kbd`, `var`, `samp`, `dfn`, `data`, `output`, `bdi`, `bdo`) follow the same rule, checked the same way: a block element among their descendants is `LNX530`. `a` (`link`) is not on that list, because HTML lets a link wrap block content. Void HTML elements (`area`, `base`, `br`, `col`, `embed`, `hr`, `img`, `input`, `link`, `meta`, `param`, `source`, `track`, `wbr`, and aliases that produce them) cannot have text or element children.

`each` iterates arrays and other iterables. Plain objects iterate their `[key, value]` entries, and `null` or `undefined` produce no items. When the index name is omitted, it is `index`. `else if` and `else` must immediately follow an `if` or `else if` at the same indentation.

## Selectors

```text
selector := tag ("#" id)? ("." class)*
```

Built-in aliases:

| Alias | Output |
| --- | --- |
| `box` | `div` |
| `row` | `div` with class `lynx-row` |
| `column` | `div` with class `lynx-column` |
| `stack` | `div` with class `lynx-stack` |
| `title` | `h1` |
| `subtitle` | `h2` |
| `text` | `p` |
| `link` | `a` |
| `image` | `img` |
| `field` | `input` |

Other lowercase names compile as HTML tag names. Active plugins can add aliases; a plugin alias cannot reuse a built-in alias or another active plugin's alias. An element can declare at most one `#id`, and cannot combine a shorthand ID with `@id`. Shorthand classes, alias classes, and a dynamic `@class` value are merged without duplicates.

## Attributes and props

```text
attribute := "@" attribute-name ":" value
prop      := "prop" identifier ":" value
value     := "{" expression "}" | quoted-or-plain-text
```

Attributes belong to HTML elements. Props belong to component uses. Quoted text supports `{expression}` interpolation. Each attribute name may appear once per element.

Attributes whose names start with `on` followed by a letter (event handlers) and `@srcdoc` cannot use a dynamic value (`{expression}` or text with `{interpolation}`), because the browser would run the value as code or HTML (`LNX526`). Use `on event:` blocks instead. In URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`, `poster`, `cite`, `data`, `background`, `manifest`, `codebase`), a dynamic value that is a `javascript:` or `vbscript:` URL is replaced with `about:blank#blocked` at runtime, and a warning is logged. Browsers ignore case, control characters and spaces in the scheme, so the check does too. Fixed URL text is not changed, but a fixed `javascript:` or `vbscript:` URL gets warning `LNXW03`. In a dynamic `style` object, an entry is dropped when its key is not a CSS property name (a letter followed by letters, digits, `-` or `_`, optionally starting with `-`; or a custom property: `--` followed by letters, digits, `-` or `_`) or its value contains `;`, `{` or `}`. In quoted `@style` text, an interpolated value containing `;`, `{` or `}` becomes empty, so `@style: "color: {c}"` can only set that one property. A whole-string expression such as `@style: {s}` is used as written, so build styles from data with the object form or interpolation. Values can still use `url(...)`, which loads that URL. A dynamic attribute value of `false`, `null`, or `undefined` omits the attribute; `true` writes it without a value. A dynamic `class` value may be a string, array, or object of class names to Booleans. A dynamic `style` value may be an object whose camelCase keys become CSS property names.

## Components

```text
component-parameter := identifier ("=" expression)?
component-parameters := component-parameter ("," component-parameter)*
```

Parameters without defaults are required. Defaults are evaluated in component scope and can refer to earlier parameters. A component has one default slot. Content in a component use other than props, including inline text, fills that slot. Attributes, bindings, and events cannot be attached directly to a component use. Recursive component cycles are errors.

## Bindings

```text
binding := "bind" (bind-property ("." binding-modifier)*)? ":" state-identifier
bind-property := "value" | "checked" | "auto"
binding-modifier := "trim" | "number" | "lazy"
```

Any other property (`innerHTML`, `href`, `srcdoc`, …) is `LNX529`, because assigning data to it would bypass the HTML escaping and URL checks; use `@attribute: {value}` instead. Omitted property is `auto`, selecting `checked` for checkbox/radio inputs and `value` otherwise. Bindings must target mutable state. An element can have one binding, and each binding modifier may appear once. `.trim` trims string values, `.number` converts non-empty values to numbers and empty values to `null`, and `.lazy` updates on `change` instead of `input`. Checkbox, radio, and `select` bindings update on `change`.

## Events

```text
event := "on" (("window" | "document") whitespace)? event-name event-modifier* ":" action-block
event-modifier := ".prevent" | ".stop" | ".once" | ".capture" | ".passive" |
                  ".self" | keyboard-filter | modifier-key | mouse-filter |
                  ".debounce(" integer ")" | ".throttle(" integer ")"
```

Keyboard filters are `.enter`, `.escape` (alias `.esc`), `.space`, `.tab`, `.up`, `.down`, `.left`, `.right`, `.delete`, and `.backspace`. Modifier-key filters are `.ctrl`, `.shift`, `.alt`, and `.meta`. Mouse filters are `.left`, `.middle`, and `.right`. Timing values range from 0 to 60000 milliseconds. `.passive.prevent` is invalid. Key-only filters require keyboard events. `.left` and `.right` mean arrow keys on keyboard events and mouse buttons on click/mouse-button/pointer-button events; `.middle` is mouse-only. Duplicate modifiers and multiple timing modifiers are errors. Global window/document listeners are removed before a rerender and reattached after it.

## Actions

Action blocks (`action`, `on`, and `ready:`) are compiled line by line. Each line is matched, in order, against active plugin action words, then these built-in forms:

| Form | Compiles to |
| --- | --- |
| `set target = expression` | `target = expression` |
| `toggle target` | `target = !(target)` |
| `increment target` / `increment target by amount` | `target += (amount)`, default 1 |
| `decrement target` / `decrement target by amount` | `target -= (amount)`, default 1 |
| `append expression to name` | `name = [...name, expression]` |
| `remove index from name` | `name` without the item at `index` |
| `clear name` | `[]` if `name` is an array, otherwise `""` |
| `show expression` | `alert(expression)` |
| `log expression` | `console.log(expression)` |
| `go expression` | `window.location.href = expression`, with `javascript:` and `vbscript:` URLs replaced by `about:blank#blocked` |
| `dispatch name with detail` | Bubbling `CustomEvent` from the current event target, or the LYNX root |
| `prevent` | `preventDefault()` on the current event, when cancelable |
| `stop` | `stopPropagation()` on the current event |

Any other line is a JavaScript-compatible statement. In event handlers, the current event is available as `event`. Compiler statement checks validate syntax but do not type-check names or browser API usage. The `ready:` block runs once after the initial render and then schedules a render.

## Expressions

Expressions use JavaScript-compatible expression syntax. They are used in state initialization, computed values, component defaults, conditions, loops, interpolation, dynamic attributes, and dynamic props.

In quoted text, `{expression}` inserts a value. `\{` and `\}` are literal braces, and an empty `{}` is literal text. Text with no `\{` or `\}` is first read as in 0.3 (each brace-free `{...}` is a value and other braces are literal), so `{{name}}` shows the value inside literal braces. See RFC 0002. Braces inside the expression's strings, template literals and object literals don't end the expression. A `}` with no matching `{` is `LNX514`. Text interpolation is escaped with `__esc`. Attribute values are escaped with `__attr`. Expression syntax is checked with the JavaScript parser available in the host runtime.

## Rendering

- State declarations become mutable lexical variables.
- Computed declarations are recalculated at the start of every render.
- The view compiles to a template string assigned to the LYNX root.
- Event and binding metadata are collected while the template evaluates and attached after insertion. Persistent event/binding state uses source-site identities plus render occurrences rather than temporary array indexes.
- After a rerender, focus returns to the same logical control: a bound field (with its text selection), else the element with the same event site and occurrence, else the element with the same `id`.
- State-changing event handlers queue a microtask rerender.
- Inside LYNX code, `setTimeout`, `setInterval`, `requestAnimationFrame` and `fetch` are wrapped so that each callback queues a rerender when it finishes, and again when a promise it returns settles. If an async timer callback rejects, the error goes to the runtime error boundary, since nothing else can catch it. A `fetch` result keeps this through `.then`, `.catch`, `.finally` and `await`, including the promises from `response.json()`, `text()`, `blob()`, `arrayBuffer()`, `formData()` and `bytes()`. These are still real promises (`instanceof Promise` holds). For other callbacks (a `WebSocket` message, a third-party library), dispatch an event and handle it with `on document name:`. These four names are reserved and cannot be declared (`LNX502`).
- Render and event errors are sent to the runtime error boundary.

## CSS generation

Style blocks compile to CSS rules. Declarations receive semicolons. Nested selectors containing `&` replace it with the parent selector; other nested selectors become descendants. At-rules wrap nested generated rules, and declaration at-rules such as `@font-face` preserve direct declarations.

## Diagnostics

Errors use codes in these ranges:

- `LNX0xx`: source/API/document errors
- `LNX1xx`: indentation and top-level parser errors
- `LNX2xx`: style parser errors
- `LNX3xx`: view and event parser errors
- `LNX4xx`: actions and declaration parameters
- `LNX5xx`: semantic validation
- `LNX6xx`: JavaScript-compatible expression/statement syntax
- `LNX7xx`: plugin loading, validation, conflicts, transforms, and generation
- `LNX9xx`: unexpected internal errors
- `LNXWxx`: warnings

A diagnostic can include severity, code, message, line, column, end column, and hint. Warnings collected before a fatal error are preserved.

When the hint is "Did you mean …?", the diagnostic also has a `fix` object, `{ line, column, find, replace }`: replace the whole word `find` at that line and column with `replace`. Editors use it for one-tap fixes. It appears for `LNX105`, `LNX302`, `LNX506`, `LNX508`, `LNX512`, `LNX513`, `LNX529`, `LNX602` and `LNXW05`, and only when one name is close enough. `LYNX.vocabulary()` returns the word lists an editor needs for autocomplete (top-level keywords, aliases, HTML elements, event modifiers, bind properties and modifiers, built-in actions).

[`docs/diagnostics.md`](docs/diagnostics.md) explains every code with a broken and a fixed example. `LYNX.diagnosticUrl(code)` returns the link to a code's entry (or `null` for anything that isn't a LYNX code), and the CLI prints it on a `help:` line under each error and warning.

### Diagnostic codes

| Code | Meaning |
| --- | --- |
| `LNX000` | A `LynxError` created without a specific code |
| `LNX001` | Source is not text |
| `LNX002` | The file is empty |
| `LNX101` | Tab in indentation |
| `LNX102` | Indented top-level declaration |
| `LNX103` | More than one `ready:` block |
| `LNX104` | More than one `view:` block |
| `LNX105` | Unknown top-level declaration |
| `LNX106` | Missing or empty `view:` block |
| `LNX107` | A block header has no indented block |
| `LNX108` | More than one `page` declaration |
| `LNX109` | More than one `lang` declaration |
| `LNX110` | Blocks nested more than 200 levels deep |
| `LNX111` | Invisible Unicode line separator (U+2028 or U+2029) in a line |
| `LNX201` | Unexpected indentation between style selectors |
| `LNX202` | Style selector without a trailing colon |
| `LNX203` | Unexpected indentation inside a style rule |
| `LNX204` | Malformed style declaration |
| `LNX301` | Unexpected indentation in the view |
| `LNX302` | Unknown event modifier, or missing event name |
| `LNX303` | `.passive` combined with `.prevent` |
| `LNX304` | Repeated event modifier, debounce, or throttle |
| `LNX305` | Debounce combined with throttle |
| `LNX306` | Event timing above 60000 milliseconds |
| `LNX307` | Key or mouse filter used with an incompatible event |
| `LNX308` | More than one `#id` on an element |
| `LNX309` | Unrecognized view line |
| `LNX401` | Empty action block |
| `LNX402` | Invalid action parameter |
| `LNX403` | Invalid component parameter |
| `LNX501` | Duplicate declaration |
| `LNX502` | Reserved declaration name |
| `LNX503` | `else:` without a preceding `if` or `else if` |
| `LNX504` | `else if` without a preceding `if` or `else if` |
| `LNX505` | `slot` outside a component |
| `LNX506` | Unknown component |
| `LNX507` | `prop` outside a component use |
| `LNX508` | Unknown prop |
| `LNX509` | Repeated prop |
| `LNX510` | Missing required prop |
| `LNX511` | More than one binding on an element |
| `LNX512` | Binding to an unknown or read-only value |
| `LNX513` | Unknown binding modifier |
| `LNX514` | Unbalanced braces in an interpolated value |
| `LNX515` | Branch without a preceding `if` (generation stage) |
| `LNX516` | Attribute, binding, event, or prop outside an element |
| `LNX517` | Text or children inside a void element |
| `LNX518` | Recursive component cycle |
| `LNX519` | Attribute, binding, or event attached directly to a component use |
| `LNX520` | Duplicate parameter |
| `LNX521` | Reserved parameter name |
| `LNX522` | Repeated binding modifier |
| `LNX523` | Repeated attribute |
| `LNX524` | ID declared by both shorthand and `@id` |
| `LNX525` | Block element inside `text:`, `title:`, `subtitle:`, `p` or `h1`–`h6` |
| `LNX526` | Dynamic value on an event-handler attribute (`@on…`) or `@srcdoc` |
| `LNX527` | Components used inside components more than 200 levels deep |
| `LNX528` | Reserved name (such as `event`, `window`, a JavaScript keyword, or a name starting with `__`) used as an `each` loop variable |
| `LNX529` | `bind` uses a property other than `value`, `checked` or `auto` |
| `LNX530` | Block element inside an inline-only element such as `button`, `span` or `label` |
| `LNX601` | Invalid expression |
| `LNX602` | Invalid statement code |
| `LNX603` | Generated runtime JavaScript is invalid |
| `LNX700` | Malformed plugin or invalid plugin name |
| `LNX701` | Plugin not registered or not available |
| `LNX702` | Invalid plugin alias |
| `LNX703` | Invalid plugin action |
| `LNX704` | Plugin `transformDocument` failed |
| `LNX705` | Plugin used more than once |
| `LNX706` | Plugin alias conflict |
| `LNX707` | Plugin action compiler failed |
| `LNX999` | Unexpected internal error |
| `LNXW01` | Warning: trailing whitespace |
| `LNXW02` | Warning: no `page` title declared |
| `LNXW03` | Warning: a fixed URL attribute uses a `javascript:` or `vbscript:` URL |
| `LNXW05` | Warning (`LNXW04` is reserved for the RFC 0001 module warning): a lowercase view element name that isn't an HTML element, SVG element or alias |

## Plugin extension model

`use "plugin-name"` activates a plugin already supplied to the compiler or registry. Plugins may contribute aliases, stylesheet text, runtime declarations, action compilers, and a trusted `transformDocument` hook. Missing plugins are `LNX701`; malformed plugins, repeated `use`, conflicts, and plugin failures use the other `LNX700`-`LNX707` codes listed above. Plugin aliases apply to elements in the view and in components. The AST passed to `transformDocument` is internal and may change between versions. Plugin JavaScript executes with compiler/runtime authority and is not sandboxed.
