# RFC 0001: Modules and imports

- Status: Draft, owner decisions recorded (section 11). Waiting for Codex review before the RFC is accepted.
- Author: Claude Code
- Owner decision date: 2026-12-17
- Related issues: TheCodingKnyghtX/LYNX#1 (0.3.1 baseline)
- Target release: 0.5.0, per `LYNX-Project-Roadmap.md` Phase 3. The 0.3.1 baseline shipped as `v0.3.1` on 2026-12-17. Implementation builds on the Phase 2 compiler stage split and starts only after the owner approves the final RFC.

This is a draft for discussion. The owner made the decisions in section 11 on 2026-12-17, and they are recorded in `docs/decisions/0001-modules-and-imports.md`.

## 1. Problem and target users

A LYNX program is one file. That works for learning and small pages, but it stops scaling quickly:

- A page with several reusable components puts all of them, plus their styles, in one long file. The included chess example is already hundreds of lines.
- Components can't be shared between two pages without copying them.
- Two people, or a person and an agent, can't work on different parts of one application without editing the same file.

**Target users:**

1. **Beginners** who have outgrown one file and want to put each component in its own file, the way they will later in React, Vue, or Svelte.
2. **Small-project authors** who want a shared `components/` folder used by several pages.
3. **Tooling** (CLI, Studio, and a future language server) that needs a predictable rule for which file a name comes from.

**Non-goals for this RFC:** package managers or packages from the internet, importing JavaScript or CSS files, component-local state, scoped styles, routing, and lazy loading. Each needs its own RFC.

## 2. Proposed syntax and semantics

### 2.1 The import declaration

A new top-level declaration:

```text
import          := "import" import-names "from" string
import-names    := import-name ("," import-name)*
import-name     := identifier
```

```text
import Card, Badge from "./components/cards.lynx"
import addTask from "./actions/tasks.lynx"
```

- `import` lines are top-level declarations, like `state` or `use`. They are not indented and can appear anywhere at the top level, but the formatter and the documentation place them first.
- Each name must be a **component** or an **action** declared at the top level of the imported file. Other names are an error.
- In the importing file, an imported name works exactly as if it were declared there. It shares that file's namespace, so an import that clashes with a local declaration or with another import in the same file is an error.
- Only the names listed are imported. A file must import every name it uses: names are not inherited from files further up or down the import chain.
- Component and action names are **scoped to each file**. Two modules can each declare a helper with the same name, such as `Badge`, as long as no single file sees both. A name is looked up in the file that uses it: first among that file's own declarations, then among its imports. `state` and `computed` names come from the entry file and are visible everywhere (section 2.4).
- Importing a declaration also brings in everything it depends on. If an imported `Card` uses a helper `Badge` that the entry file didn't import, `Badge` is still compiled into the output, bound to its own file's declaration.

### 2.2 Entry files and module files

A project has one **entry file**, the file you compile or open. Every other `.lynx` file reached through `import` is a **module file**.

| Declaration | Entry file | Module file |
| --- | --- | --- |
| `page`, `lang` | Allowed | Error |
| `view:` | Required | Error |
| `ready:` | Allowed | Error |
| `state`, `computed` | Allowed | Error in this version (see 2.4) |
| `component`, `action` | Allowed | Allowed |
| `styles:` | Allowed | Allowed |
| `use` | Allowed | Allowed (see 2.6) |
| `import` | Allowed | Allowed |

A module file is therefore a library of components, actions, and the styles they need. Whether a file is an entry or a module is decided by how it is reached, not by its name, so the rules can be checked with clear diagnostics.

### 2.3 What becomes public

Every top-level `component` and `action` in a module file can be imported. There is no `export` keyword in this version. A beginner can split a file by cutting and pasting declarations into a new file, adding one `import` line, and changing nothing else.

An `export` keyword or a private-name convention can be added later without breaking files written under this RFC (see section 9).

### 2.4 State stays in the entry file

LYNX components already share the application's global state. In this version:

- Only the entry file declares `state` and `computed`.
- Components and actions in module files can refer to state by name, as components in a single file already can.

This keeps one obvious place for an application's data and avoids two modules silently declaring the same state. It also leaves room for the separate component-local state RFC that the roadmap places in 0.6 to 0.7.

The cost is an invisible dependency: a module component that reads `count` only works in an application that declares `count`. Section 6 proposes a warning for this, and section 11 asks whether that is acceptable.

### 2.5 Styles

A module's `styles:` blocks are included in the output once, the first time the module is reached, however many files import it. Styles stay global CSS, exactly like today. The order is deterministic (section 5.3). Scoped styles are a separate future RFC.

### 2.6 Plugins

Each file declares the plugins it uses with its own `use` lines, so a module that uses the `panel` alias from `lynx-toolkit` says so itself. Plugin aliases and plugin action words apply only in files that declare the plugin. Plugin styles and runtime code are included once if any file uses the plugin. The plugin must still be supplied to the compiler, exactly as today.

### 2.7 Paths

- A path must be a quoted string starting with `./` or `../` and ending with `.lynx`.
- It is resolved relative to the file containing the `import`, never relative to the current working directory.
- Forward slashes are used on every operating system.
- The resolved file must be inside the **project root**:
  - When a `lynx.config.json` exists, the project root is its directory. That file belongs to the separate project-configuration work in Phase 3.
  - Otherwise, the project root is the entry file's directory.
- Absolute paths, URLs (`https:`, `file:`, `data:`, and any other scheme), and bare names such as `"cards"` are errors. Bare names are reserved for a future package RFC.
- The path's letter case must match the file on disk exactly, so a project behaves the same on Windows, macOS, and Linux.

## 3. Beginner-facing examples

### Splitting one file into two

**Before** (`app.lynx`):

```lynx
page "Profile"

state name = "Avery"

component Card(title):
  article.card:
    h2: "{title}"
    slot:

styles:
  .card:
    padding: 1rem

view:
  Card:
    prop title: "Hello, {name}"
    text: "Welcome back."
```

**After**, `components/card.lynx`:

```text
component Card(title):
  article.card:
    h2: "{title}"
    slot:

styles:
  .card:
    padding: 1rem
```

and `app.lynx`:

```text
import Card from "./components/card.lynx"

page "Profile"

state name = "Avery"

view:
  Card:
    prop title: "Hello, {name}"
    text: "Welcome back."
```

The compiled page is the same standalone HTML file as before.

### A shared folder used by two pages

```text
my-site/
  home.lynx
  about.lynx
  components/
    header.lynx
    footer.lynx
```

```text
import SiteHeader from "./components/header.lynx"
import SiteFooter from "./components/footer.lynx"
```

Each page builds to its own standalone HTML file containing only the components it imports.

### A mistake and its diagnostic

```text
import Crad from "./components/card.lynx"
```

```text
app.lynx:1:8 - LNX8xx “components/card.lynx” has no component or action named “Crad”.
     1 | import Crad from "./components/card.lynx"
       |        ^
  hint: Did you mean “Card”?
```

The code number is a placeholder (section 6).

## 4. Parsing and ambiguity analysis

- `import` is not valid at the top level today: it is reported as `LNX105` "Unknown top-level declaration". `import` is also a reserved JavaScript word, which LYNX already rejects as a declaration name (`LNX502`). No valid 0.3 program can contain the new form, so the change is purely additive.
- `import` lines contain no block, so they don't interact with indentation rules.
- `from` is recognized only inside an `import` line. It is not reserved anywhere else, so `state from = 1` keeps working.
- The path is a plain quoted string. Interpolation (`{...}`) is not allowed in it, so imports can be resolved without running any code.
- Overloading `use` (for example `use "./card.lynx"`) was rejected because `use` already names trusted plugins. Mixing the two would blur the plugin trust boundary for readers and tools (section 9).
- `import Card from "..."` matches the shape of a JavaScript default import, but LYNX allows several names without braces (`import Card, Badge from`), which JavaScript does not. That is the main ambiguity for people who know JavaScript; section 9 compares the alternatives.

## 5. Runtime and compiler implications

### 5.1 Pipeline

The compiler stages in `AGENTS.md` gain one stage between parsing and plugin resolution:

1. Normalize, tokenize, and parse the entry file.
2. **Resolve imports:** load, parse, and check each module file, building an import graph and detecting cycles. Each module is identified by its canonical identity (section 5.2), not by the text of the import path.
3. Plugin resolution, per file (section 2.6).
4. **Link:** give each file its own symbol table and give every declaration a file-qualified identity, such as `components/card.lynx#Badge`. References resolve as section 2.1 describes. Every declaration reachable from the entry file is kept. This step replaces simply concatenating the files' documents, because the compiler's current program-wide name maps would reject same-named helpers in different files or bind them to the wrong declaration.
5. Semantic validation over the linked program, with every diagnostic attributed to the file it came from.
6. CSS, HTML, and runtime generation into one standalone HTML file.

Generation changes in two ways. The runtime machinery itself does not change.

- **Unique action names.** Actions are emitted as top-level JavaScript functions today. In a linked program, each module's action names are made unique and deterministic, for example by adding the module's index in visit order. Components are inlined at compile time, so they need no runtime names.
- **Unique event and binding sites.** Today an event or binding site is identified by its line number alone (`"event:" + line`, `"bind:" + line`). Two files with an event on the same line would then share `.once` and throttle state and focus-restoration keys. Generation must give every site a globally unique, deterministic ID that includes its file, for example the module index plus the line. Each AST node records the file it came from so that generation can do this.

### 5.2 Compiler API

`compile`, `compileDetailed`, and `validate` stay compatible. New options are additive:

- `options.filename`: the entry file's path, used for resolution and diagnostics.
- `options.resolveImport(path, fromFile)`: a function that returns `{ source, filename }` for a module, or throws. `filename` is the module's **canonical identity**, a normalized project-relative path. The CLI's resolver uses the real path after following symbolic links, so a link and a normal path to the same file give the same identity. `fromFile` is always the canonical identity of the importing file. The compiler never touches the filesystem itself, so it keeps working in the browser.
- `options.files`: as an alternative to `resolveImport`, an object mapping project-relative paths to source text. This suits Studio and tests. Keys are normalized the same way: forward slashes, no `.` or `..` segments, and no leading `./`. A key is the module's canonical identity, so both modes build the same graph.

The canonical identity is the single key used for module caching, style de-duplication, cycle detection, diagnostics, and resolving the module's own relative imports.

If a program contains `import` and no resolver or file map is supplied, compilation fails with a clear diagnostic instead of guessing.

Diagnostics gain an optional `file` field. `LynxError.format(filename)` uses it when present.

### 5.3 Deterministic output

Modules are visited depth-first in the order their `import` lines appear, and each canonical identity is visited once. The output order is: plugin styles, then each module's styles in post-order (dependencies first), then the entry file's styles. The same sources always produce byte-identical HTML, matching the existing determinism requirement.

### 5.4 CLI

`lynx build`, `lynx check`, and `lynx format` accept an entry file as today. `build` and `check` resolve imports from disk using the rules in 2.7. `format` formats only the named file.

### 5.5 LYNX Studio

Studio edits one document today and has no file system. Options are in section 11. This RFC recommends:

- **Phase A:** Studio shows a clear diagnostic that imports need the CLI.
- **Phase B (later):** Studio gains an in-browser project with several named files, stored locally and passed through `options.files`. This needs its own UX design.

The Phase B design is planned in TheCodingKnyghtX/LYNX#18. It covers Studio hosted on GitHub Pages as an installable app, then tabs for several files, then Open Folder. Those steps don't depend on this RFC and can ship before it. Its final step connects the Studio workspace to imports through `options.files` once this RFC is implemented.

### 5.6 Plugins and the AST

`transformDocument` would see the linked document. Its shape is already unstable, so plugin authors must retest. Every declaration and node records the canonical identity of the file it came from.

## 6. Diagnostics and failure modes

This RFC proposes a new **`LNX8xx` family for module resolution**. `AGENTS.md` doesn't define `8xx` yet, so adding it is an owner decision. Proposed codes:

| Code | Error |
| --- | --- |
| `LNX801` | Import path is not relative, is absolute, is a URL, or doesn't end in `.lynx` |
| `LNX802` | Imported file not found, or its letter case doesn't match the file on disk |
| `LNX803` | Import resolves outside the project root |
| `LNX804` | Import cycle, with the full chain (`app.lynx -> a.lynx -> b.lynx -> a.lynx`) |
| `LNX805` | Imported name is not a component or action in that file (with a "did you mean" hint) |
| `LNX806` | Imported name clashes with a local declaration or another import |
| `LNX807` | Declaration not allowed in a module file (`view:`, `page`, `lang`, `ready:`, `state`, `computed`) |
| `LNX808` | Program contains `import` but the compiler was given no way to load files |
| `LNX809` | Same file imported twice in one file |
| `LNXW03` | Warning: a module refers to a name that isn't declared in that module or imported into it (likely entry-file state) |

Every diagnostic includes the file, line, column, source excerpt, and hint, as existing diagnostics do. An error inside a module reports that module's file and line, not the entry file's.

Cycle detection is deterministic: the reported cycle always starts from the first file in import order. A program with no imports produces exactly the same diagnostics as today.

## 7. Security and trust boundaries

- **No implicit network access.** Only relative local paths are accepted, and URLs are rejected at parse time. This preserves the standalone, no-remote-dependency invariant.
- **Path traversal.** `../` is allowed only while the resolved path stays inside the project root. The CLI resolver compares *real* paths after following symbolic links, so a link can't point outside the root.
- **No code runs during resolution.** Paths are static strings, and module files are parsed, not executed, while the graph is built.
- **Trust is unchanged.** Imported LYNX is executable code with the same authority as the entry file. Importing a file means trusting it, exactly like pasting its contents. The docs must say so plainly.
- **Plugins stay explicit.** Imports cannot load plugins. A module's `use` line still requires the plugin to be supplied to the compiler deliberately.
- **Resource limits.** The resolver should cap the number of modules and the import depth, with a clear diagnostic. This prevents runaway graphs from generated or hostile project folders.

This RFC needs a security review before implementation, as `AGENTS.md` requires for import resolution.

## 8. Backward compatibility and migration

- Fully additive. Every valid 0.3 program compiles to the same output.
- `import` and `from` become meaningful only at the start of a top-level line. `from` remains a valid name elsewhere.
- No migration is required. `MIGRATION.md` would gain a section on how to split a file into modules.
- The public compiler API is unchanged; the new options and the `file` diagnostic field are additive.
- Plugins using `transformDocument` must be retested (already true for every release).

## 9. Alternatives considered

| Alternative | Example | Why not recommended |
| --- | --- | --- |
| Whole-file include | `include "./card.lynx"` | Simple, but every name in the file arrives unseen. Readers and tools can't tell where a name came from, and two files can clash silently. |
| Overload `use` | `use "./card.lynx"` | `use` means "trusted plugin". Mixing it with local files blurs that trust boundary. |
| Python-style | `from "./card.lynx" import Card` | Unambiguous and readable, but less familiar to the web developers LYNX prepares beginners to become. A strong second choice. |
| JavaScript braces | `import { Card } from "./card.lynx"` | Matches JavaScript exactly, but adds braces, which LYNX otherwise avoids outside expressions. |
| Explicit `export` | `export component Card(title):` | Clearer public surface, but one more rule to learn, and splitting a file needs edits. It can be added later without breaking files written under this RFC. |
| State in modules | `state cart = []` inside `cart.lynx` | Lets features own their data, but two modules could declare the same global name. Better solved by the component-local state RFC. |
| Output ES modules | Several `.js` files | Breaks the single-file standalone output. The roadmap keeps standalone HTML and adds separate assets later as a second target. |
| Web Components | `<lynx-card>` | A runtime model change, not a source-organization feature. Out of scope. |

## 10. Required tests and documentation

**Tests** (positive, negative, and regression):

- Parsing every valid `import` form, and rejecting malformed lines.
- Resolution with `files`, with `resolveImport`, and through the CLI on real files.
- Each `LNX8xx` diagnostic and `LNXW03`, including file attribution and the order of the cycle chain.
- Path traversal attempts: `../` outside the root, absolute paths, URLs, symbolic links out of the root, and letter-case mismatches.
- Deterministic output: compile the same project twice and compare bytes; style order with diamond-shaped imports.
- Canonical identity: a symbolic link and a normal path that reach the same module. The module's styles appear once, its declarations are not duplicated, and a cycle through the link is still detected.
- Linking: two modules that each declare a private helper with the same name both compile and bind correctly. A helper used by an imported component is kept even though the entry file doesn't import it. Same-named actions in two modules don't collide in the generated JavaScript.
- Site identity: two modules with events (`.once`, throttle) and bindings on the same line. Hiding the first component conditionally must not transfer its event state or focus key to the second.
- Plugins per file: an alias used in a module that declares `use`, and the error when it doesn't.
- No-import programs: unchanged output for every example and test.
- Studio Phase A diagnostic.

**Documentation:** `SPEC.md` (grammar, rules, codes), `LANGUAGE-GUIDE.md` (a "Splitting your app into files" chapter), `CODE-HELP-GUIDE.md`, `README.md` (feature list and limits), `MIGRATION.md`, `CHANGELOG.md`, `PLUGIN-GUIDE.md` (per-file `use`), `AGENTS.md` (the `LNX8xx` family), and a new multi-file example project.

## 11. Owner decisions

The owner made these decisions on 2026-12-17. Each one takes the recommendation from the earlier draft.

1. **Syntax:** `import Card from "./card.lynx"`, with several names separated by commas and no braces.
2. **Exports:** Every top-level component and action in a module file can be imported. There is no `export` keyword in this version.
3. **State in modules:** Only the entry file declares `state` and `computed`.
4. **Implicit state dependencies:** The `LNXW03` warning is enough. Modules don't declare the state they expect.
5. **Diagnostic family:** The new `LNX8xx` family for module resolution is approved. `AGENTS.md` must be updated when it is implemented.
6. **Plugins:** Each file declares the plugins it uses with its own `use` lines.
7. **Studio:** Phase A only. Studio shows a diagnostic saying imports need the CLI. Multi-file Studio needs its own design later.
8. **Project root:** Without `lynx.config.json`, the project root is the entry file's directory.
9. **Importing styles alone:** Yes, as a small follow-up after this RFC's first implementation. A file that contains only `styles:` can be imported so that shared themes such as `styles/theme.lynx` work. The exact form (for example, `import "./theme.lynx"` with no names) will be settled in a short addendum before it is built.
