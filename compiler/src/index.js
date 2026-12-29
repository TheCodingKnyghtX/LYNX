"use strict";
// The LYNX compiler entry point. scripts/build-compiler.js bundles this file and
// the stage modules it requires into compiler/lynx.js; edit these sources, not
// the bundle. Stages run in this order (see compileDetailed):
//   1. tokenize (./tokenize)  2. parse (./parse)  3. load plugins  4. plugin aliases and
//   transforms (./plugins)  5. semantic checks (./validate)  6. generate CSS, HTML and the runtime (./generate).
const { LynxError, normalizeError, errorAt } = require("./diagnostics");
const { tokenize } = require("./tokenize");
const { parseDocument } = require("./parse");
const { registerPlugin, unregisterPlugin, listPlugins, loadPlugins, applyPlugins } = require("./plugins");
const { validateDocument } = require("./validate");
const { generateDocument } = require("./generate");
const { VERSION } = require("./version");
const { ALIASES, KEY_FILTERS, KNOWN_MODIFIERS, TOP_LEVEL, BIND_MODIFIERS, ACTION_WORDS, KNOWN_ELEMENTS } = require("./language");

const DIAGNOSTICS_URL = "https://github.com/TheCodingKnyghtX/LYNX/blob/main/docs/diagnostics.md";
function compile(source, options = {}) { return compileDetailed(source, options).html; }

function compileDetailed(source, options = {}) {
  if (typeof source !== "string") throw new LynxError("Source must be text.", { code: "LNX001", hint: "Pass a UTF-8 string to LYNX.compile()." });
  const context = { source, rawLines: source.replace(/\r\n?/g, "\n").split("\n"), warnings: [] };
  try {
    const lines = tokenize(source, context);
    if (!lines.length) throw errorAt(context, "LNX002", "The LYNX file is empty.", 1, 1, "Add a view: block with at least one element.");
    const doc = parseDocument(lines, context);
    context.plugins = loadPlugins(doc, context, options.plugins);
    applyPlugins(doc, context, VERSION);
    validateDocument(doc, context);
    const html = generateDocument(doc, context, options);
    return { html, warnings: context.warnings, plugins:context.plugins.map(x=>({name:x.name,version:x.version})), ast: options.includeAst ? doc : undefined, version: VERSION };
  } catch (error) {
    const normalized = normalizeError(error); normalized.warnings = context.warnings.slice(); throw normalized;
  }
}

function validate(source, options = {}) {
  try {
    const result = compileDetailed(source, { ...options, generatorComment: false });
    return { ok: true, diagnostics: result.warnings, version: VERSION };
  } catch (error) {
    const err = normalizeError(error);
    return { ok: false, diagnostics: [err.toDiagnostic(), ...(error.warnings || [])], version: VERSION };
  }
}

function format(source, indentSize = 2) {
  const raw = String(source).replace(/\r\n?/g, "\n").split("\n"); const stack = [0]; const out = [];
  for (const line of raw) {
    if (!line.trim()) { if (out.length && out[out.length - 1] !== "") out.push(""); continue; }
    const spaces = line.match(/^ */)[0].length; while (stack.length > 1 && spaces < stack[stack.length - 1]) stack.pop();
    if (spaces > stack[stack.length - 1]) stack.push(spaces); const level = Math.max(0, stack.indexOf(spaces) >= 0 ? stack.indexOf(spaces) : stack.length - 1);
    out.push(" ".repeat(level * indentSize) + line.trimEnd().trimStart());
  }
  while (out.length && !out[out.length - 1]) out.pop(); return out.join("\n") + "\n";
}

function diagnosticUrl(code) {
  return /^LNXW?\d{2,3}$/.test(String(code)) ? `${DIAGNOSTICS_URL}#${String(code).toLowerCase()}` : null;
}
// Word lists for editors (Studio autocomplete, later the VS Code extension). Copies, so callers can't change the compiler's.
function vocabulary() {
  return { topLevel: TOP_LEVEL.slice(), aliases: Object.keys(ALIASES), elements: [...KNOWN_ELEMENTS], modifiers: [...KNOWN_MODIFIERS], keyFilters: Object.keys(KEY_FILTERS), mouseButtons: ["left", "middle", "right"], bindProperties: ["value", "checked"], bindModifiers: BIND_MODIFIERS.slice(), actionWords: ACTION_WORDS.slice() };
}
module.exports = { compile, compileDetailed, validate, format, registerPlugin, unregisterPlugin, listPlugins, diagnosticUrl, vocabulary, version: VERSION, LynxError };
