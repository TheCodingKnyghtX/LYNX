"use strict";
// Rewrites the golden files in test/golden/ from the current compiler.
// Run this only when a change to output or diagnostics is intended, and
// explain the resulting diff in the pull request.
const fs = require("fs");
const path = require("path");
const { GOLDEN, exampleNames, compileExample, runCase } = require("../test/golden/shared.js");
const cases = require("../test/golden/diagnostic-cases.js");

const examplesDir = path.join(GOLDEN, "examples");
fs.mkdirSync(examplesDir, { recursive: true });
const records = {};
for (const name of exampleNames()) {
  const { html, record } = compileExample(name);
  fs.writeFileSync(path.join(examplesDir, name.replace(/\.lynx$/, ".html")), html, "utf8");
  records[name] = record;
}
fs.writeFileSync(path.join(GOLDEN, "examples.json"), JSON.stringify(records, null, 2) + "\n", "utf8");

const results = {};
for (const testCase of cases) {
  if (Object.hasOwn(results, testCase.name)) throw new Error(`Duplicate golden case name: ${testCase.name}`);
  const result = runCase(testCase);
  const got = result.ok ? result.warnings.map(w => w.code) : [result.diagnostic.code];
  if (!got.includes(testCase.code)) throw new Error(`Case "${testCase.name}" should report ${testCase.code} but reported ${got.join(", ") || "nothing"}.`);
  results[testCase.name] = result;
}
fs.writeFileSync(path.join(GOLDEN, "diagnostics.json"), JSON.stringify(results, null, 2) + "\n", "utf8");
console.log(`Updated ${Object.keys(records).length} example outputs and ${cases.length} diagnostic cases.`);
