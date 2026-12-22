"use strict";
// Diagnostics shared by every stage: the LynxError class and helpers that
// build an error, record a warning or suggest a fix at a source position.
const { nearest } = require("./text");

class LynxError extends Error {
  constructor(message, details = {}) {
    const line = typeof details === "number" ? details : details.line;
    super(line ? `Line ${line}: ${message}` : message);
    this.name = "LynxError";
    this.code = typeof details === "object" && details.code ? details.code : "LNX000";
    this.line = line || null;
    this.column = typeof details === "object" && details.column ? details.column : 1;
    this.hint = typeof details === "object" ? details.hint || null : null;
    this.sourceLine = typeof details === "object" ? details.sourceLine || null : null;
    this.endColumn = typeof details === "object" ? details.endColumn || this.column : this.column;
    this.cause = typeof details === "object" ? details.cause : null;
    this.fix = typeof details === "object" ? details.fix || null : null;
  }
  format(filename = "input.lynx") {
    const where = this.line ? `${filename}:${this.line}:${this.column}` : filename;
    let output = `${where} - ${this.code} ${this.message.replace(/^Line \d+: /, "")}`;
    if (this.sourceLine) {
      output += `\n  ${String(this.line).padStart(4, " ")} | ${this.sourceLine}`;
      output += `\n       | ${" ".repeat(Math.max(0, this.column - 1))}${"^".repeat(Math.max(1, this.endColumn - this.column + 1))}`;
    }
    if (this.hint) output += `\n  hint: ${this.hint}`;
    return output;
  }
  toDiagnostic(severity = "error") {
    return { severity, code: this.code, message: this.message.replace(/^Line \d+: /, ""), line: this.line, column: this.column, endColumn: this.endColumn, hint: this.hint, ...(this.fix ? { fix: this.fix } : {}) };
  }
}

function normalizeError(error) {
  if (error instanceof LynxError) return error;
  return new LynxError(error && error.message ? error.message : String(error), { code: "LNX999" });
}

function errorAt(context, code, message, line, column = 1, hint = null, endColumn = null, cause = null, fix = null) {
  return new LynxError(message, { code, line, column, endColumn: endColumn || column, hint, sourceLine: context.rawLines[line - 1] || "", cause, fix });
}

function warningAt(context, code, message, line, column = 1, hint = null, fix = null) {
  context.warnings.push({ severity: "warning", code, message, line, column, endColumn: column, hint, ...(fix ? { fix } : {}) });
}

// A "Did you mean" suggestion for a misspelled word. fix tells an editor what to change:
// replace the first whole-word `find` on `line` with `replace`. Returns null when nothing is close.
// `lead` is a regular expression for the text just before the word, so the fix targets the
// diagnosed token even when the same word appears elsewhere on the line.
function suggestion(context, word, choices, line, lead = "^|[^\\w$-]") {
  const near = nearest(word, choices);
  if (!near || near === word) return null;
  const column = findWord(context.rawLines[line - 1] || "", word, lead);
  return { hint: `Did you mean “${near}”?`, column, fix: { line, column, find: word, replace: near } };
}
function findWord(text, word, lead) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(${lead})(${escaped})(?![\\w$-])`).exec(text);
  return match ? match.index + match[1].length + 1 : 1;
}

module.exports = { LynxError, normalizeError, errorAt, warningAt, suggestion, findWord };
