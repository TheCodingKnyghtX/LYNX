"use strict";
// Shared by test/golden.js and scripts/update-golden.js so both compile
// golden inputs the same way.
const fs = require("fs");
const path = require("path");
const LYNX = require("../../compiler/lynx.js");
const toolkit = require("../../plugins/lynx-toolkit.js");

const ROOT = path.join(__dirname, "../..");
const EXAMPLES = path.join(ROOT, "examples");
const GOLDEN = __dirname;
const PLUGINS = { "lynx-toolkit": toolkit };
// The generator <meta> tag holds the version number. Leave it out so a version
// bump does not rewrite every golden file.
const COMPILE_OPTIONS = { generatorComment: false };

function exampleNames() {
  return fs.readdirSync(EXAMPLES).filter(name => name.endsWith(".lynx")).sort();
}

function compileExample(name) {
  const source = fs.readFileSync(path.join(EXAMPLES, name), "utf8");
  const result = LYNX.compileDetailed(source, { ...COMPILE_OPTIONS, plugins: [toolkit] });
  return { html: result.html, record: { warnings: result.warnings, plugins: result.plugins } };
}

function runCase(testCase) {
  const plugins = (testCase.plugins || []).map(name => PLUGINS[name]);
  try {
    const result = LYNX.compileDetailed(testCase.source, { ...COMPILE_OPTIONS, plugins });
    return { ok: true, warnings: result.warnings, html: result.html };
  } catch (error) {
    if (typeof error.toDiagnostic !== "function") throw error;
    return { ok: false, diagnostic: error.toDiagnostic(), warnings: error.warnings || [] };
  }
}

module.exports = { LYNX, GOLDEN, exampleNames, compileExample, runCase };
