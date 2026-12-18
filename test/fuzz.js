"use strict";
// Compiler fuzz test (#19). Feeds mutated versions of the examples and golden
// cases to the compiler and checks that it never crashes, never hangs, never
// reports the internal error LNX999, and that any output it produces has one
// well-formed runtime script.
//
// The seed and count are fixed so CI is repeatable. To explore further or
// replay a failure:
//   node test/fuzz.js --seed 123 --count 20000
//   node test/fuzz.js --seed 123 --index 4567
const { fork } = require("child_process");
const path = require("path");

const args = process.argv.slice(2);
function option(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : fallback;
}
const seed = option("seed", Number(process.env.LYNX_FUZZ_SEED || 20261217));
const only = option("index", null);
const start = only ?? 0;
const end = only !== null ? only + 1 : option("count", Number(process.env.LYNX_FUZZ_COUNT || 5000));
const TIMEOUT_MS = 2000; // per input, measured from outside the compiler process

const child = fork(path.join(__dirname, "fuzz", "worker.js"), [seed, start, end].map(String), { stdio: ["ignore", "inherit", "inherit", "ipc"] });
let current = start, finished = 0, failed = false, timer;
// Failures are grouped by their first line so one bug is reported once.
const groups = new Map();
function arm() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    failed = true;
    child.kill("SIGKILL");
    const { generate } = require("./fuzz/generate.js");
    report(current, `did not finish within ${TIMEOUT_MS} ms (possible hang)`, generate(seed, current));
  }, TIMEOUT_MS);
}
function report(index, problem, input) {
  console.error(`Fuzz failure: the compiler ${problem}`);
  console.error(`  seed ${seed}, input ${index}, mutated from ${input.base} by ${input.steps.join(", ")}`);
  console.error(`  replay: node test/fuzz.js --seed ${seed} --index ${index}`);
  console.error(`  source: ${JSON.stringify(input.source)}`);
  process.exitCode = 1;
}
child.on("message", message => {
  if (message.type === "done") { finished += 1; current = message.index + 1; arm(); }
  if (message.type === "fail") {
    const key = message.problem.split("\n")[0].replace(/“[^”]*”|"[^"]*"/g, "…");
    if (!groups.has(key)) groups.set(key, { count: 0, first: message });
    groups.get(key).count += 1;
  }
});
child.on("exit", code => {
  clearTimeout(timer);
  for (const { count, first } of groups.values()) {
    report(first.index, first.problem, first.input);
    console.error(`  (${count} input${count === 1 ? "" : "s"} failed this way)\n`);
  }
  if (failed) { console.error(`Fuzz test stopped at input ${current} because it timed out.`); process.exitCode = 1; return; }
  if (groups.size) { console.error(`Fuzz test failed: ${groups.size} distinct problem${groups.size === 1 ? "" : "s"} in ${end - start} inputs.`); process.exitCode = 1; return; }
  if (code !== 0 || finished !== end - start) { console.error(`Fuzz worker exited with code ${code} after ${finished} of ${end - start} inputs.`); process.exitCode = 1; return; }
  console.log(`Fuzz test passed: ${finished} inputs, seed ${seed}.`);
});
arm();
