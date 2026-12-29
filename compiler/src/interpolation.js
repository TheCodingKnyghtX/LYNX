"use strict";
// Splitting quoted LYNX text into literal parts and {expression} parts. Shared
// by the checks (stage 5) and the generator (stage 6).
//
// splitInterpolation(text) receives the text between the quotes and returns
// [{ type: "text", value } | { type: "expr", value }] in order, or null when
// the braces don't balance. `\{` and `\}` are literal braces (RFC 0002); text
// that already worked in 0.3 keeps its 0.3 reading (splitInterpolation03).

function splitInterpolation(text) {
  const legacy = splitInterpolation03(text); if (legacy) return legacy;
  const parts = []; let literal = "", i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\" && (text[i + 1] === "{" || text[i + 1] === "}")) { literal += text[i + 1]; i += 2; continue; }
    if (ch === "}") return null;
    if (ch !== "{") { literal += ch; i += 1; continue; }
    if (text[i + 1] === "}") { literal += "{}"; i += 2; continue; }
    // Keep the 0.3 reading when the next } closes a brace-free expression that
    // parses, so regex literals and comments with quotes keep working.
    const close = text.indexOf("}", i + 1), open = text.indexOf("{", i + 1);
    let end = close > i + 1 && (open < 0 || open > close) && parsesAsExpression(text.slice(i + 1, close)) ? close : findExpressionEnd(text, i + 1);
    if (end < 0) return null;
    if (literal) parts.push({ type: "text", value: literal }); literal = "";
    parts.push({ type: "expr", value: text.slice(i + 1, end) }); i = end + 1;
  }
  if (literal) parts.push({ type: "text", value: literal });
  return parts;
}
// The 0.3 reading: each brace-free {expression} is a value and every other brace
// is literal text. Text that compiled in 0.3 and has no \\{ or \\} keeps exactly
// that meaning, so {{name}} still shows the value inside literal braces.
function splitInterpolation03(text) {
  if (/\\[{}]/.test(text)) return null;
  const opens = (text.match(/\{/g) || []).length, closes = (text.match(/\}/g) || []).length; if (opens !== closes) return null;
  const parts = [], regex = /\{([^{}]+)\}/g; let cursor = 0, match;
  while ((match = regex.exec(text))) {
    if (!parsesAsExpression(match[1])) return null;
    if (match.index > cursor) parts.push({ type: "text", value: text.slice(cursor, match.index) });
    parts.push({ type: "expr", value: match[1] }); cursor = match.index + match[0].length;
  }
  if (cursor < text.length) parts.push({ type: "text", value: text.slice(cursor) });
  return parts;
}
function parsesAsExpression(code) { try { new Function(`return (${code}\n);`); return true; } catch { return false; } }
function findExpressionEnd(text, start) {
  const stack = ["{"];
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i], top = stack[stack.length - 1];
    if (top === "'" || top === '"') { if (ch === "\\") i += 1; else if (ch === top) stack.pop(); continue; }
    if (top === "`") { if (ch === "\\") i += 1; else if (ch === "`") stack.pop(); else if (ch === "$" && text[i + 1] === "{") { stack.push("{"); i += 1; } continue; }
    if (ch === "'" || ch === '"' || ch === "`") stack.push(ch);
    else if (ch === "{") stack.push("{");
    else if (ch === "}") { stack.pop(); if (!stack.length) return i; }
  }
  return -1;
}

module.exports = { splitInterpolation };
