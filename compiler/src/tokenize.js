"use strict";
// Stage 1: read the source and break it into lines.
//
// Receives: the source text and a context whose rawLines holds the source split
// on line breaks (CRLF and CR normalized to LF), and whose warnings array
// collects warnings.
// Returns: one token per non-blank, non-comment line, in order:
//   { indent, text, raw, line, column }
// where indent is the number of leading spaces, text is the trimmed line, raw
// is the original line, line is 1-based and column is indent + 1.
// Errors: LNX101 (tab in indentation), LNX111 (U+2028/U+2029 in a line),
// LNX110 (more than MAX_DEPTH open blocks). Warnings: LNXW01 (trailing space).
const { errorAt, warningAt } = require("./diagnostics");

// Deepest nesting the compiler accepts, for blocks and for components.
const MAX_DEPTH = 200;

function tokenize(source, context) {
  const result = []; const open = [];
  for (let i = 0; i < context.rawLines.length; i += 1) {
    const raw = context.rawLines[i];
    const lead = raw.match(/^[ \t]*/)[0];
    if (lead.includes("\t")) throw errorAt(context, "LNX101", "Tabs are not allowed for indentation.", i + 1, lead.indexOf("\t") + 1, "Replace tabs with spaces. The formatter uses two spaces per level.");
    const separator = raw.search(/[\u2028\u2029]/);
    if (separator >= 0) throw errorAt(context, "LNX111", "This line contains an invisible Unicode line separator (U+2028 or U+2029).", i + 1, separator + 1, "Delete the invisible character. To show one in text, write {\"\\u2028\"}.");
    if (/\s$/.test(raw) && raw.trim()) warningAt(context, "LNXW01", "Trailing whitespace.", i + 1, raw.length, "Run Format in the playground.");
    if (!raw.trim() || raw.trimStart().startsWith("//")) continue;
    const indent = raw.match(/^ */)[0].length;
    const text = raw.trim();
    // Track open blocks so absurdly deep nesting is a clear error, not a stack overflow.
    while (open.length && open[open.length - 1] >= indent) open.pop();
    open.push(indent);
    if (open.length > MAX_DEPTH) throw errorAt(context, "LNX110", `Blocks are nested more than ${MAX_DEPTH} levels deep.`, i + 1, indent + 1, "Move deeply nested content into a component, or flatten the structure.");
    result.push({ indent, text, raw, line: i + 1, column: indent + 1 });
  }
  return result;
}

module.exports = { tokenize, MAX_DEPTH };
