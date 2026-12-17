# Phase 0 documentation and Studio review (Claude Code)

- Date: 2026-12-08
- Reviewed commit: `b018a0f` (main), with Codex's `codex/0.3.1-baseline` (`5f0444c`) read for overlap
- Scope: Claude's Phase 0 share — documentation inventory, terminology consistency, Studio usability
- Status: findings and proposals only. Nothing here is approved, and no source or doc behavior was changed.

## Baseline results (unchanged tree, Node v22.23.5, Linux)

| Command | Result |
| --- | --- |
| `npm test` | Pass (all 7 test files) |
| `npm run check:examples` | Pass, all 7 examples valid |
| `npm run build:examples` | Pass, all 7 built |
| `npm run build:studio` | Pass, but rebuilt `playground.html` differs from the committed copy (stale artifact; Codex's commit `40296dd` already resyncs it) |

Additional checks:

- Every ` ```lynx ` code block in the root Markdown files compiles. Complete samples compile as-is. Fragments compile after being wrapped in a minimal document with the state they reference.
- `playground.html` opened in Playwright's bundled Chromium (headless): it loads, compiles the default example, the preview reports ready, and there are no page or console errors. No other browser was exercised.

## Findings: documentation drift

Numbered for reference in issues. Severity is my estimate.

1. **High — the tutorial was removed.** `README.md` went from 812 to 284 lines in `ad7c970`. These sections exist only in git history (`e7672bb:LYNX-0.3.0/LYNX/README.md`): indentation, comments, text and interpolation, attributes, conditions, loops, slots, named actions, built-in action statements, events and modifiers, window/document and custom events, input binding, styles, the `ready` block, diagnostics, the CLI reference, Studio features and troubleshooting, and the security model. Other files still depend on them:
   - `SPEC.md` line 3: "`README.md` is the tutorial".
   - `SPEC.md` Actions: built-in action forms are "documented in `README.md`" — they no longer are (only `CODE-HELP-GUIDE.md` lists them).
   - Studio's docs menu shows the short README as "Language Guide" (`scripts/build-studio.js` line 23).
2. **Medium — stale version wording.**
   - `CODE-HELP-GUIDE.md`: "LYNX 0.2.5 supports one default slot."
   - `MIGRATION.md` title: "Migrating from LYNX 0.1 to 0.2" (the file now covers up to 0.3.0).
   - `compiler/lynx.js` (LNX518 hint): "Recursive components are not supported in LYNX 0.2." (compiler string: Codex's area).
3. **Medium — mislabelled and mixed debugging docs.**
   - `LYNX-0.2.6-Debugging-Report.md` is titled "LYNX 0.3.0 Full Debugging Report".
   - `DEBUGGING.md` opens with the 0.2.1 Studio-preview fixes, then appends "0.3.0 lessons", and lists "ZIP path and CRC validation" as an automated check. No such check exists in this repository.
4. **Medium — internal agent handoff shipped to users.** Studio embeds `LUNA-DEVELOPMENT-HANDOFF.md` as "GPT Luna Handoff". Its release workflow (ZIP-based packaging) conflicts with the git and PR workflow in `AGENTS.md`.
5. **Low — `CHANGELOG.md` structure.** A "Studio documentation integration" section is orphaned after 0.2.0's Compatibility note; by content it belongs to 0.2.5. There is no "Unreleased" or 0.3.1 section yet.
6. **Low — references to files that don't exist.** `LYNX-Project-Roadmap.md` references `ROADMAP.md`, `CONTRIBUTING.md`, `docs/rfcs/` and `docs/decisions/`. `README.md`'s project layout omits `CODE-HELP-GUIDE.md`, `DEBUGGING.md`, the reports, the roadmap and `.github/`.
7. **Low — CLI usage is shown two ways.** `CODE-HELP-GUIDE.md` uses `lynx-cli.js app.lynx -o app.html`, while `README.md` uses `lynx-cli.js build ...`. Both work (`build` is the default), but beginners see two forms.
8. **Gaps in `SPEC.md` as an implementation reference.**
   - No individual diagnostic catalog: the compiler defines 66 codes (`LNX000`–`LNX999`, `LNXW01`–`LNXW02`), and none are listed individually.
   - No alias-to-tag table (for example, `text` → `p` and `row` → `div.lynx-row`).
   - No list of built-in action forms (see item 1).
   - Iteration over object entries is mentioned in README but not in the `each` grammar.
   - The `ready:` timing, the comment rules beyond full-line `//`, and the rule for an element with inline text *and* a child block are not stated.
9. **Low — `PLUGIN-GUIDE.md`.** It doesn't list the `LNX700`–`LNX707` codes individually and doesn't warn that `transformDocument` depends on the unstable internal AST (which `AGENTS.md` requires). Implementation note for Codex: `registerPlugin` mutates the caller's alias objects (`alias.classes = ...`).

## Findings: Studio first-run usability (Chromium only)

- On first load, Studio opens the Component Dashboard example, but the filename reads `untitled.lynx`.
- In the default example, the name field sits flush against the cards below it (spacing in the example, not Studio).
- The Docs tab offers the internal handoff document alongside user guides (see item 4).

## Proposals (need owner decision)

| # | Proposal | Area | Decision needed |
| --- | --- | --- | --- |
| P1 | Restore the tutorial as its own document (for example `docs/guide.md`), keep the README as a short introduction, and fix the SPEC and Studio references to point to it | Docs | Location and name; whether the README stays short |
| P2 | Add a diagnostic reference listing every `LNX` code with a failing example and a fix. Studio diagnostics could later link to it | Docs, Studio | Whether to add it in 0.3.1 |
| P3 | Add a docs-sample test that compiles every ` ```lynx ` block in the docs, so samples can't silently break (prototype run passed) | Tests (Codex owns) | Agreement, and Codex as implementer |
| P4 | Move internal history (handoff, debugging reports) to `docs/history/`, stop embedding the handoff in Studio, and replace it with a user-facing Troubleshooting page | Docs, Studio | Whether the handoff stays user-visible |
| P5 | Fix the stale version wording and changelog structure (items 2, 3, 5, 7) in one docs-only PR | Docs | None beyond normal review |
| P6 | Complete `SPEC.md` (item 8) once Codex's branch, which also touches `SPEC.md`, has merged | Spec | Review of each added rule; anything that changes meaning is escalated |
| P7 | Draft the module/import RFC under `docs/rfcs/` (roadmap "first objectives" item 7). Draft only, no implementation | RFC | Whether to start it now or after 0.3.1 |

## Coordination notes

- `codex/0.3.1-baseline` already adds `use` to the grammar, adds `LNX7xx` to `SPEC.md`, adds CI, and resyncs `playground.html`. I won't touch those.
- To avoid merge conflicts, I would wait for that branch to merge before editing `SPEC.md`.

## Compiler issues for Codex (found 2026-12-08, not fixed)

Both were found while documenting the diagnostic codes. Neither changes documented language behavior, and both are left for Codex to triage.

### C1. `LNX307` covers two unrelated errors

`compiler/lynx.js` raises `LNX307` both for incompatible event filters (`parseEventDescriptor`) and for an unrecognized view line (`parseElement`, around line 299). Tools and tests can't tell the two apart by code.

```text
view:
  main:
    = oops              -> LNX307 Could not understand view line “= oops”.

view:
  field:
    on input.enter:     -> LNX307 Keyboard key filters require keydown, keyup, or keypress.
      log 1
```

Possible fix: give the unrecognized-view-line error its own code. This changes a diagnostic code, so it needs a changelog and migration note. `SPEC.md` currently documents both meanings under `LNX307`.

### C2. `registerPlugin` mutates the caller's plugin object

`normalizePlugin` (around line 25) copies the plugin object, but not its `aliases` entries, and then assigns `alias.classes = ...` on the caller's own alias objects.

```js
const alias = { tag: "section" };
LYNX.registerPlugin({ name: "demo", aliases: { panel: alias } });
// alias is now { tag: "section", classes: [] }; the caller's object was changed
```

Possible fix: copy each alias (`{ ...alias, classes: [...] }`) when normalizing, and add a regression test.

## Owner decisions (2026-12-08)

- `LANGUAGE-GUIDE.md` at the repository root is the approved home and name for the tutorial.
- The optional colon forms `page:`, `lang:`, and `use:` are to be documented, not deprecated or rejected.
- The debugging report follows its own 0.3.0 label; it was renamed to `LYNX-0.3.0-Debugging-Report.md`.
