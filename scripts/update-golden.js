"use strict";
// Rewrites the golden files in test/golden/ from the current compiler.
// Run this only when a change to output or diagnostics is intended, and
// explain the resulting diff in the pull request.
//
// Everything is compiled and checked in memory first. Nothing is written
// unless every case still reports the code it is meant to test, so a failed
// run never leaves a half-updated baseline.
const fs = require("fs");
const path = require("path");
const { GOLDEN, exampleNames, compileExample, runCase } = require("../test/golden/shared.js");
const cases = require("../test/golden/diagnostic-cases.js");

const examples = exampleNames().map(name => ({ name, ...compileExample(name) }));

const results = {};
const problems = [];
for (const testCase of cases) {
  if (Object.hasOwn(results, testCase.name)) { problems.push(`Duplicate golden case name: ${testCase.name}`); continue; }
  const result = runCase(testCase);
  const got = result.ok ? result.warnings.map(w => w.code) : [result.diagnostic.code];
  if (!got.includes(testCase.code)) problems.push(`Case "${testCase.name}" should report ${testCase.code} but reported ${got.join(", ") || "nothing"}.`);
  results[testCase.name] = result;
}
if (problems.length) {
  console.error(`No golden files were written.\n${problems.join("\n")}`);
  process.exit(1);
}

const examplesDir = path.join(GOLDEN, "examples");
fs.mkdirSync(examplesDir, { recursive: true });
const keep = new Set(examples.map(e => e.name.replace(/\.lynx$/, ".html")));
for (const file of fs.readdirSync(examplesDir)) if (file.endsWith(".html") && !keep.has(file)) fs.unlinkSync(path.join(examplesDir, file));
const records = {};
for (const { name, html, record } of examples) {
  fs.writeFileSync(path.join(examplesDir, name.replace(/\.lynx$/, ".html")), html, "utf8");
  records[name] = record;
}
fs.writeFileSync(path.join(GOLDEN, "examples.json"), JSON.stringify(records, null, 2) + "\n", "utf8");
fs.writeFileSync(path.join(GOLDEN, "diagnostics.json"), JSON.stringify(results, null, 2) + "\n", "utf8");
console.log(`Updated ${examples.length} example outputs and ${cases.length} diagnostic cases.`);
