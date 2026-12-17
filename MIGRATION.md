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

## Updating from 0.3.0 to 0.3.1 (unreleased)

No LYNX source changes are required for the diagnostic-code split. An unrecognized view line (for example, `= oops` inside `view:`) now reports `LNX309` rather than `LNX307`. Incompatible event filters still report `LNX307`.

If your editor integration, CI checks, or other tooling matches `LNX307` for malformed view lines, update that case to recognize `LNX309`. The diagnostic message, source location, and correction hint are unchanged.
