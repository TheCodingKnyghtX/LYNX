"use strict";
// Keeps docs/first-15-minutes.md in step with the club-events starter, the
// compiler and the CLI: makes the guide's edits and checks what it promises.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const LYNX = require("../compiler/lynx.js");
const walkthrough = require("./first-15-minutes-steps.js");

const root = path.join(__dirname, "..");
const guide = fs.readFileSync(path.join(root, "docs/first-15-minutes.md"), "utf8");
const starter = fs.readFileSync(path.join(root, "starters/club-events/club-events.lynx"), "utf8");

// Step 2: things the guide tells the reader to look for exist in the starter.
for (const text of ['title: "Riverside Club Events"', "state search", "state going", "computed shown", "action rsvp(id):", "component EventCard", "component SpotsBadge", "styles:", "view:"]) {
  assert(starter.includes(text), `starter should contain ${text}, which the guide mentions`);
}
assert(guide.includes("starters/club-events/club-events.lynx"), "guide should build the starter");

// Step 3: the clear-search button compiles.
const withButton = walkthrough.addClearButton(guide, starter);
LYNX.compile(withButton);

// Step 4: the typo gives the error, hint and quick fix the guide shows.
const withTypo = walkthrough.addTypo(guide, withButton);
assert.throws(() => LYNX.compile(withTypo), error => {
  assert.strictEqual(error.code, "LNX512");
  assert(guide.includes(error.message.replace(/^Line \d+: /, "").replace(/[“”]/g, '"').replace(/\.$/, "")), `guide should quote: ${error.message}`);
  assert.deepStrictEqual([error.fix.find, error.fix.replace], ["serch", "search"]);
  return true;
});

// The CLI output block in the guide matches the real CLI, line number included.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lynx-first15-"));
try {
  fs.writeFileSync(path.join(dir, "club-events.lynx"), withTypo);
  let output = "";
  try {
    execFileSync(process.execPath, [path.join(root, "bin/lynx-cli.js"), "check", "club-events.lynx"], { cwd: dir, encoding: "utf8", stdio: "pipe" });
    assert.fail("check should fail on the typo");
  } catch (error) {
    assert.strictEqual(error.status, 1);
    output = (error.stdout + error.stderr).trim();
  }
  const shown = /```text\n([\s\S]*?)\n```/.exec(guide);
  assert(shown, "guide should show the CLI check output");
  assert.strictEqual(output, shown[1].trim(), "guide's CLI output should match `lynx check`");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

// The "good to know" runtime typo really does compile (it is only caught when the page runs).
LYNX.compile(withButton.replace('"{summary}"', '"{sumary}"'));

// Step 2 in Studio: the starter is in the example menu.
const playground = fs.readFileSync(path.join(root, "playground.html"), "utf8");
assert(playground.includes("Club Events (starter)"), "Studio should list the club-events starter (run npm run build:studio)");
assert(playground.includes("First 15 Minutes"), "Studio Docs should include this guide (run npm run build:studio)");

console.log("First-15-minutes guide matches the starter, compiler and CLI");
