"use strict";
// Contract tests for the compiler stages in compiler/src/. Each stage states
// what it receives and returns at the top of its file; these tests pin that.
const assert = require("assert");
const { tokenize, MAX_DEPTH } = require("../compiler/src/tokenize");
const { LynxError, errorAt, normalizeError } = require("../compiler/src/diagnostics");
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

console.log(`Stage contract tests passed: ${passed}`);
