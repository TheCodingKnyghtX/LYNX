"use strict";
// Checks docs/diagnostics.md, the error and warning code reference:
// every code the compiler can report has an entry, every "broken" sample
// reports its code, and every "fixed" sample compiles without that code.
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { LYNX, PLUGINS } = require("./golden/shared.js");

const root = path.join(__dirname, "..");
const doc = fs.readFileSync(path.join(root, "docs/diagnostics.md"), "utf8");
const compilerSource = fs.readFileSync(path.join(root, "compiler/lynx.js"), "utf8");
const spec = fs.readFileSync(path.join(root, "SPEC.md"), "utf8");

const sections = new Map();
for (const part of doc.split(/^## /m).slice(1)) {
  const code = part.split("\n", 1)[0].trim();
  assert(!sections.has(code), `docs/diagnostics.md has two entries for ${code}`);
  sections.set(code, part);
}

const compilerCodes = new Set(compilerSource.match(/LNXW?\d{2,3}/g));
const specCodes = new Set([...spec.matchAll(/^\| `(LNXW?\d+)`/gm)].map(m => m[1]));
for (const code of new Set([...compilerCodes, ...specCodes])) {
  assert(sections.has(code), `docs/diagnostics.md is missing an entry for ${code}`);
}
for (const code of sections.keys()) {
  assert(compilerCodes.has(code) || specCodes.has(code), `docs/diagnostics.md documents unknown code ${code}`);
  assert(/^\S+\n\n\*\*[^*]+\.\*\* \S/.test(sections.get(code)), `${code} needs a bold title and an explanation`);
}

function run(source, pluginNames) {
  const plugins = pluginNames.map(name => {
    assert(PLUGINS[name], `unknown test plugin ${name}`);
    return PLUGINS[name];
  });
  try {
    const result = LYNX.compileDetailed(source, { generatorComment: false, plugins });
    return { ok: true, codes: result.warnings.map(w => w.code) };
  } catch (error) {
    if (typeof error.toDiagnostic !== "function") throw error;
    return { ok: false, codes: [error.code, ...(error.warnings || []).map(w => w.code)] };
  }
}

// LNX110 needs 201 nested lines, too long to print, so its sample is generated.
const generated = {
  LNX110: 'page "Deep"\nview:\n' + Array.from({ length: 201 }, (_, i) => "  ".repeat(i + 1) + "box:").join("\n") +
    "\n" + "  ".repeat(202) + 'text: "Too deep"',
};

let checked = 0;
for (const [code, body] of sections) {
  const fences = [...body.matchAll(/^```(lynx(?:-generated)?)([^\n]*)\n([\s\S]*?)^```$/gm)];
  const samples = { broken: null, fixed: null };
  let plugins = [];
  for (const [, lang, info, text] of fences) {
    const words = info.trim().split(/\s+/).filter(Boolean);
    const pluginWord = words.find(w => w.startsWith("plugins="));
    if (pluginWord) plugins = pluginWord.slice(8).split(",");
    if (lang === "lynx-generated") { samples.broken = generated[code]; continue; }
    const kind = words.find(w => w === "broken" || w === "fixed");
    assert(kind, `${code}: every lynx sample must be marked broken or fixed`);
    samples[kind] = text.replace(/\n$/, "");
  }
  if (samples.broken === null && samples.fixed === null) {
    assert(/no source example|no short example/.test(body), `${code} has no samples and doesn't say why`);
    continue;
  }
  assert(samples.broken !== null && samples.fixed !== null, `${code} needs both a broken and a fixed sample`);
  const broken = run(samples.broken, plugins);
  assert(broken.codes.includes(code), `${code}: the broken sample reported ${broken.codes.join(", ") || "nothing"}`);
  const fixed = run(samples.fixed, plugins);
  assert(fixed.ok && !fixed.codes.includes(code), `${code}: the fixed sample still reports ${fixed.codes.join(", ")}`);
  checked++;
}

console.log(`Diagnostic reference passed: ${sections.size} codes documented, ${checked} with checked samples.`);
