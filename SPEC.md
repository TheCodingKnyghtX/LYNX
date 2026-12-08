# LYNX 0.3.0 Language Specification

This document defines the implemented LYNX 0.3.0 prototype. `README.md` is the tutorial; this file is the compact implementation reference.

## Lexical rules

- Source is UTF-8 text.
- Newlines are normalized to LF.
- Tabs in indentation are errors.
- Blank lines and full-line `//` comments are ignored by the parser.
- Blocks are determined by increasing indentation.
- Identifiers follow JavaScript identifier-like ASCII syntax: `[A-Za-z_$][\w$]*`.
- Component names begin with an uppercase ASCII letter.

## Document grammar

```text
document        := top-level-declaration+
top-level       := page | lang | use | state | computed | action | component | styles | ready | view
page            := "page" string
lang            := "lang" string
use             := "use" string
state           := "state" identifier "=" expression
computed        := "computed" identifier "=" expression
action          := "action" identifier "(" parameters? ")" ":" action-block
component       := "component" ComponentName "(" component-parameters? ")" ":" view-block
styles          := "styles:" style-block
ready           := "ready:" action-block
view            := "view:" view-block
```

Exactly one non-empty `view:` block is required. One `ready:` block is permitted. Multiple `styles:` blocks are merged.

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

Element children may include elements, components, conditions, loops, attributes, bindings, and events.

## Selectors

```text
selector := tag ("#" id)? ("." class)*
```

`box`, `row`, `column`, `stack`, `text`, `title`, `subtitle`, `link`, `image`, and `field` are aliases. Other lowercase names compile as HTML tag names.

## Attributes and props

```text
attribute := "@" attribute-name ":" value
prop      := "prop" identifier ":" value
value     := "{" expression "}" | quoted-or-plain-text
```

Attributes belong to HTML elements. Props belong to component uses. Quoted text supports `{expression}` interpolation.

## Components

```text
component-parameter := identifier ("=" expression)?
component-parameters := component-parameter ("," component-parameter)*
```

Parameters without defaults are required. A component has one default slot. Content in a component use other than props fills that slot. Recursive component cycles are errors.

## Bindings

```text
binding := "bind" (property ("." binding-modifier)*)? ":" state-identifier
binding-modifier := "trim" | "number" | "lazy"
```

Omitted property is `auto`, selecting `checked` for checkbox/radio inputs and `value` otherwise. Bindings must target mutable state.

## Events

```text
event := "on" (("window" | "document") whitespace)? event-name event-modifier* ":" action-block
event-modifier := ".prevent" | ".stop" | ".once" | ".capture" | ".passive" |
                  ".self" | keyboard-filter | modifier-key | mouse-filter |
                  ".debounce(" integer ")" | ".throttle(" integer ")"
```

`.passive.prevent` is invalid. Key-only filters require keyboard events. `.left` and `.right` mean arrow keys on keyboard events and mouse buttons on click/mouse-button/pointer-button events; `.middle` is mouse-only. Duplicate modifiers and multiple timing modifiers are errors. Global window/document listeners are removed before a rerender and reattached after it.

## Actions

Action blocks accept JavaScript-compatible statements and the built-in action forms documented in `README.md`. Compiler statement checks validate syntax but do not type-check names or browser API usage.

## Expressions

Expressions use JavaScript-compatible expression syntax. They are used in state initialization, computed values, component defaults, conditions, loops, interpolation, dynamic attributes, and dynamic props.

Text interpolation is escaped with `__esc`. Attribute values are escaped with `__attr`. Expression syntax is checked with the JavaScript parser available in the host runtime.

## Rendering

- State declarations become mutable lexical variables.
- Computed declarations are recalculated at the start of every render.
- The view compiles to a template string assigned to the LYNX root.
- Event and binding metadata are collected while the template evaluates and attached after insertion. Persistent event/binding state uses source-site identities plus render occurrences rather than temporary array indexes.
- State-changing event handlers queue a microtask rerender.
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

A diagnostic can include severity, code, message, line, column, end column, and hint.

## Plugin extension model

`use "plugin-name"` activates a plugin already supplied to the compiler or registry. Plugins may contribute aliases, stylesheet text, runtime declarations, action compilers, and a trusted `transformDocument` hook. Missing plugins are `LNX701`; malformed plugins and conflicts use `LNX700`-`LNX707`. Plugin JavaScript executes with compiler/runtime authority and is not sandboxed.
