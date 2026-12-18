# RFC 0002: Literal braces and braces inside interpolations

- Status: Accepted
- Author: Claude Code
- Owner decision date: 2026-12-18 (escape style chosen in the project thread; RFC recorded after Codex's review on PR #23)
- Related issues: #19, PR #23

## 1. Problem and target users

In quoted text, `{expression}` inserts a value. Beginners had no way to show a literal `{` or `}`, for example to explain LYNX itself in a page. Expressions also couldn't contain a brace, so `{'}'}` and `{ {a: 1}.a }` failed with `LNX601`.

## 2. Proposed syntax and semantics

- `\{` and `\}` in quoted text (text, titles, attribute values, plugin strings) produce a literal `{` or `}`.
- Inside `{ ... }`, braces in strings, template literals and object literals don't end the expression.
- An empty `{}` stays literal text, as in 0.3.
- **Compatibility rule:** text with no `\{` or `\}` that compiled in 0.3 keeps its exact 0.3 meaning. The compiler first tries the 0.3 reading (each brace-free `{...}` is a value, other braces are literal). It uses the new scanner only when the text has a backslash-brace or the 0.3 reading fails.
- A `}` with no matching `{` is `LNX514`, as before.

## 3. Beginner-facing examples

```lynx
page "Braces"
state name = "Ada"
state level = "high"
view:
  // Shows: Write {name} to insert a value
  text: "Write \{name\} to insert a value"
  // Shows: Hello Ada
  text: "Hello {name}"
  // Shows: 3
  text: "{ {low: 1, high: 3}[level] }"
  // Shows: a {Ada} b (same as 0.3)
  text: "a {{name}} b"
```

## 4. Parsing and ambiguity analysis

The backslash is only special right before a brace, so `C:\temp` and `\n` are unchanged. A backslash before a backslash is not an escape, so there is no way to write a literal backslash right before an interpolation; `{'\\'}{name}` works for that rare case. Inside an expression, the scanner tracks quotes, template literals (including `${...}`) and brace depth. When the next `}` closes a brace-free expression that parses, that reading wins, so regex literals and comments containing quotes keep working.

## 5. Runtime and compiler implications

Compile-time only. `splitInterpolation` is shared by text, attribute values, raw strings, interpolation validation and dynamic-value detection, so they all agree. No runtime change.

## 6. Diagnostics and failure modes

No new codes. `LNX514` for unbalanced braces, `LNX601` for an expression that doesn't parse.

## 7. Security and trust boundaries

None changed. Interpolated values are still escaped with `__esc` and `__attr`. Escaped braces are literal text and are HTML-escaped like any other text.

## 8. Backward compatibility and migration

Checked by comparing 0.3.1 and this change on every string of up to 6 characters drawn from `\`, `{`, `}`, `a`, `'` and space:

- Text without `\{` or `\}` that compiled in 0.3 renders identically, and none of it newly fails.
- Text containing `\{` or `\}` changes meaning: the backslash is dropped and the brace is literal. In 0.3, `\{name}` showed a backslash before the value; now it is `LNX514` (the `}` is unmatched). Fix: remove the backslash, or use `{'\\'}{name}`.

`MIGRATION.md` describes this under 0.3.1 to 0.3.2.

## 9. Alternatives considered

- Doubled braces `{{` and `}}` (Python, C#): rejected because they look like Vue and Handlebars interpolation and would change the 0.3 meaning of `{{name}}`.
- No escape: rejected because the owner wants literal braces to be possible.

## 10. Required tests and documentation

Tests in `test/security.js` (section 11) and the golden diagnostics. Documented in `SPEC.md`, `LANGUAGE-GUIDE.md`, `MIGRATION.md` and `CHANGELOG.md`.

## 11. Open questions

None.
