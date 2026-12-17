"use strict";
// Golden-output tests: the compiler must produce exactly the recorded HTML,
// warnings and diagnostics. They protect the 0.4.0 compiler stage split (#19)
// from changing behavior by accident. If a change is intended, run
// `node scripts/update-golden.js` and explain the diff in the pull request.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { GOLDEN, exampleNames, compileExample, runCase } = require("./golden/shared.js");
const cases = require("./golden/diagnostic-cases.js");

const UPDATE = "If this change is intended, run `node scripts/update-golden.js` and explain the diff in the pull request.";
const records = JSON.parse(fs.readFileSync(path.join(GOLDEN, "examples.json"), "utf8"));
const names = exampleNames();
assert.deepStrictEqual(names, Object.keys(records).sort(), `The examples folder and test/golden/examples.json list different files. ${UPDATE}`);
for (const name of names) {
  const expected = fs.readFileSync(path.join(GOLDEN, "examples", name.replace(/\.lynx$/, ".html")), "utf8");
  const { html, record } = compileExample(name);
  assert.strictEqual(html, expected, `Compiled output of examples/${name} changed. ${UPDATE}`);
  assert.deepStrictEqual(record, records[name], `Warnings or plugin list for examples/${name} changed. ${UPDATE}`);
}

const expected = JSON.parse(fs.readFileSync(path.join(GOLDEN, "diagnostics.json"), "utf8"));
assert.deepStrictEqual(cases.map(c => c.name).sort(), Object.keys(expected).sort(), `The diagnostic cases and test/golden/diagnostics.json differ. ${UPDATE}`);
for (const testCase of cases) {
  // JSON round-trip so the comparison matches what was recorded on disk.
  const actual = JSON.parse(JSON.stringify(runCase(testCase)));
  assert.deepStrictEqual(actual, expected[testCase.name], `Result for golden case "${testCase.name}" (${testCase.code}) changed. ${UPDATE}`);
}
console.log(`Golden tests passed: ${names.length} examples, ${cases.length} diagnostic cases.`);
