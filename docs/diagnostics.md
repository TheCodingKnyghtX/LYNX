# LYNX error and warning codes

Every message from LYNX has a code, like `LNX301`. Find it on this page to see what it means and how to fix it. Each entry has a short broken example and the fixed version. A test checks that every broken example really gives its code and every fixed one compiles.

Codes starting with `LNXW` are warnings: the page still works, but something is worth fixing. The others are errors, and the page doesn't compile until they're fixed.

| Range | Area |
|---|---|
| `LNX0xx` | The file as a whole |
| `LNX1xx` | Page structure and indentation |
| `LNX2xx` | `styles:` |
| `LNX3xx` | The view, events and modifiers |
| `LNX4xx` | Action and component parameters |
| `LNX5xx` | Names, components, props, bindings and content rules |
| `LNX6xx` | Expressions and statements |
| `LNX7xx` | Plugins |
| `LNX999` | A bug inside LYNX |
| `LNXWxx` | Warnings |

## LNX000

**An error without a specific code.** Something inside LYNX reported a problem without its own code. This shouldn't happen. Please report it with the code that caused it.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX001

**The source isn't text.** A program passed something other than text to `LYNX.compile()`. This only happens when calling the compiler from JavaScript. Pass the file's contents as a string.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX002

**The file is empty.** The file has no code at all. Every LYNX page needs at least a `view:` block with one element.

Broken:

```lynx broken

```

Fixed:

```lynx fixed
page "Hello"
view:
  text: "Hello"
```

## LNX101

**A tab in the indentation.** LYNX uses spaces for indentation, two per level. Tabs look the same but mean something different, so they aren't allowed.

Broken:

```lynx broken
page "Tabs"
view:
	text: "Hello"
```

Fixed:

```lynx fixed
page "Tabs"
view:
  text: "Hello"
```

## LNX102

**An indented top-level line.** Lines like `state`, `action`, `component` and `view:` must start at the left edge. An indented one looks like it belongs inside the line above.

Broken:

```lynx broken
page "Counter"
  state count = 0
view:
  text: "{count}"
```

Fixed:

```lynx fixed
page "Counter"
state count = 0
view:
  text: "{count}"
```

## LNX103

**More than one `ready:` block.** A page can have only one `ready:` block, which runs once when the page loads. Put all the start-up steps in it.

Broken:

```lynx broken
page "Start"
ready:
  log "one"
ready:
  log "two"
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Start"
ready:
  log "one"
  log "two"
view:
  text: "Hello"
```

## LNX104

**More than one `view:` block.** A page has one `view:` block. Put everything the page shows under it.

Broken:

```lynx broken
page "Two views"
view:
  text: "Top"
view:
  text: "Bottom"
```

Fixed:

```lynx fixed
page "Two views"
view:
  text: "Top"
  text: "Bottom"
```

## LNX105

**An unknown top-level line.** At the left edge, a line must start with `page`, `lang`, `use`, `state`, `computed`, `action`, `component`, `styles:`, `ready:` or `view:`. Check the spelling.

Broken:

```lynx broken
page "Typo"
stat count = 0
view:
  text: "{count}"
```

Fixed:

```lynx fixed
page "Typo"
state count = 0
view:
  text: "{count}"
```

## LNX106

**Missing or empty `view:` block.** Every page needs a `view:` block with at least one element, or there is nothing to show.

Broken:

```lynx broken
page "Nothing"
state count = 0
```

Fixed:

```lynx fixed
page "Nothing"
state count = 0
view:
  text: "{count}"
```

## LNX107

**A block header with nothing under it.** Lines ending in `:` (like `styles:`, `ready:` or `action save():`) start a block. The next line must be indented under them.

Broken:

```lynx broken
page "Empty block"
styles:
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Empty block"
styles:
  body:
    color: navy
view:
  text: "Hello"
```

## LNX108

**More than one `page` line.** The `page` line sets the browser tab title, so there can be only one.

Broken:

```lynx broken
page "Home"
page "About"
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Home"
view:
  text: "Hello"
```

## LNX109

**More than one `lang` line.** The `lang` line sets the page's language, so there can be only one.

Broken:

```lynx broken
page "Hello"
lang "en"
lang "fr"
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Hello"
lang "en"
view:
  text: "Hello"
```

## LNX110

**Blocks nested more than 200 levels deep.** Code nested this deep is almost always a mistake, and it would make the compiler slow. Move repeated structure into a component, or flatten it.

Broken: 201 nested `box:` lines (shortened here).

```lynx-generated LNX110
page "Deep"
view:
  box:
    box:
      box:
        ... (201 levels)
```

Fixed:

```lynx fixed
page "Deep"
view:
  box:
    box:
      text: "Much better"
```

## LNX111

**An invisible line-separator character.** The line contains U+2028 or U+2029, invisible characters that some editors and copy-paste insert. They break the generated JavaScript. Delete the character. To show one on purpose, write `{"\u2028"}`.

Broken: the text below contains an invisible U+2028 between `a` and `b`.

```lynx broken
page "Invisible"
view:
  text: "a b"
```

Fixed:

```lynx fixed
page "Invisible"
view:
  text: "a b"
```

## LNX201

**Extra indentation between style selectors.** Each selector in `styles:` (like `body:` or `.card:`) starts at the same indentation.

Broken:

```lynx broken
page "Styles"
styles:
  body:
    color: navy
   p:
    color: gray
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Styles"
styles:
  body:
    color: navy
  p:
    color: gray
view:
  text: "Hello"
```

## LNX202

**A style selector without a colon.** A selector line in `styles:` ends with `:`, like `body:`.

Broken:

```lynx broken
page "Styles"
styles:
  body
    color: navy
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Styles"
styles:
  body:
    color: navy
view:
  text: "Hello"
```

## LNX203

**Extra indentation inside a style rule.** The `property: value` lines under a selector all line up. A nested selector needs its own `selector:` line.

Broken:

```lynx broken
page "Styles"
styles:
  body:
    color: navy
        margin: 0
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Styles"
styles:
  body:
    color: navy
    margin: 0
view:
  text: "Hello"
```

## LNX204

**A malformed style line.** Style lines are written `property: value`, with a colon.

Broken:

```lynx broken
page "Styles"
styles:
  body:
    color navy
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Styles"
styles:
  body:
    color: navy
view:
  text: "Hello"
```

## LNX301

**Extra indentation in the view.** Children go exactly one level (two spaces) under their parent, and siblings line up with each other.

Broken:

```lynx broken
page "Indent"
view:
  box:
      text: "a"
    text: "b"
```

Fixed:

```lynx fixed
page "Indent"
view:
  box:
    text: "a"
    text: "b"
```

## LNX302

**An unknown event modifier.** After `on click.` you can use `prevent`, `stop`, `once`, `capture`, `passive`, `self`, key names like `enter`, mouse buttons like `left`, `debounce(ms)` or `throttle(ms)`. Check the spelling.

Broken:

```lynx broken
page "Modifiers"
view:
  button: "Save"
    on click.prevnt:
      log "saved"
```

Fixed:

```lynx fixed
page "Modifiers"
view:
  button: "Save"
    on click.prevent:
      log "saved"
```

## LNX303

**`.passive` together with `.prevent`.** A passive event promises the browser it won't cancel the default action, so it can't also use `.prevent`. Keep one.

Broken:

```lynx broken
page "Scroll"
view:
  box: "Scroll me"
    on wheel.passive.prevent:
      log "wheel"
```

Fixed:

```lynx fixed
page "Scroll"
view:
  box: "Scroll me"
    on wheel.passive:
      log "wheel"
```

## LNX304

**A repeated event modifier.** Each modifier can appear once. Two `.debounce` or `.throttle` timings are ambiguous.

Broken:

```lynx broken
page "Search"
view:
  button: "Go"
    on click.debounce(200).debounce(500):
      log "go"
```

Fixed:

```lynx fixed
page "Search"
view:
  button: "Go"
    on click.debounce(200):
      log "go"
```

## LNX305

**Debounce together with throttle.** `debounce` waits until clicks stop, and `throttle` runs at most once per interval. Pick the one you mean.

Broken:

```lynx broken
page "Search"
view:
  button: "Go"
    on click.debounce(200).throttle(500):
      log "go"
```

Fixed:

```lynx fixed
page "Search"
view:
  button: "Go"
    on click.throttle(500):
      log "go"
```

## LNX306

**An event delay over one minute.** `debounce` and `throttle` accept 0 to 60000 milliseconds.

Broken:

```lynx broken
page "Slow"
view:
  button: "Go"
    on click.debounce(90000):
      log "go"
```

Fixed:

```lynx fixed
page "Slow"
view:
  button: "Go"
    on click.debounce(1000):
      log "go"
```

## LNX307

**A key or mouse filter on the wrong event.** Key filters like `.enter` only work on keyboard events (`keydown`, `keyup`, `keypress`). Mouse button filters only work on mouse and pointer events.

Broken:

```lynx broken
page "Keys"
view:
  input:
    on click.enter:
      log "enter"
```

Fixed:

```lynx fixed
page "Keys"
view:
  input:
    on keydown.enter:
      log "enter"
```

## LNX308

**Two `#id`s on one element.** An element has one ID. Use `.class` for anything extra.

Broken:

```lynx broken
page "IDs"
view:
  box#main#page: "Hello"
```

Fixed:

```lynx fixed
page "IDs"
view:
  box#main.page: "Hello"
```

## LNX309

**A view line LYNX can't read.** Inside `view:`, a line is an element (`text: "Hi"`), a condition (`if ...:`), a loop (`each ... in ...:`), a component (`Card:`), an attribute (`@href: ...`), a `bind`, or an `on` event. Check for a missing colon or a typo.

Broken:

```lynx broken
page "Typo"
view:
  text "Hello"
```

Fixed:

```lynx fixed
page "Typo"
view:
  text: "Hello"
```

## LNX401

**An empty action block.** An action block needs at least one step. In practice LYNX reports `LNX107` first, so you shouldn't see this code. If you do, add a step under the block, and please report it.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX402

**A bad action parameter.** Action parameters are names separated by commas, like `action add(item, amount):`. A name starts with a letter, and parameters can't have default values.

Broken:

```lynx broken
page "Actions"
state total = 0
action add(1amount):
  total += 1amount
view:
  text: "{total}"
```

Fixed:

```lynx fixed
page "Actions"
state total = 0
action add(amount):
  total += amount
view:
  text: "{total}"
  button: "Add 5"
    on click:
      add(5)
```

## LNX403

**A bad component parameter.** Component parameters are names, optionally with a default: `component Card(title, color = "gray"):`. A name starts with a letter.

Broken:

```lynx broken
page "Cards"
component Card(1title):
  text: "{1title}"
view:
  Card:
    prop 1title: "Hi"
```

Fixed:

```lynx fixed
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
    prop title: "Hi"
```

## LNX501

**A name declared twice.** Each `state`, `computed`, `action` and `component` needs its own name.

Broken:

```lynx broken
page "Names"
state count = 0
state count = 1
view:
  text: "{count}"
```

Fixed:

```lynx fixed
page "Names"
state count = 0
state total = 1
view:
  text: "{count} of {total}"
```

## LNX502

**A reserved name.** Some names already mean something in the browser or in LYNX, such as `document`, `window`, `event`, `fetch`, `setTimeout`, JavaScript keywords like `class`, and names starting with `__`. Pick another name.

Broken:

```lynx broken
page "Names"
state document = "draft"
view:
  text: "{document}"
```

Fixed:

```lynx fixed
page "Names"
state draft = "draft"
view:
  text: "{draft}"
```

## LNX503

**`else:` without an `if`.** `else:` must come right after an `if ...:` or `else if ...:` block, at the same indentation.

Broken:

```lynx broken
page "Else"
state ok = true
view:
  text: "Hi"
  else:
    text: "No"
```

Fixed:

```lynx fixed
page "Else"
state ok = true
view:
  if ok:
    text: "Yes"
  else:
    text: "No"
```

## LNX504

**`else if` without an `if`.** `else if ...:` must come right after an `if ...:` or another `else if ...:`, at the same indentation.

Broken:

```lynx broken
page "Else"
state n = 1
view:
  text: "Hi"
  else if n > 0:
    text: "Positive"
```

Fixed:

```lynx fixed
page "Else"
state n = 1
view:
  if n < 0:
    text: "Negative"
  else if n > 0:
    text: "Positive"
```

## LNX505

**`slot:` outside a component.** `slot:` marks where a component puts the content you give it, so it only works inside a `component`.

Broken:

```lynx broken
page "Slots"
view:
  box:
    slot:
```

Fixed:

```lynx fixed
page "Slots"
component Panel():
  box:
    slot:
view:
  Panel:
    text: "Inside the panel"
```

## LNX506

**An unknown component.** A capitalized name like `Card:` means a component, and it must be declared with `component Card(...):` first. Check the spelling, or use a lowercase element name.

Broken:

```lynx broken
page "Cards"
view:
  Card:
    prop title: "Hi"
```

Fixed:

```lynx fixed
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
    prop title: "Hi"
```

## LNX507

**`prop` on an HTML element.** `prop` passes a value to a component. For an HTML element, use an attribute such as `@title:`.

Broken:

```lynx broken
page "Props"
view:
  box: "Hi"
    prop title: "Greeting"
```

Fixed:

```lynx fixed
page "Props"
view:
  box: "Hi"
    @title: "Greeting"
```

## LNX508

**A prop the component doesn't have.** Every `prop` must match one of the component's parameters. Check the spelling.

Broken:

```lynx broken
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
    prop titel: "Hi"
```

Fixed:

```lynx fixed
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
    prop title: "Hi"
```

## LNX509

**The same prop given twice.** Give each prop once.

Broken:

```lynx broken
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
    prop title: "Hi"
    prop title: "Hello"
```

Fixed:

```lynx fixed
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
    prop title: "Hello"
```

## LNX510

**A required prop is missing.** A component parameter without a default must be given with `prop`. Add it, or give the parameter a default in the component.

Broken:

```lynx broken
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
```

Fixed:

```lynx fixed
page "Cards"
component Card(title = "Untitled"):
  text: "{title}"
view:
  Card:
```

## LNX511

**Two `bind` lines on one element.** An element can be connected to one state value. Use a second element for the second value.

Broken:

```lynx broken
page "Form"
state first = ""
state last = ""
view:
  input:
    bind value: first
    bind value: last
```

Fixed:

```lynx fixed
page "Form"
state first = ""
state last = ""
view:
  input:
    bind value: first
  input:
    bind value: last
```

## LNX512

**`bind` to something that isn't state.** `bind` keeps a field and a `state` value in sync, so it needs a declared `state`. `computed` values and props can't be changed this way.

Broken:

```lynx broken
page "Form"
view:
  input:
    bind value: name
```

Fixed:

```lynx fixed
page "Form"
state name = ""
view:
  input:
    bind value: name
```

## LNX513

**An unknown `bind` modifier.** `bind value` accepts `.trim`, `.number` and `.lazy`.

Broken:

```lynx broken
page "Form"
state age = 0
view:
  input:
    bind value.numbr: age
```

Fixed:

```lynx fixed
page "Form"
state age = 0
view:
  input:
    bind value.number: age
```

## LNX514

**Unbalanced braces in text.** In quoted text, `{` starts a value and `}` ends it. To show a brace as text, write `\{` or `\}`.

Broken:

```lynx broken
page "Braces"
state name = "Ada"
view:
  text: "Hello {name"
```

Fixed:

```lynx fixed
page "Braces"
state name = "Ada"
view:
  text: "Hello {name}, write \{name\} to show a value"
```

## LNX515

**A branch without an `if` (late check).** A backup check for `else:` and `else if` without an `if`. LYNX reports `LNX503` or `LNX504` first, so you shouldn't see this code. If you do, fix the `else` the same way, and please report it.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX516

**An attribute, `bind` or event outside an element.** Lines like `@href:`, `bind value:`, `on click:` and `prop` belong under the element they apply to.

Broken:

```lynx broken
page "Loose"
view:
  @title: "Greeting"
  text: "Hi"
```

Fixed:

```lynx fixed
page "Loose"
view:
  text: "Hi"
    @title: "Greeting"
```

## LNX517

**Text or children inside an empty element.** Some HTML elements, like `img`, `input` and `hr`, can't hold text or other elements. Put the text next to them, or use `@alt:` for an image description.

Broken:

```lynx broken
page "Images"
view:
  img: "A cat"
    @src: "cat.png"
```

Fixed:

```lynx fixed
page "Images"
view:
  img:
    @src: "cat.png"
    @alt: "A cat"
```

## LNX518

**A component that uses itself.** A component can't contain itself, directly or through other components, because it would never end.

Broken:

```lynx broken
page "Loop"
component Loop():
  Loop:
view:
  Loop:
```

Fixed:

```lynx fixed
page "Loop"
component Item(name):
  text: "{name}"
view:
  each name in ["a", "b"]:
    Item:
      prop name: name
```

## LNX519

**An attribute, `bind` or event on a component.** A component use only takes `prop` lines and content. Put attributes and events on an HTML element inside the component.

Broken:

```lynx broken
page "Cards"
component Card(title):
  text: "{title}"
view:
  Card:
    prop title: "Hi"
    on click:
      log "clicked"
```

Fixed:

```lynx fixed
page "Cards"
component Card(title):
  button: "{title}"
    on click:
      log "clicked"
view:
  Card:
    prop title: "Hi"
```

## LNX520

**A parameter name used twice.** Each parameter of an action or component needs its own name.

Broken:

```lynx broken
page "Actions"
state total = 0
action add(amount, amount):
  total += amount
view:
  text: "{total}"
```

Fixed:

```lynx fixed
page "Actions"
state total = 0
action add(amount, times):
  total += amount * times
view:
  text: "{total}"
```

## LNX521

**A reserved parameter name.** Parameter names can't be names the browser or LYNX already use, such as `window`, `event` or `document`.

Broken:

```lynx broken
page "Actions"
state total = 0
action add(window):
  total += window
view:
  text: "{total}"
```

Fixed:

```lynx fixed
page "Actions"
state total = 0
action add(amount):
  total += amount
view:
  text: "{total}"
```

## LNX522

**A repeated `bind` modifier.** Each `bind` modifier can appear once.

Broken:

```lynx broken
page "Form"
state name = ""
view:
  input:
    bind value.trim.trim: name
```

Fixed:

```lynx fixed
page "Form"
state name = ""
view:
  input:
    bind value.trim: name
```

## LNX523

**The same attribute twice.** Give each attribute one value.

Broken:

```lynx broken
page "Attrs"
view:
  text: "Hi"
    @title: "One"
    @title: "Two"
```

Fixed:

```lynx fixed
page "Attrs"
view:
  text: "Hi"
    @title: "Two"
```

## LNX524

**An ID set two ways.** An element's ID can come from `#id` or from `@id:`, not both.

Broken:

```lynx broken
page "IDs"
view:
  box#main: "Hi"
    @id: "page"
```

Fixed:

```lynx fixed
page "IDs"
view:
  box#main: "Hi"
```

## LNX525

**A block element inside a text line.** `text:`, `title:`, `subtitle:`, `p` and `h1` to `h6` can only hold inline elements like `span:`, `link:` and `strong:`. A block like `box:` or another `text:` would be split out by the browser, so the page wouldn't match your code. Make it a sibling, or change the outer line to `box:`.

Broken:

```lynx broken
page "Text"
view:
  text: "Hello"
    text: "World"
```

Fixed:

```lynx fixed
page "Text"
view:
  text: "Hello"
  text: "World"
```

## LNX526

**Data in an event-handler attribute.** `@onclick:` and other `@on...` attributes, and `@srcdoc`, run their value as code or HTML, so they can't contain `{values}`. Use an `on click:` block instead.

Broken:

```lynx broken
page "Click"
state code = ""
view:
  button: "Run"
    @onclick: {code}
```

Fixed:

```lynx fixed
page "Click"
state count = 0
view:
  button: "Clicked {count} times"
    on click:
      count += 1
```

## LNX527

**Components nested more than 200 levels deep.** A chain of components inside components this long is almost always a mistake. Flatten the structure.

This needs over 200 components inside each other, so there's no short example.

## LNX528

**A reserved loop variable name.** The names in `each item in list:` can't be reserved names like `event` (which `on` blocks use), `window`, JavaScript keywords like `class`, or names starting with `__`.

Broken:

```lynx broken
page "Loop"
state events = ["Picnic", "Quiz"]
view:
  each event in events:
    text: "{event}"
```

Fixed:

```lynx fixed
page "Loop"
state events = ["Picnic", "Quiz"]
view:
  each item in events:
    text: "{item}"
```

## LNX529

**`bind` with an unsupported property.** `bind` only works with `value` (text fields and lists), `checked` (checkboxes), or no property. Other properties like `innerHTML` or `href` would skip LYNX's safety checks. Show data with `text: "{value}"`, or use an attribute like `@href: {link}`.

Broken:

```lynx broken
page "Bind"
state html = ""
view:
  box:
    bind innerHTML: html
```

Fixed:

```lynx fixed
page "Bind"
state message = ""
view:
  input:
    bind value: message
  text: "{message}"
```

## LNX530

**A block element inside an inline element.** `button:`, `span:`, `label:`, `strong:` and other inline elements can only hold inline content. A `text:` line is a paragraph (`<p>`), so inside a button it makes invalid HTML with odd spacing. Put the words on the element's own line, or use `span:`. `link:` is fine, because HTML lets a link wrap blocks.

Broken:

```lynx broken
page "Buttons"
state count = 0
view:
  button:
    on click:
      count += 1
    text: "Add one"
```

Fixed:

```lynx fixed
page "Buttons"
state count = 0
view:
  button: "Add one"
    on click:
      count += 1
```

## LNX601

**An expression that isn't valid.** A value in `{...}`, or after `state x =`, `computed x =`, `if` or `each ... in`, must be a valid JavaScript expression. Check for a missing bracket, quote or operator.

Broken:

```lynx broken
page "Math"
state total = (1 + 2
view:
  text: "{total}"
```

Fixed:

```lynx fixed
page "Math"
state total = (1 + 2)
view:
  text: "{total}"
```

## LNX602

**A statement that isn't valid.** A line inside an action, `ready:` or `on` block must be a built-in step (like `log` or `go`) or a valid JavaScript statement.

Broken:

```lynx broken
page "Count"
state count = 0
view:
  button: "Add"
    on click:
      count +=
```

Fixed:

```lynx fixed
page "Count"
state count = 0
view:
  button: "Add"
    on click:
      count += 1
```

## LNX603

**The generated JavaScript is invalid.** LYNX produced JavaScript that the browser can't run. Valid LYNX shouldn't cause this. Please report it with the code that caused it.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX700

**A bad plugin name or plugin object.** Plugin names are lowercase words joined by hyphens, like `lynx-toolkit`. A plugin passed from JavaScript must be an object with such a `name`.

Broken:

```lynx plugins=lynx-toolkit broken
page "Plugins"
use "Lynx Toolkit"
view:
  text: "Hello"
```

Fixed:

```lynx plugins=lynx-toolkit fixed
page "Plugins"
use "lynx-toolkit"
view:
  text: "Hello"
```

## LNX701

**A plugin that isn't available.** `use "name"` needs that plugin to be registered, passed in the compile options, or loaded with `--plugin` on the command line. Check the spelling.

Broken:

```lynx plugins=lynx-toolkit broken
page "Plugins"
use "lynx-tolkit"
view:
  text: "Hello"
```

Fixed:

```lynx plugins=lynx-toolkit fixed
page "Plugins"
use "lynx-toolkit"
view:
  text: "Hello"
```

## LNX702

**A plugin with a bad alias.** An alias name starts with a lowercase letter and uses letters, digits, `-` or `_`, and each alias names a lowercase HTML tag. This is a problem in the plugin's code. Fix the plugin or ask its author.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX703

**A plugin with a bad action.** A plugin action name starts with a lowercase letter and uses letters, digits, `-` or `_`, and each action is a function. This is a problem in the plugin's code. Fix the plugin or ask its author.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX704

**A plugin's transform failed.** The plugin threw an error while changing the page. This is a problem in the plugin's code. The message includes the plugin's own error.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX705

**The same plugin used twice.** Each `use` line names a different plugin.

Broken:

```lynx plugins=lynx-toolkit broken
page "Plugins"
use "lynx-toolkit"
use "lynx-toolkit"
view:
  text: "Hello"
```

Fixed:

```lynx plugins=lynx-toolkit fixed
page "Plugins"
use "lynx-toolkit"
view:
  text: "Hello"
```

## LNX706

**Two plugins define the same alias.** Two plugins (or a plugin and LYNX itself) use the same element name. Use only one of them on this page.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX707

**A plugin action failed.** A plugin action threw an error while LYNX was turning it into JavaScript. This is a problem in the plugin's code. The message includes the plugin's own error.

There's no source example: this doesn't come from ordinary LYNX code.

## LNX999

**An unexpected internal error.** Something went wrong inside the compiler. This is a bug in LYNX, not in your code. Please report it with the code that caused it.

There's no source example: this doesn't come from ordinary LYNX code.

## LNXW01

**Warning: trailing whitespace.** A line ends with spaces you can't see. It still works. Run Format in Studio, or `lynx format --write`, to remove them.

Broken:

```lynx broken
page "Spaces"   
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "Spaces"
view:
  text: "Hello"
```

## LNXW02

**Warning: no page title.** Without a `page "Title"` line, the browser tab says "LYNX App".

Broken:

```lynx broken
view:
  text: "Hello"
```

Fixed:

```lynx fixed
page "My page"
view:
  text: "Hello"
```

## LNXW03

**Warning: a `javascript:` link.** `@href: "javascript:..."` runs code when clicked. It still works, but an `on click:` block is the LYNX way to add behavior, and `@href` is for real addresses.

Broken:

```lynx broken
page "Links"
state count = 0
view:
  link: "Add one"
    @href: "javascript:void(0)"
```

Fixed:

```lynx fixed
page "Links"
state count = 0
view:
  button: "Add one"
    on click:
      count += 1
```

## LNXW05

**Warning: not an HTML element.** A view line starts with a lowercase name that isn't an HTML element, an SVG element or a LYNX alias, so it's probably misspelled. The page still compiles, but the browser shows an unknown tag with no built-in look or behavior. When the name is close to a real one, the message says "Did you mean …?", and Studio's **Fix** button changes it for you. Names of custom elements need a dash, like `my-widget`, and they never get this warning.

Broken:

```lynx broken
page "Buttons"
view:
  buton: "Save"
```

Fixed:

```lynx fixed
page "Buttons"
view:
  button: "Save"
```
