"use strict";
// Applies the edits from docs/first-15-minutes.md to LYNX source, using the
// code blocks in the guide itself, so a test can follow the guide exactly.

function fence(guide, name) {
  const match = new RegExp("```lynx walkthrough=" + name + "\\n([\\s\\S]*?)\\n```").exec(guide);
  if (!match) throw new Error(`docs/first-15-minutes.md has no walkthrough=${name} block`);
  return match[1].split("\n");
}

// The block starts with the starter's existing search field (to show where the
// button goes), then the new lines.
function addClearButton(guide, source) {
  const lines = fence(guide, "clear-button");
  const at = lines.findIndex(line => line.trim().startsWith("button#clear"));
  const context = lines.slice(0, at).join("\n") + "\n";
  if (at < 1 || !source.includes(context)) throw new Error("the guide's search-field lines don't match the starter");
  return source.replace(context, context + lines.slice(at).join("\n") + "\n");
}

function addTypo(guide, source) {
  const [line] = fence(guide, "typo");
  const original = line.replace("serch", "search") + "\n";
  if (!source.includes(original)) throw new Error("the guide's typo line doesn't match the starter");
  return source.replace(original, line + "\n");
}

module.exports = { addClearButton, addTypo };
