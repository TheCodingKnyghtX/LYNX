"use strict";
// Seeded input generator for the compiler fuzz test. The same seed and index
// always give the same input, so any failure can be replayed exactly.
const fs = require("fs");
const path = require("path");
const cases = require("../golden/diagnostic-cases.js");

function rng(seed) {
  // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function corpus() {
  const dir = path.join(__dirname, "../../examples");
  const examples = fs.readdirSync(dir).filter(n => n.endsWith(".lynx")).sort()
    .map(n => ({ name: `examples/${n}`, source: fs.readFileSync(path.join(dir, n), "utf8") }));
  return examples.concat(cases.map(c => ({ name: `golden: ${c.name}`, source: c.source })));
}

// Fragments that tend to reach interesting parser and generator paths,
// including text that tries to break out of HTML, attributes or the script.
const TOKENS = [
  ":", "::", "{", "}", "{{", "}}", "(", ")", "\"", "'", "`", "\\", "#", "#a", ".", ".x", "@", "@id", "=", "==", "+", ",", "//", "/*", "*/",
  "page", "lang", "state", "computed", "action", "component", "styles:", "view:", "ready:", "use", "if", "else", "else if", "for", "in",
  "text:", "button:", "field:", "div:", "img:", "slot", "prop", "bind:", "bind value.trim:", "on click:", "on keydown.enter:", "on click.once.prevent:",
  "on submit.debounce(10):", "set", "increment", "toggle", "log", "js:", "navigate", "true", "false", "null", "undefined", "0", "-1", "1e309", "NaN",
  "</script>", "<script>", "<!--", "-->", "<img src=x onerror=alert(1)>", "\"><svg onload=alert(1)>", "javascript:alert(1)", "${1}", "`${x}`",
  "__proto__", "constructor", "prototype", "document", "window", "__root", "\u0000", "\u2028", "\u2029", "\ufeff", "\u202e", "😀", "\r", "\t", "  ",
];

const MUTATIONS = {
  deleteLine(lines, r) { if (lines.length) lines.splice(Math.floor(r() * lines.length), 1); },
  duplicateLine(lines, r) { if (lines.length) { const i = Math.floor(r() * lines.length); lines.splice(i, 0, lines[i]); } },
  swapLines(lines, r) { if (lines.length > 1) { const i = Math.floor(r() * lines.length), j = Math.floor(r() * lines.length); [lines[i], lines[j]] = [lines[j], lines[i]]; } },
  indent(lines, r) { if (lines.length) { const i = Math.floor(r() * lines.length); lines[i] = (r() < 0.5 ? "  " : " ") + lines[i]; } },
  dedent(lines, r) { if (lines.length) { const i = Math.floor(r() * lines.length); lines[i] = lines[i].replace(/^ {1,2}/, ""); } },
  insertToken(lines, r) {
    if (!lines.length) lines.push("");
    const i = Math.floor(r() * lines.length), line = lines[i], at = Math.floor(r() * (line.length + 1));
    lines[i] = line.slice(0, at) + TOKENS[Math.floor(r() * TOKENS.length)] + line.slice(at);
  },
  insertLine(lines, r) {
    const indent = "  ".repeat(Math.floor(r() * 4));
    lines.splice(Math.floor(r() * (lines.length + 1)), 0, indent + TOKENS[Math.floor(r() * TOKENS.length)] + (r() < 0.5 ? " " + TOKENS[Math.floor(r() * TOKENS.length)] : ""));
  },
  deleteChars(lines, r) {
    if (!lines.length) return;
    const i = Math.floor(r() * lines.length), line = lines[i], at = Math.floor(r() * (line.length + 1));
    lines[i] = line.slice(0, at) + line.slice(at + 1 + Math.floor(r() * 4));
  },
  truncate(lines, r) { if (lines.length) lines.length = Math.floor(r() * lines.length); },
  replaceString(lines, r) {
    // Replace the contents of a quoted string with hostile text.
    const hostile = ["</script><script>alert(1)</script>", "\"><img src=x onerror=alert(1)>", "{x}</p><p>", "javascript:alert(1)", "\u2028\u2029", "${alert(1)}"];
    const quoted = lines.map((line, i) => /"[^"]*"/.test(line) ? i : -1).filter(i => i >= 0);
    if (!quoted.length) return;
    const i = quoted[Math.floor(r() * quoted.length)];
    lines[i] = lines[i].replace(/"[^"]*"/, JSON.stringify(hostile[Math.floor(r() * hostile.length)]));
  },
};
const NAMES = Object.keys(MUTATIONS);

function generate(seed, index, seeds = corpus()) {
  const r = rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  // Favor the examples: they are valid programs, so mutations of them reach
  // deeper into the compiler than mutations of error cases do.
  const examples = seeds.filter(s => s.name.startsWith("examples/")), others = seeds.filter(s => !s.name.startsWith("examples/"));
  const pool = r() < 0.7 && examples.length ? examples : others;
  const base = pool[Math.floor(r() * pool.length)];
  const lines = base.source.split("\n");
  const steps = [];
  // Mostly small changes, so many inputs still compile and reach code generation.
  // A quarter only swap string contents for hostile text, keeping the program valid.
  const hostileOnly = r() < 0.25;
  const roll = r(), count = hostileOnly ? 1 + Math.floor(r() * 3) : roll < 0.6 ? 1 : roll < 0.9 ? 2 : 3 + Math.floor(r() * 3);
  for (let k = 0; k < count; k++) {
    const name = hostileOnly ? "replaceString" : NAMES[Math.floor(r() * NAMES.length)];
    MUTATIONS[name](lines, r);
    steps.push(name);
  }
  let source = lines.join("\n");
  if (r() < 0.05) source = source.replace(/\n/g, "\r\n");
  return { base: base.name, steps, source };
}

module.exports = { generate, corpus };
