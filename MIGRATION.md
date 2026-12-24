# LYNX Migration Guide

This guide describes source changes needed when upgrading between LYNX versions. The newest version is at the end.

## Updating from 0.1 to 0.2

Most 0.1 files can be compiled directly with 0.2.

### Recommended changes

- Replace repeated view structures with `component Name(...):` declarations.
- Move repeated event logic into named `action name(...):` declarations.
- Replace display-only repeated expressions with `computed name = expression`.
- Add event modifiers such as `.prevent` to form submissions instead of using a separate `prevent` action line.
- Use explicit binding properties and modifiers when needed: `bind checked: accepted`, `bind value.number: age`, or `bind value.trim.lazy: email`.

### Runtime difference

LYNX 0.2 uses indexed `data-lynx-event-*` markers rather than `data-lynx-on-click` markers in generated HTML. Application source does not normally depend on those internal attributes.

### Stricter validation

LYNX 0.2 rejects or reports more issues at compile time, including:

- Unknown uppercase component names
- Missing and unknown component props
- Duplicate declarations
- Bindings to undeclared or computed values
- Invalid event modifiers
- `.passive.prevent`
- Unbalanced interpolation braces
- Invalid JavaScript-compatible expressions and action statements

If an older file fails, run:

```bash
node bin/lynx-cli.js check old-app.lynx
```

Then use the error code, source line, and hint to update it.

## Updating from 0.2.0 to 0.2.1

No ordinary 0.2 source migration is required. If a component use previously included `@attribute`, `bind`, or `on` lines, move those directives to a real HTML element inside the component or slot. Version 0.2.0 silently ignored them; 0.2.1 reports `LNX519`. `.once` now remains consumed across reactive rerenders for the stable generated handler position.

## Updating from 0.2.1 to 0.2.2

No source migration is required. Keyboard filters behave the same. The Studio example now uses an input because mouse-click focus on buttons varies by browser. Use `@tabindex: 0` for custom focusable keyboard targets.


## Updating from 0.2.2 to 0.2.3

No language syntax migration is required. The example `keyboard-events.lynx` was renamed to `keyboard-tester.lynx`, and the component dashboard no longer contains keyboard-test state or UI.


## Updating from 0.2.3 to 0.2.4

No language syntax migration is required. The Keyboard Tester adds a visual map and held-key tracking.

## Updating from 0.2.4 to 0.2.5

No language syntax migration is required. The chess example was replaced; custom code that depended on its old state-variable names must use the new `game` object API.

## Updating from 0.2.5 to 0.2.6

Most source compiles without changes. Version 0.2.6 rejects combinations that previously compiled but could not work correctly:

- Repeated `page`, `lang`, HTML attributes, binding modifiers, debounce modifiers, or throttle modifiers.
- More than one `#id` on an element.
- Keyboard-only filters on non-keyboard events.
- Mouse-button filters on events that do not report a button.

For direction filters, use `keydown.left`/`keydown.right` for arrow keys and `click.left`/`contextmenu.right` for mouse buttons. Rebuild Studio with `npm run build:studio` after modifying the compiler, examples, or documentation.

## Updating from 0.2.6 to 0.3.0

Existing source without `use` declarations remains compatible. Plugin source must explicitly activate each plugin with `use "plugin-name"`; CLI builds must also load its JavaScript file with `--plugin FILE`, unless it was registered through the API. Plugins are trusted code, not sandboxed packages.

## Updating from 0.3.0 to 0.3.1

No LYNX source changes are required for the diagnostic-code split. An unrecognized view line (for example, `= oops` inside `view:`) now reports `LNX309` rather than `LNX307`. Incompatible event filters still report `LNX307`.

If your editor integration, CI checks, or other tooling matches `LNX307` for malformed view lines, update that case to recognize `LNX309`. The diagnostic message, source location, and correction hint are unchanged.

## Updating from 0.3.1 to 0.3.2

0.3.2 is a security hardening release. Some source that compiled in 0.3.1 now reports one of the errors below, and a few unsafe dynamic values are blocked at runtime. If your editor integration, CI checks or other tooling matches diagnostic codes, note the codes that replace `LNX999`, `LNX603`, `LNX309` and `LNX602` below. `LNX110`, `LNX111` and `LNX527` also reject some pages that compiled in 0.3.1.

### New errors

- **`LNX525`: block elements inside text lines.** `text:`, `title:`, `subtitle:`, `p` and `h1`–`h6` can now hold only inline elements such as `span:`, `link:` or `strong:`. Before, a nested `text:` or `box:` compiled, but the browser split it out of the paragraph, so styles and events landed on the wrong element. Move the inner element out as a sibling, or change the outer element to `box:`:

  ```text
  // Before (now LNX525)            // After
  p:                                text: "{message}"
    @class: "notice"                  @class: "notice"
    text: "{message}"
  ```

- **`LNX530`: block elements inside inline elements.** `button`, `span`, `label`, `strong` and other inline-only elements can now hold only inline content. The common case is a `text:` line inside a button, which made a `<p>` inside the `<button>` with odd spacing. Put the words on the element's own line.

  ```text
  // Before (now LNX530)            // After
  button:                           button: "Save"
    on click:                         on click:
      save()                            save()
    text: "Save"
  ```

- **Reserved names.** `setTimeout`, `setInterval`, `requestAnimationFrame` and `fetch` can no longer be declared as `state`, `computed`, actions, parameters (`LNX502`, `LNX521`) or `each` loop variables (`LNX528`), because LYNX now wraps them so their callbacks rerender the page.
- **`LNX529`: `bind` properties.** `bind` now only accepts `value`, `checked`, or no property. `bind innerHTML:`, `bind href:`, `bind srcdoc:` and other properties are rejected, because they put data straight into HTML or URLs without LYNX's escaping and checks. Use `text: "{value}"` to show data, or `@href: {value}` and other attributes, which are checked.
- **`LNX528`: reserved loop variables.** `each event in items:` and other reserved names (`window`, `document`, JavaScript keywords such as `class`, and names starting with `__`, which LYNX uses internally) are rejected, because they hid the browser event, globals or LYNX's own helpers inside the loop. Rename the loop variable.
- **`LNX526`: dynamic event-handler attributes.** `@onclick: {value}`, `@onerror: "…{value}…"` and other `@on…` attributes, plus `@srcdoc`, no longer accept dynamic values, because the browser would run the data as code or HTML. Use `on click:` blocks instead. Fixed text still works.
- **`LNX110`**: blocks nested more than 200 levels deep. 0.3.1 compiled these up to roughly 3000 levels, then crashed with `LNX999`. Move deep content into components or flatten it.
- **`LNX527`**: components used inside components more than 200 levels deep. 0.3.1 compiled these up to roughly 1000 levels, then gave an unclear `LNX603` stack-overflow error.
- **`LNXW03`** (warning): a fixed `@href: "javascript:…"`. Use an `on click:` block instead.
- **`LNXW05`** (warning): a lowercase view element that isn't an HTML element, SVG element or alias, such as `buton:`. Warnings don't stop the build; fix the spelling. Custom elements with a dash are never flagged.
- **`LNX111`**: a line containing the invisible characters U+2028 or U+2029, anywhere, including inside strings and comments. 0.3.1 compiled many such lines and gave a confusing `LNX309` or `LNX602` for others. Text pasted from the web or Word often contains these characters: delete them, or write `{"\u2028"}` to show one in text.

### Literal braces in text

`\{` and `\}` in quoted text now show a literal `{` or `}` (RFC 0002). Before, a backslash before a brace stayed in the output and the brace still started an interpolation, so `"\{name}"` showed a backslash and the value. That text is now `LNX514`; remove the backslash. Text without `\{` or `\}` that compiled in 0.3 shows exactly the same output as before, including `{{name}}`. Expressions can now contain braces inside strings and objects (`{'}'}`, `{ {a: 1}.a }`), which used to fail with `LNX601`.

### Runtime safety

- A dynamic URL attribute (`@href: {link}` and similar) or `go` value that is a `javascript:` or `vbscript:` URL is replaced with `about:blank#blocked`, and a warning is logged in the browser console. Fixed URL text is unchanged.
- In a dynamic `@style` object, a value containing `;`, `{` or `}`, or a key that isn't a CSS property name, is dropped, so data can't add extra CSS declarations. In quoted `@style` text such as `"color: {c}"`, an interpolated value containing `;`, `{` or `}` becomes empty.

### Timer and fetch callbacks

State changed inside a `setTimeout`, `setInterval`, `requestAnimationFrame` or `fetch` callback now rerenders the page, including after `await` and `response.json()`. Before, the page kept showing the old values until something else rerendered it.

The page is redrawn after **every** such callback, even one that changes no state. Each redraw replaces the page's elements, so:

- a drawing on a `canvas:` inside the page is cleared after the callback that drew it
- text typed into a field that has no `bind` is reset

Most pages need no change. If a timer or animation-frame callback only works with the page directly, such as drawing on a canvas, call the browser's version instead: `window.setInterval(...)`, `window.setTimeout(...)` or `window.requestAnimationFrame(...)`. Those don't trigger a redraw.

### Other fixes

- Element names such as `constructor`, `toString` and `valueOf` compile as ordinary elements instead of crashing with `LNX999`.
- A tab inside text (not in the indentation) no longer counts as a tab-indentation error.
- `lynx build app.lynx -o app.lynx` now refuses to overwrite the source file, including through a symlink or hard link.
- The plugin errors `LNX702` and `LNX703` now point to the `use` line.
