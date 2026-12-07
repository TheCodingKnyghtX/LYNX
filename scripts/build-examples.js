"use strict";
const fs = require("fs");
const path = require("path");
const LYNX = require("../compiler/lynx.js");
LYNX.registerPlugin(require("../plugins/lynx-toolkit.js"));
const examples = fs.readdirSync(path.join(__dirname, "../examples")).filter(name => name.endsWith(".lynx"));
fs.mkdirSync(path.join(__dirname, "../build"), { recursive: true });
for (const name of examples) {
  const source = fs.readFileSync(path.join(__dirname, "../examples", name), "utf8");
  const html = LYNX.compile(source);
  const output = path.join(__dirname, "../build", name.replace(/\.lynx$/, ".html"));
  fs.writeFileSync(output, html, "utf8");
  console.log(`Built ${path.basename(output)}`);
}
