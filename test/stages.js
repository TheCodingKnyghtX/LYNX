"use strict";
// Contract tests for the compiler stages in compiler/src/. Each stage states
// what it receives and returns at the top of its file; these tests pin that.
const assert = require("assert");
const { tokenize, MAX_DEPTH } = require("../compiler/src/tokenize");
const { LynxError, errorAt, normalizeError } = require("../compiler/src/diagnostics");
const { parseDocument } = require("../compiler/src/parse");
const { loadPlugins, applyPlugins } = require("../compiler/src/plugins");
const { validateDocument, isDynamicValue } = require("../compiler/src/validate");
const { splitInterpolation } = require("../compiler/src/interpolation");
const { compileActions } = require("../compiler/src/actions");
const { generateDocument } = require("../compiler/src/generate");
const { VERSION } = require("../compiler/src/version");
const { buildRuntime } = require("../compiler/src/runtime");
const LYNX = require("../compiler/lynx.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; } catch (error) { console.error(`FAIL ${name}`); throw error; }
}
function context(source) {
  return { source, rawLines: source.replace(/\r\n?/g, "\n").split("\n"), warnings: [] };
}
function codeOf(fn) {
  try { fn(); } catch (error) { return error.code; }
  return null;
}

test("tokenize returns one token per meaningful line", () => {
  const source = 'page "x"\n\n// note\nview:\n  text: "Hi"';
  const tokens = tokenize(source, context(source));
  assert.deepStrictEqual(tokens, [
    { indent: 0, text: 'page "x"', raw: 'page "x"', line: 1, column: 1 },
    { indent: 0, text: "view:", raw: "view:", line: 4, column: 1 },
    { indent: 2, text: 'text: "Hi"', raw: '  text: "Hi"', line: 5, column: 3 }
  ]);
});

test("tokenize keeps line numbers after CRLF line breaks", () => {
  const source = "view:\r\n\r\n  text: \"Hi\"";
  assert.deepStrictEqual(tokenize(source, context(source)).map(t => t.line), [1, 3]);
});

test("tokenize warns about trailing whitespace without dropping the line", () => {
  const source = "view:  \n  text: \"Hi\"";
  const ctx = context(source);
  assert.strictEqual(tokenize(source, ctx).length, 2);
  assert.deepStrictEqual(ctx.warnings.map(w => [w.code, w.line]), [["LNXW01", 1]]);
});

test("tokenize errors: tabs, line separators, depth", () => {
  const tab = "view:\n\ttext: \"Hi\"";
  assert.strictEqual(codeOf(() => tokenize(tab, context(tab))), "LNX101");
  const sep = "view:\n  text: \"a\u2028b\"";
  assert.strictEqual(codeOf(() => tokenize(sep, context(sep))), "LNX111");
  let deep = "view:\n";
  for (let i = 1; i <= MAX_DEPTH + 1; i += 1) deep += " ".repeat(i) + "div:\n";
  assert.strictEqual(codeOf(() => tokenize(deep, context(deep))), "LNX110");
});

test("diagnostics: errorAt carries position and source line", () => {
  const ctx = context("view:\n  oops");
  const error = errorAt(ctx, "LNX309", "Bad line.", 2, 3, "Fix it.");
  assert.ok(error instanceof LynxError);
  assert.strictEqual(error.sourceLine, "  oops");
  assert.deepStrictEqual(error.toDiagnostic(), { severity: "error", code: "LNX309", message: "Bad line.", line: 2, column: 3, endColumn: 3, hint: "Fix it." });
  assert.strictEqual(normalizeError(new TypeError("boom")).code, "LNX999");
});

test("the bundle exposes the same LynxError class the stages throw", () => {
  try { LYNX.compile("view:\n\ttext: \"Hi\""); assert.fail("expected an error"); }
  catch (error) { assert.ok(error instanceof LYNX.LynxError); assert.strictEqual(error.code, "LNX101"); }
});

function parse(source) {
  const ctx = context(source);
  return parseDocument(tokenize(source, ctx), ctx);
}

test("parseDocument returns every top-level section, with defaults", () => {
  const doc = parse('view:\n  text: "Hi"');
  assert.deepStrictEqual(Object.keys(doc), ["title", "lang", "uses", "states", "computed", "actions", "components", "styles", "view", "ready", "line"]);
  assert.strictEqual(doc.title, "LYNX App");
  assert.strictEqual(doc.lang, "en");
});

test("parseDocument records declarations with their lines", () => {
  const doc = parse('page "Shop"\nuse "toolkit"\nstate count = 0\ncomputed double = count * 2\naction add(n):\n  set count = count + n\nready:\n  log "hi"\nview:\n  text: "{count}"');
  assert.strictEqual(doc.title, "Shop");
  assert.deepStrictEqual(doc.uses.map(u => [u.name, u.line]), [["toolkit", 2]]);
  assert.deepStrictEqual(doc.states.map(s => [s.name, s.expression, s.line]), [["count", "0", 3]]);
  assert.deepStrictEqual(doc.computed.map(c => [c.name, c.expression]), [["double", "count * 2"]]);
  assert.deepStrictEqual(doc.actions[0].params, ["n"]);
  assert.deepStrictEqual(doc.actions[0].actions.map(a => [a.text, a.line]), [["set count = count + n", 6]]);
  assert.deepStrictEqual(doc.ready.map(a => a.text), ['log "hi"']);
});

test("parseDocument resolves built-in aliases but leaves other tags as written", () => {
  const doc = parse('view:\n  row.card:\n    text: "Hi"\n    Badge:\n      prop label: "x"');
  const row = doc.view[0];
  assert.strictEqual(row.type, "element");
  assert.strictEqual(row.tag, "div");
  assert.deepStrictEqual(row.classes, ["lynx-row", "card"]);
  assert.strictEqual(row.children[0].tag, "p");
  assert.strictEqual(row.children[1].originalTag, "Badge");
  assert.deepStrictEqual(row.children[1].children.map(n => n.type), ["prop"]);
});

test("parseDocument builds control flow, events, binds and styles", () => {
  const doc = parse('state items = []\nstate name = ""\nstyles:\n  .card:\n    color: red\nview:\n  if items.length:\n    each item in items:\n      text: "{item}"\n  else:\n    input:\n      bind value.trim: name\n      on click.prevent:\n        log "x"');
  assert.deepStrictEqual(doc.styles[0].items.map(i => [i.type, i.property, i.value]), [["declaration", "color", "red"]]);
  assert.deepStrictEqual(doc.view.map(n => n.type), ["if", "else"]);
  assert.strictEqual(doc.view[0].children[0].type, "each");
  assert.strictEqual(doc.view[0].children[0].item, "item");
  const input = doc.view[1].children[0];
  const bind = input.children.find(n => n.type === "bind");
  assert.deepStrictEqual([bind.property, bind.modifiers, bind.name], ["value", ["trim"], "name"]);
  const event = input.children.find(n => n.type === "event");
  assert.deepStrictEqual(event.actions.map(a => a.text), ['log "x"']);
});

test("parseDocument checks shape only: unknown names are left for stage 5", () => {
  assert.doesNotThrow(() => parse('view:\n  text: "{missing}"\n  Nope:'));
  assert.strictEqual(codeOf(() => parse("bogus thing")), "LNX105");
});

test("loadPlugins returns the used plugins in use order, or LNX701", () => {
  const ctx = context('use "b"\nuse "a"\nview:\n  box:');
  const doc = parseDocument(tokenize(ctx.source, ctx), ctx);
  const plugins = loadPlugins(doc, ctx, [{ name: "a" }, { name: "b", version: "2.0.0" }, { name: "unused" }]);
  assert.deepStrictEqual(plugins.map(x => [x.name, x.version]), [["b", "2.0.0"], ["a", "0.0.0"]]);
  assert.strictEqual(codeOf(() => loadPlugins(doc, ctx, [{ name: "a" }])), "LNX701");
});

test("loadPlugins points plugin definition errors at the use line", () => {
  const ctx = context('view:\n  box:\nuse "bad"');
  const doc = parseDocument(tokenize(ctx.source, ctx), ctx);
  try { loadPlugins(doc, ctx, [{ name: "bad", aliases: { Bad: { tag: "div" } } }]); assert.fail("expected an error"); }
  catch (error) { assert.strictEqual(error.code, "LNX702"); assert.strictEqual(error.line, 3); }
});

test("applyPlugins applies aliases before transforms, in place", () => {
  const ctx = context('use "p"\nview:\n  card.big:');
  const doc = parseDocument(tokenize(ctx.source, ctx), ctx);
  let seen = null;
  ctx.plugins = loadPlugins(doc, ctx, [{ name: "p", aliases: { card: { tag: "section", classes: ["card"] } }, transformDocument(d, info) { seen = [d.view[0].tag, info.version]; } }]);
  applyPlugins(doc, ctx, "9.9.9");
  assert.deepStrictEqual(seen, ["section", "9.9.9"]);
  assert.deepStrictEqual(doc.view[0].classes, ["card", "big"]);
});

test("applyPlugins errors: alias clash LNX706, failed transform LNX704", () => {
  const ctx = context('use "p"\nview:\n  box:');
  const doc = parseDocument(tokenize(ctx.source, ctx), ctx);
  ctx.plugins = loadPlugins(doc, ctx, [{ name: "p", aliases: { row: { tag: "div" } } }]);
  assert.strictEqual(codeOf(() => applyPlugins(doc, ctx, "0")), "LNX706");
  ctx.plugins = loadPlugins(doc, ctx, [{ name: "p", transformDocument() { throw new Error("nope"); } }]);
  assert.strictEqual(codeOf(() => applyPlugins(doc, ctx, "0")), "LNX704");
});

function check(source, plugins = []) {
  const ctx = context(source);
  const doc = parseDocument(tokenize(source, ctx), ctx);
  ctx.plugins = loadPlugins(doc, ctx, plugins);
  applyPlugins(doc, ctx, "0");
  validateDocument(doc, ctx);
  ctx.doc = doc;
  return ctx;
}

test("validateDocument returns nothing for a valid page and records warnings", () => {
  const ctx = check('page "x"\nstate n = 0\nview:\n  buton: "x"\n  button: "+"\n    on click:\n      increment n');
  assert.deepStrictEqual(ctx.warnings.map(w => w.code), ["LNXW05"]);
});

test("validateDocument raises the stage 5 errors, not parse errors", () => {
  assert.strictEqual(codeOf(() => check('view:\n  text: "{missing"')), "LNX514");
  assert.strictEqual(codeOf(() => check('view:\n  text: "Hi"\n    box:')), "LNX525");
  assert.strictEqual(codeOf(() => check('view:\n  button:\n    text: "Save"')), "LNX530");
  assert.strictEqual(codeOf(() => check('state h = ""\nview:\n  box:\n    @onclick: "{h}"')), "LNX526");
  assert.strictEqual(codeOf(() => check('state items = []\nview:\n  each event in items:\n    text: "x"')), "LNX528");
});

test("validateDocument checks components as they render, after plugin aliases", () => {
  const source = 'use "p"\ncomponent Line():\n  card:\nview:\n  text: "Hi"\n    Line:';
  assert.strictEqual(codeOf(() => check(source, [{ name: "p", aliases: { card: { tag: "section" } } }])), "LNX525");
  assert.doesNotThrow(() => check(source, [{ name: "p", aliases: { card: { tag: "span" } } }]));
});

test("isDynamicValue tells fixed values from ones with expressions", () => {
  assert.strictEqual(isDynamicValue('"plain"'), false);
  assert.strictEqual(isDynamicValue('"a {b}"'), true);
  assert.strictEqual(isDynamicValue("{b}"), true);
});

test("splitInterpolation returns text and expression parts, or null", () => {
  assert.deepStrictEqual(splitInterpolation("Hi {name}!"), [{ type: "text", value: "Hi " }, { type: "expr", value: "name" }, { type: "text", value: "!" }]);
  assert.deepStrictEqual(splitInterpolation("\\{x\\}"), [{ type: "text", value: "{x}" }]);
  assert.strictEqual(splitInterpolation("bad }"), null);
});

test("compileActions turns steps into JavaScript, including plugin actions", () => {
  const steps = ["set a = 1", "toggle b", "increment c by 2", "go link"].map(text => ({ text }));
  assert.strictEqual(compileActions(steps), "a = 1; b = !(b); c += (2); window.location.href = __url(link);");
  const plugin = { name: "p", actions: { beep: () => "beep();" } };
  assert.strictEqual(compileActions([{ text: "beep" }], { plugins: [plugin] }), "beep();");
});

test("generateDocument returns one deterministic HTML document", () => {
  const source = 'page "Shop"\nstate n = 0\nstyles:\n  .big:\n    color: red\nview:\n  text.big: "{n}"';
  const html = (opts) => { const ctx = check(source); return generateDocument(ctx.doc, ctx, opts); };
  const a = html({}), b = html({});
  assert.strictEqual(a, b);
  assert.ok(a.startsWith("<!doctype html>\n<html lang=\"en\">"));
  assert.ok(a.includes("<title>Shop</title>"));
  assert.ok(a.includes(".big {") && a.includes("color: red;"));
  assert.ok(a.includes(`<meta name="generator" content="LYNX ${VERSION}">`));
  assert.ok(!html({ generatorComment: false }).includes('name="generator"'));
  assert.strictEqual(a, LYNX.compile(source));
});

test("generateDocument escapes </script and </style inside the page", () => {
  const ctx = check('page "x"\nstate s = "</script>"\nview:\n  text: "{s}"');
  const out = generateDocument(ctx.doc, ctx, {});
  assert.strictEqual(out.split("</script>").length - 1, 1);
});

test("buildRuntime fills its parts into one valid script", () => {
  const parts = { states: "let n = (0);", namedActions: "function add() { n += 1; }", computedDeclarations: "let d;", computed: "d = (n * 2);", bodyTemplate: "<p>${__esc(d)}</p>", ready: "add();", hasReady: true, pluginRuntime: "" };
  const runtime = buildRuntime(parts);
  assert.doesNotThrow(() => new Function(runtime));
  for (const key of ["states", "namedActions", "computed", "ready"]) assert.ok(runtime.includes(parts[key]), key);
  assert.ok(runtime.includes("add(); __queueRender();"));
  assert.ok(!buildRuntime({ ...parts, hasReady: false }).includes("add(); __queueRender();"));
});

console.log(`Stage contract tests passed: ${passed}`);
