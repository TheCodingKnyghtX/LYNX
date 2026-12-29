"use strict";
// Speed and size report (issue #19, item 5).
//
// Compiles the seven examples and the starter project, then prints how long
// each one takes to compile and how many bytes of HTML it produces.
//
//   node scripts/perf-report.js            table, 30 timed runs per program
//   node scripts/perf-report.js --runs 5   fewer runs (faster, noisier)
//   node scripts/perf-report.js --json     machine-readable output
//
// Times depend on the machine, so compare numbers from the same machine only.
// Byte counts do not depend on the machine: the same compiler always gives the
// same output.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const LYNX = require("../compiler/lynx.js");
LYNX.registerPlugin(require("../plugins/lynx-toolkit.js"));

const root = path.join(__dirname, "..");

function parseArgs(argv) {
  const options = { runs: 30, warmup: 5, json: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") options.json = true;
    else if (arg === "--runs" || arg === "--warmup") {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value < (arg === "--runs" ? 1 : 0)) throw new Error(`${arg} needs a whole number${arg === "--runs" ? " of 1 or more" : ""}`);
      options[arg.slice(2)] = value;
    } else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}

function programs() {
  const examples = fs.readdirSync(path.join(root, "examples"))
    .filter(name => name.endsWith(".lynx"))
    .sort()
    .map(name => path.join("examples", name));
  return [...examples, path.join("starters", "club-events", "club-events.lynx")];
}

// Splits the page into the three parts the generator writes, so we can see
// which one a size change came from. "markup" is everything outside <style>
// and <script>: the document shell plus the rendered elements.
function sizes(html) {
  const bytes = text => Buffer.byteLength(text, "utf8");
  const inside = pattern => (html.match(pattern) || []).reduce((sum, block) => sum + bytes(block), 0);
  const total = bytes(html);
  const css = inside(/<style\b[\s\S]*?<\/style>/gi);
  const script = inside(/<script\b[\s\S]*?<\/script>/gi);
  return { total, gzip: zlib.gzipSync(html, { level: 9 }).length, css, markup: total - css - script, script };
}

function median(sorted) {
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function measure(source, options) {
  const time = () => {
    const start = process.hrtime.bigint();
    const html = LYNX.compile(source);
    return { ms: Number(process.hrtime.bigint() - start) / 1e6, html };
  };
  const first = time();
  for (let i = 0; i < options.warmup; i++) time();
  const runs = [];
  for (let i = 0; i < options.runs; i++) runs.push(time().ms);
  runs.sort((a, b) => a - b);
  return { html: first.html, firstMs: first.ms, medianMs: median(runs), minMs: runs[0], maxMs: runs[runs.length - 1] };
}

function report(options) {
  const rows = programs().map(file => {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    const timing = measure(source, options);
    return {
      file: file.split(path.sep).join("/"),
      sourceBytes: Buffer.byteLength(source, "utf8"),
      sourceLines: source.split(/\r?\n/).length,
      firstMs: timing.firstMs,
      medianMs: timing.medianMs,
      minMs: timing.minMs,
      maxMs: timing.maxMs,
      html: sizes(timing.html)
    };
  });
  return { lynx: LYNX.version, node: process.version, runs: options.runs, warmup: options.warmup, programs: rows };
}

function table(result) {
  const columns = [
    ["Program", r => r.file.replace(/^examples\//, "")],
    ["Lines", r => r.sourceLines],
    ["First ms", r => r.firstMs.toFixed(2)],
    ["Median ms", r => r.medianMs.toFixed(2)],
    ["HTML bytes", r => r.html.total],
    ["Gzip", r => r.html.gzip],
    ["CSS", r => r.html.css],
    ["Markup", r => r.html.markup],
    ["Script", r => r.html.script]
  ];
  const cells = result.programs.map(r => columns.map(([, get]) => String(get(r))));
  const widths = columns.map(([title], i) => Math.max(title.length, ...cells.map(row => row[i].length)));
  const line = row => row.map((cell, i) => i === 0 ? cell.padEnd(widths[i]) : cell.padStart(widths[i])).join("  ");
  return [
    `LYNX ${result.lynx} on Node ${result.node}: median of ${result.runs} runs after ${result.warmup} warm-up runs`,
    "",
    line(columns.map(([title]) => title)),
    line(widths.map(w => "-".repeat(w))),
    ...cells.map(line),
    "",
    "First ms is the first compile of that file in this process. Times vary by machine; byte counts do not."
  ].join("\n");
}

if (require.main === module) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const result = report(options);
    console.log(options.json ? JSON.stringify(result, null, 2) : table(result));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { report, sizes, parseArgs, programs };
