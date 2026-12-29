"use strict";
// Keeps the speed and size report (scripts/perf-report.js, #19 item 5) working.
// It checks the report's shape and byte counts, never its times, because
// times change from machine to machine.
const assert = require("assert");
const { report, sizes, parseArgs } = require("../scripts/perf-report.js");

const result = report({ runs: 1, warmup: 0, json: true });
const files = result.programs.map(p => p.file);
assert.strictEqual(files.filter(f => f.startsWith("examples/")).length, 7, "The report should cover the seven examples.");
assert.ok(files.includes("starters/club-events/club-events.lynx"), "The report should cover the starter project.");
for (const p of result.programs) {
  assert.ok(p.html.total > 0 && p.html.gzip > 0 && p.html.gzip < p.html.total, `${p.file}: bad byte counts`);
  assert.strictEqual(p.html.css + p.html.markup + p.html.script, p.html.total, `${p.file}: the parts should add up to the page size`);
  assert.ok(p.medianMs >= p.minMs && p.maxMs >= p.medianMs, `${p.file}: bad timing summary`);
}
// Byte counts are deterministic: a second run gives the same numbers.
const again = report({ runs: 1, warmup: 0, json: true });
assert.deepStrictEqual(again.programs.map(p => p.html), result.programs.map(p => p.html));

// Multi-byte text is counted in UTF-8 bytes, not characters.
assert.strictEqual(sizes("<style>é</style><p>ü</p><script>x</script>").css, 17);
assert.deepStrictEqual(parseArgs(["--runs", "3", "--json"]), { runs: 3, warmup: 5, json: true });
assert.throws(() => parseArgs(["--runs", "0"]), /whole number/);
assert.throws(() => parseArgs(["--fast"]), /Unknown option/);
console.log(`Speed and size report tests passed: ${result.programs.length} programs.`);
