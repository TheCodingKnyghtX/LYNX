"use strict";
// Runs in a child process so the parent can kill it if the compiler hangs.
// Reports each finished input to the parent, and the first failure in detail.
const vm = require("vm");
const LYNX = require("../../compiler/lynx.js");
const toolkit = require("../../plugins/lynx-toolkit.js");
const { generate, corpus } = require("./generate.js");

const [seed, start, end] = process.argv.slice(2).map(Number);
const seeds = corpus();

function check(source) {
  let html;
  try {
    html = LYNX.compile(source, { plugins: [toolkit] });
  } catch (error) {
    if (!error || typeof error.code !== "string") return `threw a non-LYNX error: ${error && error.stack || error}`;
    if (error.code === "LNX999") return `reported the internal error LNX999: ${error.message}${error.cause ? `\n${error.cause.stack || error.cause}` : ""}`;
    if (!/^LNX\d{3}$/.test(error.code)) return `reported an unexpected code ${error.code}: ${error.message}`;
    return null;
  }
  if (typeof html !== "string") return "compile() did not return a string";
  // Read the page the way a browser does: <style> and <script> contents end
  // at the first </style or </script, whatever comes before it. The document
  // must still have exactly the expected shape after that.
  const lower = html.toLowerCase();
  const styleStart = lower.indexOf("<style>");
  const styleEnd = lower.indexOf("</style", styleStart);
  if (styleStart < 0 || styleEnd < 0) return "output has no <style> element";
  if (!/^<\/style>\s*<\/head>\s*<body>/i.test(html.slice(styleEnd))) return "the stylesheet contains text that ends the <style> element early";
  const scriptStart = lower.indexOf("<script>", styleEnd);
  const scriptEnd = lower.indexOf("</script", scriptStart);
  if (scriptStart < 0 || scriptEnd < 0) return "output has no runtime <script> element";
  if (/<script/i.test(html.slice(styleEnd, scriptStart).replace(/^<\/style>/i, ""))) return "the page body contains an extra <script> element";
  if (!/^<\/script>\s*<\/body>\s*<\/html>\s*$/.test(html.slice(scriptEnd))) return "the runtime script contains text that ends the <script> element early";
  const body = html.slice(scriptStart + "<script>".length, scriptEnd);
  try { new vm.Script(body); } catch (error) { return `generated runtime JavaScript does not parse: ${error.message}`; }
  return null;
}

for (let index = start; index < end; index++) {
  const input = generate(seed, index, seeds);
  const problem = check(input.source);
  if (problem) process.send({ type: "fail", index, problem, input });
  process.send({ type: "done", index });
}
// process.send is asynchronous, so exiting at once can drop queued messages
// and the parent then counts too few finished inputs. Messages are delivered
// in order, so exit only once this last one has been sent.
process.send({ type: "end" }, () => process.exit(0));
