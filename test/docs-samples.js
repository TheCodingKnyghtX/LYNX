"use strict";

const fs = require("node:fs");
const path = require("node:path");
const LYNX = require("../compiler/lynx.js");
const toolkit = require("../plugins/lynx-toolkit.js");

const root = path.join(__dirname, "..");
// Add new guides here when their LYNX examples are ready for CI.
const documents = [
  "README.md",
  "LANGUAGE-GUIDE.md",
  "SPEC.md",
  "CODE-HELP-GUIDE.md",
  "PLUGIN-GUIDE.md",
  "skills/lynx/SKILL.md",
  "skills/lynx/references/errors.md"
];

const indent = (source, width) => source.split("\n").map(line => line ? " ".repeat(width) + line : line).join("\n");
const view = source => "view:\n" + indent(source, 2);
const inputState = [
  'state name = ""',
  "state accepted = false",
  'state username = ""',
  "state age = 0",
  'state searchQuery = ""',
  'state email = ""'
].join("\n");

const contexts = new Map([
  ["document", source => source],
  ["declarations", source => source + '\nview:\n  text: "Docs sample"'],
  ["view", view],
  ["input-view", source => inputState + "\n" + view(source)],
  ["action", source => "view:\n  button:\n    on click:\n" + indent(source, 6)]
]);

function* lynxFences(markdown) {
  const lines = markdown.split(/\r\n?|\n/);
  let fence;
  for (const [index, line] of lines.entries()) {
    const marker = /^( {0,3})(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (!fence) {
      if (!marker || (marker[2][0] === "\x60" && marker[3].includes("\x60"))) continue;
      const [language, ...args] = marker[3].trim().split(/\s+/);
      fence = {
        char: marker[2][0],
        width: marker[2].length,
        indent: marker[1].length,
        line: index + 1,
        language,
        args,
        lines: []
      };
    } else if (marker && marker[2][0] === fence.char && marker[2].length >= fence.width && !marker[3].trim()) {
      if (fence.language === "lynx" || fence.language === "lynx-error") yield fence;
      fence = undefined;
    } else if (fence.language === "lynx" || fence.language === "lynx-error") {
      const leadingSpaces = /^ */.exec(line)[0].length;
      fence.lines.push(line.slice(Math.min(leadingSpaces, fence.indent)));
    }
  }
  if (fence?.language === "lynx" || fence?.language === "lynx-error") {
    yield { ...fence, unclosed: true };
  }
}

function checkSample(fence) {
  if (fence.unclosed) return "Unclosed LYNX code fence";
  const source = fence.lines.join("\n");
  if (!source.trim()) return "Empty LYNX code fence";

  const args = [...fence.args];
  const expected = fence.language === "lynx-error" ? args.shift() : undefined;
  if (fence.language === "lynx-error" && !/^LNX\d{3}$/.test(expected ?? "")) {
    return "lynx-error requires an expected LNXnnn diagnostic code";
  }

  const context = args.shift() ?? "document";
  const wrap = contexts.get(context);
  if (!wrap || args.length) return "Invalid LYNX code fence context";

  try {
    LYNX.compile(wrap(source), { plugins: [toolkit] });
  } catch (error) {
    if (!(error instanceof LYNX.LynxError)) throw error;
    if (expected === error.code) return;
    return expected ? `Expected ${expected}, got ${error.code}: ${error.message}` : `${error.code}: ${error.message}`;
  }
  if (expected) return `Expected ${expected}, but the sample compiled`;
}

let count = 0;
let failures = 0;
for (const document of documents) {
  const markdown = fs.readFileSync(path.join(root, document), "utf8");
  for (const fence of lynxFences(markdown)) {
    count++;
    const failure = checkSample(fence);
    if (failure) {
      failures++;
      console.error(`${document}:${fence.line}: ${failure}`);
    }
  }
}

if (failures) {
  console.error(`${failures} of ${count} documentation samples failed`);
  process.exitCode = 1;
} else if (!count) {
  console.error("No LYNX documentation samples found");
  process.exitCode = 1;
} else {
  console.log(`LYNX documentation samples passed (${count} code fences)`);
}
