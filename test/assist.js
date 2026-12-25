"use strict";
// Editor help (compiler/lynx-assist.js) and the compiler's quick fixes.
const assert = require("assert");
const LYNX = require("../compiler/lynx.js");
const A = require("../compiler/lynx-assist.js");

// ---- Compiler: "Did you mean" hints carry a fix an editor can apply ----
const fixCases = [
  ["LNX105", 'stat count = 0\nview:\n  text: "x"', { line: 1, find: "stat", replace: "state" }],
  ["LNX302", 'page "a"\nview:\n  button: "x"\n    on click.prevnt:\n      log 1', { line: 4, find: "prevnt", replace: "prevent" }],
  ["LNX506", 'page "a"\ncomponent Card(title):\n  p: "{title}"\nview:\n  Crad:\n    prop title: "x"', { line: 5, find: "Crad", replace: "Card" }],
  ["LNX508", 'page "a"\ncomponent Card(title):\n  p: "{title}"\nview:\n  Card:\n    prop titel: "x"', { line: 6, find: "titel", replace: "title" }],
  ["LNX512", 'page "a"\nstate name = ""\nview:\n  field:\n    bind value: nmae', { line: 5, find: "nmae", replace: "name" }],
  ["LNX513", 'page "a"\nstate name = ""\nview:\n  field:\n    bind value.trm: name', { line: 5, find: "trm", replace: "trim" }],
  ["LNX529", 'page "a"\nstate name = ""\nview:\n  field:\n    bind valeu: name', { line: 5, find: "valeu", replace: "value" }],
  ["LNX602", 'page "a"\nstate count = 0\nview:\n  button: "x"\n    on click:\n      incremnt count', { line: 6, find: "incremnt", replace: "increment" }],
  ["LNX602", 'page "a"\nstate count = 0\naction add():\n  log "x"\n  togle count\nview:\n  text: "x"', { line: 5, find: "togle", replace: "toggle" }],
  ["LNXW05", 'page "a"\nview:\n  buton.primary: "x"', { line: 3, find: "buton", replace: "button" }],
];
for (const [code, source, expected] of fixCases) {
  const diagnostic = LYNX.validate(source).diagnostics.find(d => d.code === code);
  assert(diagnostic, `${code} should be reported for:\n${source}`);
  assert(diagnostic.fix, `${code} should carry a fix`);
  for (const key of Object.keys(expected)) assert.strictEqual(diagnostic.fix[key], expected[key], `${code} fix.${key}`);
  assert(/Did you mean “/.test(diagnostic.hint), `${code} hint says "Did you mean"`);
  const applied = A.applyFix(source, diagnostic.fix);
  assert(applied, `${code} fix applies`);
  const after = LYNX.validate(applied.text);
  assert(!after.diagnostics.some(d => d.code === code && d.line === expected.line), `${code} is gone after the fix:\n${applied.text}\n${JSON.stringify(after.diagnostics)}`);
}
// Review findings on PR 41: the fix targets the diagnosed token, not an earlier copy of the word.
{
  const src = 'page "a"\nstate vale = ""\nview:\n  field:\n    bind value: value';
  const d = LYNX.validate(src).diagnostics[0];
  assert.strictEqual(d.code, "LNX512"); assert.strictEqual(d.fix.column, 17);
  assert.strictEqual(A.applyFix(src, d.fix).text.split("\n")[4], "    bind value: vale");
}
// A valid statement isn't blamed for a syntax error elsewhere in the block.
{
  const d = LYNX.validate('page "a"\nstate tog = 0\naction bump():\n  tog += 1\n  const bad =\nview:\n  text: "x"').diagnostics[0];
  assert.strictEqual(d.code, "LNX602"); assert(!d.fix, "no fix for tog += 1");
  const d2 = LYNX.validate('page "a"\nstate tog = 0\naction bump():\n  tog = tog + 1\n  incremnt tog\nview:\n  text: "x"').diagnostics[0];
  assert.strictEqual(d2.fix.find, "incremnt"); assert.strictEqual(d2.fix.line, 5);
}
// Valid SVG and MathML elements don't get the misspelled-element warning.
assert.deepStrictEqual(LYNX.validate('page "a"\nview:\n  svg:\n    circle:\n      animate:\n        @attributeName: "r"\n    set:\n    metadata:\n    view:\n    fegaussianblur:\n  math:\n    mi: "x"').diagnostics, []);
// The compile error object carries the same fix as validate() does.
try { LYNX.compile('stat count = 0\nview:\n  text: "x"'); assert.fail("should throw"); }
catch (error) { assert.deepStrictEqual(error.toDiagnostic().fix, { line: 1, column: 1, find: "stat", replace: "state" }); }
// No fix when nothing is close, and diagnostics without one keep their old shape.
const far = LYNX.validate('page "a"\nview:\n  zzqx: "x"').diagnostics[0];
assert.strictEqual(far.code, "LNXW05"); assert(!("fix" in far));
assert(!("fix" in LYNX.validate('page "a"\nview:\n  button ???').diagnostics[0]));
// Custom elements (with a dash), aliases, SVG and plugin aliases don't get LNXW05.
assert.deepStrictEqual(LYNX.validate('page "a"\nview:\n  my-widget: "x"\n  row:\n    text: "x"\n  svg:\n    circle:\n      @r: "4"').diagnostics, []);
assert.deepStrictEqual(LYNX.validate('page "a"\nuse "lynx-toolkit"\nview:\n  panel:\n    badge: "x"', { plugins: [require("../plugins/lynx-toolkit.js")] }).diagnostics, []);
// A real JavaScript statement in an action is never "corrected".
assert.strictEqual(LYNX.validate('page "a"\nview:\n  button: "x"\n    on click:\n      return ???').diagnostics[0].fix, undefined);
// A stale fix (the word moved or changed) is refused, not misapplied.
assert.strictEqual(A.applyFix("state x = 1", { line: 1, column: 1, find: "stat", replace: "state" }), null);
assert.strictEqual(A.applyFix("a\nb", { line: 9, column: 1, find: "a", replace: "b" }), null);
assert.strictEqual(A.applyFix('  x buton: "a"', { line: 1, column: 3, find: "buton", replace: "button" }), null, "a fix whose column no longer matches is refused");
assert.strictEqual(A.applyFix('  x buton: "a"', { line: 1, find: "buton", replace: "button" }).text, '  x button: "a"', "without a column, the word is found on the line");
// Already fixed by hand: the old fix must not touch the other "value" on the line.
assert.strictEqual(A.applyFix("    bind value: vale", { line: 1, column: 17, find: "value", replace: "vale" }), null);
// vocabulary() returns copies.
const vocab = LYNX.vocabulary(); vocab.topLevel.push("oops");
assert(!LYNX.vocabulary().topLevel.includes("oops"));

// ---- Autocomplete ----
const BASE = 'page "a"\nstate count = 0\nstate name = ""\ncomputed doubled = count * 2\naction add(n):\n  increment count by n\n' +
  'component Card(title, tone = "x"):\n  article.card:\n    h2: "{title}"\n    slot:\nstyles:\n  .card:\n    padding: 1rem\n';
function labels(textWithCaret, options) {
  const at = textWithCaret.indexOf("|"); const text = textWithCaret.replace("|", "");
  const result = A.complete(text, at, options);
  return result ? result.items.map(i => i.label) : [];
}
const first = (t, o) => labels(t, o)[0];
assert.deepStrictEqual(labels("st|"), ["state", "styles:"]);
assert.strictEqual(first(BASE + "vi|"), "view:");
assert.strictEqual(first(BASE + "view:\n  bu|"), "button");
assert.strictEqual(first(BASE + "view:\n  main:\n    Ca|"), "Card", "components from this file");
assert.deepStrictEqual(labels(BASE + 'view:\n  button: "x"\n    on cl|'), ["click", "dblclick"]);
assert.deepStrictEqual(labels(BASE + 'view:\n  button: "x"\n    on click.pr|'), ["prevent"]);
assert(labels(BASE + "view:\n  field:\n    on keydown.|").includes("enter"), "key filters after keyboard events");
assert(!labels(BASE + 'view:\n  button: "x"\n    on click.|').includes("enter"), "no key filters after click");
assert(labels(BASE + 'view:\n  button: "x"\n    on click.|').includes("left"), "mouse buttons after click");
assert.strictEqual(first(BASE + 'view:\n  button: "x"\n    on click:\n      inc|'), "increment");
assert.deepStrictEqual(labels(BASE + 'view:\n  button: "x"\n    on click:\n      increment c|'), ["count"]);
assert.strictEqual(first(BASE + 'view:\n  button: "x"\n    on click:\n      ev|'), "event", "event inside on blocks");
assert.deepStrictEqual(labels(BASE + 'view:\n  text: "Hi {co|'), ["count"]);
assert.deepStrictEqual(labels(BASE + 'view:\n  text: "Hi co|'), [], "no suggestions in plain text");
assert.deepStrictEqual(labels(BASE + "view:\n  field:\n    bind v|"), ["value"]);
assert.deepStrictEqual(labels(BASE + "view:\n  field:\n    bind value.|"), ["trim", "number", "lazy"]);
assert.deepStrictEqual(labels(BASE + "view:\n  field:\n    bind value.trim.|"), ["number", "lazy"], "used modifiers are left out");
assert.deepStrictEqual(labels(BASE + "view:\n  field:\n    bind value: n|"), ["name"], "bind offers state only");
assert.deepStrictEqual(labels(BASE + "view:\n  field:\n    bind value: d|"), [], "computed values can't be bound");
assert.strictEqual(first(BASE + "view:\n  img:\n    @s|"), "src");
assert.deepStrictEqual(labels(BASE + "view:\n  Card:\n    prop t|"), ["title", "tone"]);
assert.deepStrictEqual(labels(BASE + "view:\n  div.c|"), ["card"], "classes from styles");
assert.strictEqual(first(BASE + 'view:\n  each item in items:\n    text: "{it|'), "item", "loop variables");
assert.strictEqual(first(BASE + "component Box(label):\n  p: \"{la|"), "label", "component parameters");
assert.strictEqual(first(BASE + "view:\n  if co|"), "count");
assert.strictEqual(first("styles:\n  body:\n    font-s|"), "font-size");
assert.strictEqual(first("styles:\n  body:\n    display: f|"), "flex");
assert.strictEqual(first("styles:\n  bo|"), "body");
assert.strictEqual(first("ready:\n  lo|"), "log");
assert.deepStrictEqual(labels(BASE + "view:\n  // bu|"), [], "no suggestions in comments");
assert.deepStrictEqual(labels(BASE + "view:\n  |"), [], "an empty line stays quiet");
assert(labels(BASE + "view:\n  |", { force: true }).length > 10, "Ctrl+Space lists everything");
assert.deepStrictEqual(labels(BASE + "view:\n  button|"), [], "a finished word closes the list");
assert.deepStrictEqual(labels(BASE + 'view:\n  text: "{user.na|'), [], "properties of unknown objects aren't guessed");

// Accepting replaces the whole word and puts the caret in the right place.
{
  const text = BASE + "view:\n  Ca"; const result = A.complete(text, text.length);
  const done = A.accept(text, result, result.items.find(i => i.label === "Card"));
  assert(done.text.endsWith("view:\n  Card:\n    prop title: "), "required props are filled in");
  assert.strictEqual(done.cursor, done.text.length);
  const mid = BASE + 'view:\n  butt: "x"'; const at = mid.indexOf("butt") + 2;
  const r2 = A.complete(mid, at); const d2 = A.accept(mid, r2, r2.items[0]);
  assert(d2.text.endsWith('view:\n  button: "x"'), "an existing colon isn't doubled: " + d2.text.slice(-20));
  // Completing an existing use keeps what follows it (Codex review on PR 41).
  const use = BASE + 'view:\n  Card:\n    prop title: "Existing"'; const at2 = use.indexOf("Card:\n    prop") + 2;
  const r4 = A.complete(use, at2); const d4 = A.accept(use, r4, r4.items.find(i => i.label === "Card"));
  assert.strictEqual(d4.text, use, "an existing component use isn't given a second set of props");
  const call = BASE + 'view:\n  button: "x"\n    on click:\n      add(1)'; const at3 = call.lastIndexOf("add(1)") + 2;
  const r5 = A.complete(call, at3); const d5 = A.accept(call, r5, r5.items.find(i => i.label === "add"));
  assert(d5.text.endsWith("      add(1)"), "an existing call keeps its arguments: " + d5.text.slice(-12));
  const expr = BASE + 'view:\n  text: "{ad(2)}"'; const at4 = expr.indexOf("ad(2)") + 2;
  const r6 = A.complete(expr, at4); const d6 = A.accept(expr, r6, r6.items.find(i => i.label === "add"));
  assert(d6.text.endsWith('{add(2)}"'), "calls inside {} keep their arguments too");
  // A minus sign after the caret isn't part of the name (Codex review on PR 41).
  const minus = BASE + 'view:\n  text: "{count-1}"'; const at5 = minus.indexOf("count-1") + 2;
  const r7 = A.complete(minus, at5); const d7 = A.accept(minus, r7, r7.items.find(i => i.label === "count"));
  assert(d7.text.endsWith('{count-1}"'), "a minus sign after the name is kept: " + d7.text.slice(-12));
  // Commas inside default values don't make extra props.
  const quoted = 'page "a"\ncomponent Card(title = "a,b", size = f(1, 2), label):\n  p: "{title}"\nview:\n  Ca';
  const r8 = A.complete(quoted, quoted.length); const d8 = A.accept(quoted, r8, r8.items.find(i => i.label === "Card"));
  assert(d8.text.endsWith("  Card:\n    prop label: "), "only the real required prop is scaffolded: " + JSON.stringify(d8.text.slice(-40)));
  assert.deepStrictEqual(labels(quoted.replace(/  Ca$/, "  Card:\n    prop |")), ["title", "size", "label"]);
  // With more code after the word, only the word changes.
  for (const [text, word, label] of [[BASE + 'view:\n  button.primary: "Click"', "button.primary", "button"], ['page "a"\nstate count = 0\nview:\n  text: "x"', "state count", "state"], ['page "Hi"\nview:\n  text: "x"', 'page "Hi"', "page"]]) {
    const at = text.indexOf(word) + 2; const r = A.complete(text, at, { force: true }); const choice = r.items.find(i => i.label === label);
    assert(choice, label); assert.strictEqual(A.accept(text, r, choice).text, text, `completing ${label} in place leaves the line unchanged`);
  }
  const elseIf = BASE + 'view:\n  if count:\n    text: "a"\n  else if count > 2:\n    text: "b"'; const at6 = elseIf.indexOf("else if") + 3;
  const r9 = A.complete(elseIf, at6); const d9 = A.accept(elseIf, r9, r9.items.find(i => i.label === "else if"));
  assert.strictEqual(d9.text, elseIf, "completing else if in place keeps the condition");
  const greet = 'page "a"\naction greet():\n  log 1\nview:\n  text: "{gr}"'; const at7 = greet.indexOf("{gr") + 3;
  const r10 = A.complete(greet, at7); const d10 = A.accept(greet, r10, r10.items.find(i => i.label === "greet"));
  assert(d10.text.endsWith('"{greet()}"'), "an action inside {} still gets its parentheses: " + d10.text.slice(-14));
  const act = BASE + 'view:\n  button: "x"\n    on click:\n      increment count'; const at8 = act.lastIndexOf("increment") + 3;
  const r11 = A.complete(act, at8); assert.strictEqual(A.accept(act, r11, r11.items.find(i => i.label === "increment")).text, act, "completing a built-in action in place keeps its argument");
  const top = "sta"; const r3 = A.complete(top, 3); const d3 = A.accept(top, r3, r3.items[0]);
  assert.strictEqual(d3.text, "state  = "); assert.strictEqual(d3.cursor, 6, "caret lands where the name goes");
}
// Smart Enter.
assert.strictEqual(A.newlineIndent("view:", 5), "  ");
assert.strictEqual(A.newlineIndent("view:\n  main:", 13), "    ");
assert.strictEqual(A.newlineIndent('view:\n  text: "a"', 15), "  ");
assert.strictEqual(A.newlineIndent('view:\n  text: "a:', 17), "  ", "a colon inside a string doesn't indent");
assert.strictEqual(A.newlineIndent("// note:", 8), "");
// Robustness: every position of every example gives a result or null, never an exception.
const fs = require("fs"); const path = require("path");
// Element suggestions: common HTML first, rare SVG/MathML/old tags last; SVG parts rank first inside svg:.
{
  const labels = src => A.complete(src, src.length).items.map(i => i.label);
  const order = (list, earlier, later) => assert(list.indexOf(earlier) >= 0 && list.indexOf(later) > list.indexOf(earlier), `${earlier} before ${later}: ${list.slice(0, 8).join(" ")}`);
  const sec = labels('page "a"\nview:\n  sec');
  assert.strictEqual(sec[0], "section");
  order(sec, "select", "fespecularlighting"); order(sec, "search", "semantics");
  const inp = labels('page "a"\nview:\n  inp');
  assert.deepStrictEqual(inp.slice(0, 2), ["input", "fedisplacementmap"]);
  const ma = labels('page "a"\nview:\n  ma');
  order(ma, "main", "mask"); order(ma, "map", "mask");
  const svgCi = labels('page "a"\nview:\n  svg:\n    ci');
  assert.strictEqual(svgCi[0], "circle", "SVG parts rank first inside svg:");
  const outCi = labels('page "a"\nview:\n  ci');
  order(outCi, "cite", "circle");
  { const t = 'page "a"\nview:\n  svg:\n    ci'; assert.strictEqual(A.complete(t, t.length).items[0].detail, "SVG"); }
  // An exact name stays first, and prefix matches stay ahead of contains/fuzzy matches, whatever their tier.
  const first = (prefix, pre = "") => { const t = 'page "a"\nview:\n  ' + pre + prefix; return A.complete(t, t.length, { force: true }).items[0].label; };
  for (const name of ["caption", "del", "area", "body", "head", "b", "u", "i", "s", "set", "mn", "tt"]) assert.strictEqual(first(name), name, `exact ${name} first`);
  order(labels('page "a"\nview:\n  out'), "output", "blockquote");
  order(labels('page "a"\nview:\n  ab'), "abbr", "label");
  order(labels('page "a"\nview:\n  in'), "ins", "bind");
  order(labels('page "a"\nview:\n  ate'), "template", "article"); // contains matches stay ahead of fuzzy ones
  // Labels: only real MathML is "MathML", only real SVG parts are "SVG".
  const detail = (name) => { const t = 'page "a"\nview:\n  ' + name; return A.complete(t, t.length, { force: true }).items.find(i => i.label === name).detail; };
  for (const [name, d] of [["marquee", "HTML"], ["meta", "HTML"], ["fencedframe", "HTML"], ["menu", "HTML"], ["semantics", "MathML"], ["mrow", "MathML"], ["math", "MathML"], ["fegaussianblur", "SVG"], ["circle", "SVG"]]) assert.strictEqual(detail(name), d, `${name} is ${d}`);
  // svg context: shorthand selectors and nested children count; foreignobject and svgx don't.
  assert.strictEqual(first("st", "svg:\n    "), "stop", "SVG parts rank first inside svg:");
  assert.strictEqual(first("ci", "svg.icon#logo:\n    "), "circle");
  assert.strictEqual(first("ci", "svg:\n    g:\n      "), "circle");
  assert.strictEqual(first("ci", "svgx:\n    "), "cite");
  order(labels('page "a"\nview:\n  svg:\n    foreignobject:\n      di'), "div", "discard");
  // Ctrl+Space with nothing typed: common elements come before rare ones.
  { const t = 'page "a"\nview:\n  '; const all = A.complete(t, t.length, { force: true, limit: 400 }).items.map(i => i.label); order(all, "div", "fegaussianblur"); order(all, "section", "semantics"); }
}

for (const file of fs.readdirSync(path.join(__dirname, "../examples")).filter(f => f.endsWith(".lynx"))) {
  const text = fs.readFileSync(path.join(__dirname, "../examples", file), "utf8");
  for (let i = 0; i <= text.length; i += 1) { const r = A.complete(text, i); if (r) assert(r.from <= i && r.to >= i && r.items.length, `${file}@${i}`); A.complete(text, i, { force: true }); }
}
console.log(`Editor help tests passed: ${fixCases.length} quick fixes, autocomplete contexts, smart Enter, and every caret position in every example.`);
