# LYNX 0.3 Plugin Authoring Guide

LYNX plugins are trusted JavaScript objects that extend compilation and generated applications. They are not sandboxed: load only plugins you trust.

## Activate a plugin

A LYNX file opts in explicitly:

```lynx declarations
use "lynx-toolkit"
```

Load the plugin through the CLI:

```bash
node bin/lynx-cli.js build app.lynx --plugin plugins/lynx-toolkit.js -o app.html
```

Or register it through JavaScript:

```js
const LYNX = require("./compiler/lynx.js");
LYNX.registerPlugin(require("./plugins/lynx-toolkit.js"));
const html = LYNX.compile(source);
```

## Plugin manifest

```js
module.exports = {
  name: "my-plugin",
  version: "1.0.0",
  description: "What the plugin does.",
  aliases: {
    panel: { tag: "section", classes: ["my-panel"] }
  },
  styles: ".my-panel { padding: 1rem; }",
  runtime: "const MyRuntime = {};",
  actions: {
    notify({ argument }) {
      if (!argument) throw new Error("Use: notify expression");
      return `alert(${argument})`;
    }
  },
  transformDocument(ast, api) {
    // Optional trusted AST transformation.
  }
};
```

## Extension points

- `aliases`: lowercase LYNX element aliases mapped to an HTML tag and default classes.
- `styles`: CSS appended before application styles.
- `runtime`: JavaScript inserted into the generated application runtime.
- `actions`: custom first-word action compilers receiving `{ text, argument, plugin }`.
- `transformDocument`: optional AST hook executed before normal semantic validation.

Plugin aliases cannot conflict with built-in aliases or aliases from another active plugin.

> **Version sensitivity:** the document passed to `transformDocument` is the compiler's internal AST. Its shape is not a stable public contract and may change in any release. Test transforms against each LYNX version you support, and prefer aliases, styles, runtime code, and actions when they are enough.

## Plugin diagnostics

| Code | Meaning |
| --- | --- |
| `LNX700` | The plugin is not an object, has no lowercase kebab-case `name`, or a `use` line names an invalid plugin |
| `LNX701` | A `use` line or compile option names a plugin that is not registered or supplied |
| `LNX702` | An alias name or its `tag` is invalid |
| `LNX703` | An action name is invalid or its compiler is not a function |
| `LNX704` | `transformDocument` threw an error |
| `LNX705` | The same plugin is named in more than one `use` line |
| `LNX706` | An alias conflicts with a built-in alias or another active plugin's alias |
| `LNX707` | A custom action compiler threw an error or returned no code |

## Design requirements

- Keep syntax readable and deterministic.
- Do not silently reinterpret unrelated LYNX syntax.
- Do not disable escaping or compiler validation.
- Avoid network dependencies by default.
- Namespace CSS classes and runtime identifiers.
- Validate custom action arguments and return valid JavaScript.
- Add compiler, runtime, CLI, and Studio tests for each feature.

## Reference plugin

`plugins/lynx-toolkit.js` is the reference implementation. It adds:

- `panel`, `badge`, and `toolbar` aliases
- shared UI styles
- a small toast/copy runtime
- `toast expression` and `copy expression` actions

Try it with `examples/plugin-toolkit.lynx` or the **Plugin Toolkit** example in LYNX Studio.
