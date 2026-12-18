# RFC 0001: Modules and imports

- **Status:** Accepted by the owner on 2026-12-17 (decision record: `docs/decisions/0001-modules-and-imports.md`)
- **Author:** Claude Code. **Reviewer:** Codex.
- **Target release:** 0.5.0 (roadmap Phase 3). Implementation starts after the Phase 2 compiler stage split in 0.4.0.
- **Amended 2026-12-18:** the module warning is `LNXW04`, not `LNXW03`, which TheCodingKnyghtX/LYNX#23 assigned to the fixed dangerous-URL warning. Owner approval is in TheCodingKnyghtX/LYNX#25.
- **Related:** TheCodingKnyghtX/LYNX#1 (0.3.1 baseline, shipped as `v0.3.1`), TheCodingKnyghtX/LYNX#18 (multi-file Studio)

## Summary

A LYNX app can be split across several `.lynx` files:

```text
import Card, Badge from "./components/cards.lynx"
```

- The output is still one standalone HTML file.
- Imports are local files inside the project folder only. Network paths are never allowed.
- Every valid 0.3 program compiles exactly as before.

## 1. Why

Today a LYNX program is one file. Long apps get hard to read, components can't be shared between pages without copying, and two people (or a person and an agent) can't work on separate parts without editing the same file.

**For:** beginners who have outgrown one file, small sites that share a `components/` folder between pages, and tools (CLI, Studio, a future language server) that need a clear rule for where each name comes from.

**Not in this RFC:** packages from the internet, importing JavaScript or CSS, component-local state, scoped styles, routing, lazy loading. Each needs its own RFC.

## 2. The language

### 2.1 `import`

```text
import       := "import" name ("," name)* "from" string
```

- `import` is a top-level line, like `state` or `use`. It can appear anywhere at the top level, but the formatter puts imports first.
- Each name must be a top-level **component** or **action** in the imported file. Anything else is an error.
- An imported name works in the importing file as if it were declared there. A clash with a local name or another import in the same file is an error.
- A file must import every name it uses. Names never pass through from files further up or down the import chain.
- **Names are scoped to each file.** Two modules can each have a helper named `Badge`, as long as no single file sees both. A name is looked up in the using file's own declarations first, then in its imports.
- **Dependencies come along.** If an imported `Card` uses a helper `Badge` that the entry file didn't import, `Badge` is still compiled in and bound to its own file's declaration.

### 2.2 Entry file and module files

The **entry file** is the file you compile or open. Every file reached through `import` is a **module file**. A file's role depends on how it is reached, not on its name.

| Declaration | Entry file | Module file |
| --- | --- | --- |
| `page`, `lang`, `view:`, `ready:` | Allowed (`view:` required) | Error |
| `state`, `computed` | Allowed | Error |
| `component`, `action`, `styles:`, `use`, `import` | Allowed | Allowed |

### 2.3 Rules

- **Everything is public.** Every top-level component and action in a module can be imported. There is no `export` keyword, so splitting a file is cut, paste, and add one `import` line. `export` can be added later without breaking these files.
- **State lives in the entry file.** Only the entry file declares `state` and `computed`. Both are visible to module code by name, as they are to single-file components today. When module code uses one, the compiler gives warning `LNXW04`, because that module only works in an app that declares that state. Component-local state is a later RFC (roadmap 0.6 to 0.7).
- **Styles** in a module are included once, however many files import it. They stay global CSS, in a fixed order (section 4.3).
- **Plugins are per file.** Each file lists the plugins it uses with its own `use` lines. Plugin aliases and action words work only in files that declare the plugin. Plugin styles and runtime code are included once. Plugins must still be passed to the compiler, as today.

### 2.4 Paths

- A path is a quoted string that starts with `./` or `../` and ends with `.lynx`. It can't contain `{...}`.
- It is resolved from the file that contains the `import`, never from the working directory. Forward slashes are used on every system.
- The file must be inside the **project root**: the folder of `lynx.config.json` if there is one, otherwise the entry file's folder.
- Absolute paths, URLs (any scheme, including `file:` and `data:`), and bare names like `"cards"` are errors. Bare names are reserved for a future package RFC.
- Letter case must match the file on disk exactly, so projects behave the same on Windows, macOS, and Linux.

## 3. Examples

**Splitting one file.** `components/card.lynx`:

```text
component Card(title):
  article.card:
    h2: "{title}"
    slot:

styles:
  .card:
    padding: 1rem
```

`app.lynx`:

```text
import Card from "./components/card.lynx"

page "Profile"

state name = "Avery"

view:
  Card:
    prop title: "Hello, {name}"
    text: "Welcome back."
```

This compiles to the same standalone HTML as the original single file.

**Shared folder.** `home.lynx` and `about.lynx` both import from `components/header.lynx` and `components/footer.lynx`. Each page builds to its own HTML file containing only what it imports.

**A typo:**

```text
app.lynx:1:8 - LNX805 “components/card.lynx” has no component or action named “Crad”.
     1 | import Crad from "./components/card.lynx"
       |        ^
  hint: Did you mean “Card”?
```

## 4. Compiler

### 4.1 Parsing

The change is purely additive. Today `import` at the top level is `LNX105` (unknown declaration), and it is already rejected as a name (`LNX502`), so no valid 0.3 program contains it. `from` is a keyword only inside an `import` line, so `state from = 1` still works. Import lines have no block, so indentation rules don't change.

### 4.2 Pipeline

1. Parse the entry file.
2. **Resolve:** load and parse each module, build the import graph, and detect cycles. Modules are keyed by canonical identity (4.4).
3. Resolve plugins, per file.
4. **Link:** give each file its own symbol table, and give every declaration a file-qualified identity such as `components/card.lynx#Badge`. Keep every declaration reachable from the entry file. The files are not just concatenated: the compiler's current program-wide name maps would reject same-named helpers or bind them to the wrong declaration.
5. Validate the linked program. Each diagnostic names the file it came from.
6. Generate CSS, HTML, and runtime into one HTML file.

The runtime machinery doesn't change, but generation must change in two ways:

- **Unique action names.** Actions are emitted as top-level JavaScript functions, so each module's action names get a deterministic unique form (for example, the module index added). Components are inlined, so they need no runtime names.
- **Unique event and binding sites.** Sites are currently keyed by line number alone (`"event:" + line`, `"bind:" + line`). Two files with events on the same line would share `.once` and throttle state and focus keys. Every site ID must be globally unique across the whole program, deterministic (the same sources always give the same IDs), and include the file's identity, for example the module index plus the line. Each AST node records its file for this purpose.

### 4.3 Deterministic output

Modules are visited depth-first in `import` order, each canonical identity once. CSS order: plugin styles, then module styles with dependencies first, then the entry file's styles. The same sources always give byte-identical HTML.

### 4.4 API

`compile`, `compileDetailed`, and `validate` stay compatible. New, optional options:

- `filename`: the entry file's path.
- `resolveImport(path, fromFile)`: returns `{ source, filename }` or throws. `filename` is the module's **canonical identity**, a normalized project-relative path. The CLI uses the real path after following symbolic links, so a link and a normal path to one file give one identity. `fromFile` is always a canonical identity. The compiler itself never touches the file system, so it still runs in the browser.
- `files`: instead of a resolver, an object from project-relative path to source text, for Studio and tests. Keys use the same normalization (forward slashes, no `.` or `..`, no leading `./`), so both modes build the same graph.

The canonical identity is the one key for caching, style de-duplication, cycle detection, diagnostics, and resolving that module's own imports. A program with `import` but no `resolveImport` or `files` fails with `LNX808`. Diagnostics gain an optional `file` field, which `LynxError.format` uses.

`transformDocument` plugins see the linked document, with each node's file recorded. Its shape is already unstable, so plugin authors must retest.

### 4.5 CLI and Studio

- `lynx build` and `lynx check` resolve imports from disk with the rules in 2.4. `lynx format` formats only the named file.
- **Studio, first release:** imports show a clear diagnostic saying they need the CLI.
- **Studio, later:** a multi-file workspace that passes its files through `files`, planned in #18. Its hosting, tabs, and Open Folder steps don't depend on this RFC and can ship first.

## 5. Diagnostics

A new `LNX8xx` family, to be added to `AGENTS.md`. Every diagnostic has the file, line, column, excerpt, and hint. An error inside a module points at that module. A program with no `import` lines gets exactly the same errors and warnings as today.

| Code | Meaning |
| --- | --- |
| `LNX801` | Path isn't relative, is absolute, is a URL, or doesn't end in `.lynx` |
| `LNX802` | File not found, or letter case doesn't match |
| `LNX803` | Path leads outside the project root |
| `LNX804` | Import cycle, with the full chain, starting from the first file in import order |
| `LNX805` | Name isn't a component or action in that file (with "did you mean") |
| `LNX806` | Imported name clashes with a local name or another import |
| `LNX807` | Declaration not allowed in a module file |
| `LNX808` | Program has `import` but the compiler has no way to load files |
| `LNX809` | Same file imported twice in one file |
| `LNXW04` | Warning: a module uses a name it neither declares nor imports (likely entry-file state) |

## 6. Security

- **No network.** Only relative local paths. URLs are rejected when parsing, which keeps the standalone, no-remote-dependency rule.
- **No escaping the project.** `../` is allowed only while the path stays inside the root. The CLI checks real paths after following symbolic links.
- **No code runs while resolving.** Paths are static, and modules are parsed, not run.
- **Trust is unchanged.** Imported LYNX has the same power as the entry file, so importing a file means trusting it. The docs must say so plainly.
- **Plugins stay explicit.** Imports can't load plugins.
- **Limits.** The resolver caps the number of modules and the import depth, with a clear diagnostic.

`AGENTS.md` requires a security review of import resolution before implementation.

## 7. Compatibility

Fully additive. Valid 0.3 programs give the same output, programs without imports give the same diagnostics (errors and warnings), the public API only gains options, and no migration is needed. `MIGRATION.md` gains a "split a file into modules" section.

## 8. Alternatives

| Alternative | Why not |
| --- | --- |
| `include "./card.lynx"` | Every name arrives unseen, and files can clash silently. |
| `use "./card.lynx"` | `use` means "trusted plugin". Mixing it with local files blurs that boundary. |
| `from "./card.lynx" import Card` | Clear, but less familiar to web developers. The runner-up. |
| `import { Card } from ...` | Matches JavaScript, but adds braces, which LYNX avoids. |
| `export component Card` | One more rule to learn. It can be added later. |
| `state` in modules | Two modules could declare the same global name. Better solved by component-local state. |
| ES module output, Web Components | These break single-file output or change the runtime model. Out of scope. |

## 9. Tests and docs

**Tests:**

- Parsing: every valid form, and malformed lines.
- Resolving: with `files`, with `resolveImport`, and through the CLI on real files.
- Diagnostics: each `LNX8xx` code and `LNXW04`, including the file named and the cycle chain order.
- Paths: `../` out of the root, absolute paths, URLs, symbolic links out of the root, and case mismatches.
- Canonical identity: a link and a normal path to one module give one copy of its styles and declarations, and a cycle through the link is still detected.
- Linking: same-named private helpers in two modules, a helper kept for an imported component, and same-named actions that don't collide.
- Site identity: events (`.once`, throttle) and bindings on the same line in two modules. Hiding the first component must not pass its state or focus key to the second.
- Determinism: byte-identical builds, and style order with diamond-shaped imports.
- Plugins: an alias in a module that declares `use`, and the error when it doesn't.
- No-import programs: unchanged output for every example and test.
- Studio's "needs the CLI" diagnostic.

**Docs:** `SPEC.md`, `LANGUAGE-GUIDE.md` (a "Splitting your app into files" chapter), `CODE-HELP-GUIDE.md`, `README.md`, `MIGRATION.md`, `CHANGELOG.md`, `PLUGIN-GUIDE.md`, `AGENTS.md`, and a multi-file example project.

## 10. Owner decisions (2026-12-17)

1. Syntax: `import Card from "./card.lynx"`.
2. No `export` keyword yet. Every component and action can be imported.
3. `state` and `computed` only in the entry file.
4. The `LNXW04` warning is enough for module code that reads entry-file state.
5. The `LNX8xx` family is approved.
6. Plugins are declared per file.
7. Studio starts with the "needs the CLI" diagnostic. Multi-file Studio is planned in #18.
8. Without `lynx.config.json`, the project root is the entry file's folder.
9. Importing a styles-only file (such as `styles/theme.lynx`) is accepted as a small follow-up. Its exact form, for example `import "./theme.lynx"` with no names, will be settled in a short addendum before it is built.
