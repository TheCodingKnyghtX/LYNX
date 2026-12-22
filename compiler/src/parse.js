"use strict";
// Stage 2: parse the tokens into a document tree (the AST).
//
// Receives: the tokens from tokenize (stage 1) and the same context.
// Returns: the document
//   { title, lang, uses, states, computed, actions, components, styles,
//     view, ready, line }
// - title, lang: strings ("LYNX App" and "en" when not declared).
// - uses: [{ name, line }] for each `use "plugin"` line.
// - states, computed: [{ name, expression, line, column }].
// - actions: [{ name, params, actions, line }]; components: [{ name, params,
//   children, line }]. Action steps everywhere (actions, events, ready) are
//   kept as raw lines: [{ text, indent, line, column }].
// - styles: rules { type: "rule", selector, items, line } whose items are
//   nested rules or { type: "declaration", property, value, line }.
// - view and component children are view nodes, each with a type and line:
//   element (originalTag, tag, id, classes, text, children), if/elseif
//   (expression, children), else (children), each (item, indexName,
//   expression, children), attribute and prop (name, value), bind (property,
//   modifiers, name), event (event descriptor and actions), and slot.
//   Built-in aliases (box, text, title ...) are resolved here; plugin aliases
//   are resolved later, in stage 4.
// The parser checks the shape of each line and its indentation. Names,
// expressions and nesting rules are checked later, in stage 5.
const { errorAt, suggestion } = require("./diagnostics");
const { stripQuotes } = require("./text");
const { ALIASES, KNOWN_MODIFIERS, TOP_LEVEL } = require("./language");

function parseDocument(lines, context) {
  const doc = { title: "LYNX App", lang: "en", uses: [], states: [], computed: [], actions: [], components: [], styles: [], view: [], ready: [], line: 1 };
  const seenSections = new Set();
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent !== 0) throw errorAt(context, "LNX102", "Top-level declarations cannot be indented.", line.line, line.column, "Remove indentation or place this line inside a block.");
    let match = line.text.match(/^page(?:\s+|:\s*)([\s\S]+)$/);
    if (match) { if (seenSections.has("page")) throw errorAt(context, "LNX108", "Only one page declaration is allowed.", line.line, line.column, "Keep one page \"Title\" line."); seenSections.add("page"); doc.title = stripQuotes(match[1].trim()); i += 1; continue; }
    match = line.text.match(/^lang(?:\s+|:\s*)([\s\S]+)$/);
    if (match) { if (seenSections.has("lang")) throw errorAt(context, "LNX109", "Only one lang declaration is allowed.", line.line, line.column, "Keep one lang line, such as lang \"en\"."); seenSections.add("lang"); doc.lang = stripQuotes(match[1].trim()); i += 1; continue; }
    match = line.text.match(/^use(?:\s+|:\s*)([\s\S]+)$/);
    if(match){const name=stripQuotes(match[1].trim());if(!/^[a-z][a-z0-9-]*$/.test(name))throw errorAt(context,"LNX700",`Invalid plugin name “${name}”.`,line.line,line.column,"Use lowercase kebab-case.");if(doc.uses.some(x=>x.name===name))throw errorAt(context,"LNX705",`Plugin “${name}” is used more than once.`,line.line,line.column,"Remove the extra use line.");doc.uses.push({name,line:line.line});i+=1;continue;}
    match = line.text.match(/^state\s+([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/);
    if (match) { doc.states.push({ name: match[1], expression: match[2], line: line.line, column: line.column }); i += 1; continue; }
    match = line.text.match(/^computed\s+([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/);
    if (match) { doc.computed.push({ name: match[1], expression: match[2], line: line.line, column: line.column }); i += 1; continue; }
    match = line.text.match(/^action\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*:\s*$/);
    if (match) {
      const childIndent = requiredChildIndent(lines, i, line, context);
      const parsed = parseActions(lines, i + 1, childIndent, context);
      doc.actions.push({ name: match[1], params: parseParamNames(match[2], context, line), actions: parsed.actions, line: line.line });
      i = parsed.index; continue;
    }
    match = line.text.match(/^component\s+([A-Z][A-Za-z0-9_$]*)\s*(?:\(([^)]*)\))?\s*:\s*$/);
    if (match) {
      const childIndent = requiredChildIndent(lines, i, line, context);
      const parsed = parseViewLevel(lines, i + 1, childIndent, context);
      doc.components.push({ name: match[1], params: parseComponentParams(match[2] || "", context, line), children: parsed.nodes, line: line.line });
      i = parsed.index; continue;
    }
    if (line.text === "styles:") {
      const childIndent = requiredChildIndent(lines, i, line, context);
      const parsed = parseStyleLevel(lines, i + 1, childIndent, context);
      doc.styles.push(...parsed.nodes); i = parsed.index; continue;
    }
    if (line.text === "ready:") {
      if (seenSections.has("ready")) throw errorAt(context, "LNX103", "Only one ready: block is allowed.", line.line, line.column, "Move these steps into the first ready: block.");
      seenSections.add("ready");
      const childIndent = requiredChildIndent(lines, i, line, context);
      const parsed = parseActions(lines, i + 1, childIndent, context);
      doc.ready = parsed.actions; i = parsed.index; continue;
    }
    if (line.text === "view:") {
      if (seenSections.has("view")) throw errorAt(context, "LNX104", "Only one view: block is allowed.", line.line, line.column, "Combine the page structure under a single view: block.");
      seenSections.add("view");
      const childIndent = requiredChildIndent(lines, i, line, context);
      const parsed = parseViewLevel(lines, i + 1, childIndent, context);
      doc.view = parsed.nodes; i = parsed.index; continue;
    }
    const keyword = line.text.split(/[\s:]/)[0];
    const near = suggestion(context, keyword, TOP_LEVEL, line.line, "^\\s*");
    throw errorAt(context, "LNX105", `Unknown top-level declaration “${line.text}”.`, line.line, line.column, near ? near.hint : `Valid top-level declarations are: ${TOP_LEVEL.join(", ")}.`, null, null, near && near.fix);
  }
  if (!doc.view.length) throw errorAt(context, "LNX106", "A LYNX file needs a non-empty view: block.", lines[lines.length - 1].line, 1, "Add view: at the top level, then indent page elements beneath it.");
  return doc;
}

function requiredChildIndent(lines, index, parent, context) {
  const next = lines[index + 1];
  if (!next || next.indent <= parent.indent) throw errorAt(context, "LNX107", `“${parent.text}” needs an indented block.`, parent.line, parent.column, "Indent the next line by two spaces.");
  return next.indent;
}

function parseStyleLevel(lines, start, indent, context) {
  const nodes = []; let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent < indent) break;
    if (line.indent > indent) throw errorAt(context, "LNX201", "Unexpected extra indentation in styles.", line.line, line.column, "Align this selector with the previous selector.");
    if (!line.text.endsWith(":")) throw errorAt(context, "LNX202", "A style selector must end with a colon.", line.line, line.column, `Write “${line.text}:”.`);
    const selector = line.text.slice(0, -1).trim();
    const childIndent = requiredChildIndent(lines, i, line, context);
    const parsed = parseStyleRuleBody(lines, i + 1, childIndent, context);
    nodes.push({ type: "rule", selector, items: parsed.items, line: line.line }); i = parsed.index;
  }
  return { nodes, index: i };
}

function parseStyleRuleBody(lines, start, indent, context) {
  const items = []; let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent < indent) break;
    if (line.indent > indent) throw errorAt(context, "LNX203", "Unexpected extra indentation in a style rule.", line.line, line.column, "Nested selectors need their own selector: line.");
    if (line.text.endsWith(":")) {
      const selector = line.text.slice(0, -1).trim();
      const childIndent = requiredChildIndent(lines, i, line, context);
      const parsed = parseStyleRuleBody(lines, i + 1, childIndent, context);
      items.push({ type: "rule", selector, items: parsed.items, line: line.line }); i = parsed.index;
    } else {
      const match = line.text.match(/^(--[\w-]+|[\w-]+)\s*:\s*(.+)$/);
      if (!match) throw errorAt(context, "LNX204", "Use property: value for style declarations.", line.line, line.column, "Example: color: royalblue");
      items.push({ type: "declaration", property: match[1], value: match[2], line: line.line }); i += 1;
    }
  }
  return { items, index: i };
}

function parseViewLevel(lines, start, indent, context) {
  const nodes = []; let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent < indent) break;
    if (line.indent > indent) throw errorAt(context, "LNX301", "Unexpected extra indentation in the view.", line.line, line.column, "Indent children exactly one level beneath their parent.");
    let match = line.text.match(/^if\s+(.+):$/);
    if (match) { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "if", expression: match[1], children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
    match = line.text.match(/^else\s+if\s+(.+):$/);
    if (match) { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "elseif", expression: match[1], children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
    if (line.text === "else:") { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "else", children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
    match = line.text.match(/^each\s+([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?\s+in\s+(.+):$/);
    if (match) { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "each", item: match[1], indexName: match[2] || "index", expression: match[3], children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
    match = line.text.match(/^@([:\w-]+)\s*:\s*(.*)$/);
    if (match) { nodes.push({ type: "attribute", name: match[1], value: match[2], line: line.line }); i += 1; continue; }
    match = line.text.match(/^prop\s+([A-Za-z_$][\w$]*)\s*:\s*(.*)$/);
    if (match) { nodes.push({ type: "prop", name: match[1], value: match[2], line: line.line }); i += 1; continue; }
    match = line.text.match(/^bind(?:\s+([A-Za-z]+)(?:\.([\w.]+))?)?\s*:\s*([A-Za-z_$][\w$]*)$/);
    if (match) { nodes.push({ type: "bind", property: match[1] || "auto", modifiers: match[2] ? match[2].split(".") : [], name: match[3], line: line.line }); i += 1; continue; }
    match = line.text.match(/^on\s+(?:(window|document)\s+)?([A-Za-z][\w:-]*)([^:]*)\s*:\s*$/);
    if (match) {
      const descriptor = parseEventDescriptor(match[2] + match[3], context, line, match[1] || "element");
      const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseActions(lines, i + 1, childIndent, context);
      nodes.push({ type: "event", ...descriptor, actions: parsed.actions, line: line.line }); i = parsed.index; continue;
    }
    if (line.text === "slot:" || line.text === "slot") { nodes.push({ type: "slot", line: line.line }); i += 1; continue; }
    const element = parseElement(line, context); let children = [];
    if (i + 1 < lines.length && lines[i + 1].indent > line.indent) { const parsed = parseViewLevel(lines, i + 1, lines[i + 1].indent, context); children = parsed.nodes; i = parsed.index; } else i += 1;
    element.children = children; nodes.push(element);
  }
  return { nodes, index: i };
}

function parseEventDescriptor(text, context, line, target) {
  const tokens = []; let current = ""; let depth = 0;
  for (const ch of text.trim()) {
    if (ch === "(" ) depth += 1;
    if (ch === ")") depth -= 1;
    if (ch === "." && depth === 0) { tokens.push(current); current = ""; } else current += ch;
  }
  if (current) tokens.push(current);
  const event = tokens.shift();
  const modifiers = []; let debounce = 0; let throttle = 0; let sawDebounce = false; let sawThrottle = false;
  for (const token of tokens) {
    let m = token.match(/^debounce\((\d+)\)$/); if (m) { if (sawDebounce) throw errorAt(context, "LNX304", "The debounce modifier was repeated.", line.line, line.column, "Keep only one .debounce(ms) modifier."); sawDebounce = true; debounce = Number(m[1]); continue; }
    m = token.match(/^throttle\((\d+)\)$/); if (m) { if (sawThrottle) throw errorAt(context, "LNX304", "The throttle modifier was repeated.", line.line, line.column, "Keep only one .throttle(ms) modifier."); sawThrottle = true; throttle = Number(m[1]); continue; }
    if (!KNOWN_MODIFIERS.has(token)) { const near = /^[A-Za-z]+$/.test(token) ? suggestion(context, token, [...KNOWN_MODIFIERS], line.line, "\\.") : null; throw errorAt(context, "LNX302", `Unknown event modifier “${token}”.`, line.line, line.column, near ? `${near.hint} Modifiers are prevent, stop, once, capture, passive, self, key names, mouse buttons, debounce(ms) and throttle(ms).` : "Use prevent, stop, once, capture, passive, self, key names, mouse buttons, debounce(ms), or throttle(ms).", null, null, near && near.fix); }
    modifiers.push(token);
  }
  if (!event) throw errorAt(context, "LNX302", "An event name is required.", line.line, line.column, "Example: on click:");
  if (new Set(modifiers).size !== modifiers.length) throw errorAt(context, "LNX304", "An event modifier was repeated.", line.line, line.column, "Remove the duplicate modifier.");
  if (modifiers.includes("passive") && modifiers.includes("prevent")) throw errorAt(context, "LNX303", "An event cannot be both passive and prevent its default action.", line.line, line.column, "Remove either .passive or .prevent.");
  if (sawDebounce && sawThrottle) throw errorAt(context, "LNX305", "An event cannot use both debounce and throttle.", line.line, line.column, "Choose either .debounce(ms) or .throttle(ms).");
  if (debounce > 60000 || throttle > 60000) throw errorAt(context, "LNX306", "Event timing cannot exceed 60000 milliseconds.", line.line, line.column, "Use a delay from 0 to 60000 milliseconds.");
  const isKeyboard = /^key(?:down|up|press)$/i.test(event);
  const keyOnly = ["enter", "escape", "esc", "space", "tab", "up", "down", "delete", "backspace"];
  const mouseButtons = ["left", "middle", "right"];
  const isButtonEvent = /^(?:click|dblclick|auxclick|contextmenu|mouse(?:down|up)|pointer(?:down|up))$/i.test(event);
  if (!isKeyboard && modifiers.some(value => keyOnly.includes(value))) throw errorAt(context, "LNX307", "Keyboard key filters require keydown, keyup, or keypress.", line.line, line.column, "Use a keyboard event or remove the key filter.");
  if (isKeyboard && modifiers.includes("middle")) throw errorAt(context, "LNX307", ".middle is a mouse-button filter and cannot be used on a keyboard event.", line.line, line.column);
  if (!isKeyboard && modifiers.some(value => mouseButtons.includes(value)) && !isButtonEvent) throw errorAt(context, "LNX307", "Mouse-button filters require a click, mouse-button, or pointer-button event.", line.line, line.column, "Use click.left, contextmenu.right, pointerdown.left, or remove the button filter.");
  return { event, target, modifiers, debounce, throttle };
}

function parseActions(lines, start, indent, context) {
  const actions = []; let i = start;
  while (i < lines.length) {
    const line = lines[i]; if (line.indent < indent) break;
    actions.push({ text: line.text, indent: line.indent - indent, line: line.line, column: line.column }); i += 1;
  }
  if (!actions.length) throw errorAt(context, "LNX401", "An action block cannot be empty.", lines[start - 1].line, lines[start - 1].column);
  return { actions, index: i };
}

function parseElement(line, context) {
  const match = line.text.match(/^([A-Za-z][\w$-]*(?:[.#][A-Za-z_][\w-]*)*)\s*(?::\s*(.*))?$/);
  if (!match) throw errorAt(context, "LNX309", `Could not understand view line “${line.text}”.`, line.line, line.column, "Use element: \"text\", element.class:, if condition:, each item in items:, or Component:.");
  const selector = match[1]; const first = selector.match(/^[A-Za-z][\w$-]*/)[0];
  const idMatches = [...selector.matchAll(/#([A-Za-z_][\w-]*)/g)];
  if (idMatches.length > 1) throw errorAt(context, "LNX308", "An element can only declare one ID.", line.line, line.column, "Keep one #id and use .class for additional selectors.");
  const classMatches = [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].map(m => m[1]);
  const alias = ALIASES[first];
  return { type: "element", originalTag: first, tag: alias ? alias.tag : first.toLowerCase(), id: idMatches.length ? idMatches[0][1] : null, classes: [...new Set([...(alias ? alias.classes : []), ...classMatches])], text: match[2] === undefined ? null : match[2], children: [], line: line.line };
}

function parseParamNames(text, context, line) {
  if (!text.trim()) return [];
  return splitTopLevel(text, ",").map(value => {
    const name = value.trim();
    if (!/^[A-Za-z_$][\w$]*$/.test(name)) throw errorAt(context, "LNX402", `Invalid action parameter “${name}”.`, line.line, line.column, "Action parameters are comma-separated names without default values.");
    return name;
  });
}

function parseComponentParams(text, context, line) {
  if (!text.trim()) return [];
  return splitTopLevel(text, ",").map(value => {
    const match = value.trim().match(/^([A-Za-z_$][\w$]*)(?:\s*=\s*(.+))?$/);
    if (!match) throw errorAt(context, "LNX403", `Invalid component parameter “${value.trim()}”.`, line.line, line.column, "Use name or name = defaultValue.");
    return { name: match[1], defaultExpression: match[2] || null };
  });
}

function splitTopLevel(text, delimiter) {
  const out = []; let current = ""; let depth = 0; let quote = null; let escape = false;
  for (const ch of text) {
    if (escape) { current += ch; escape = false; continue; }
    if (ch === "\\") { current += ch; escape = true; continue; }
    if (quote) { current += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; current += ch; continue; }
    if ("([{<".includes(ch)) depth += 1; else if (")]}>".includes(ch)) depth -= 1;
    if (ch === delimiter && depth === 0) { out.push(current); current = ""; } else current += ch;
  }
  if (current.trim()) out.push(current); return out;
}

module.exports = { parseDocument, requiredChildIndent, parseStyleLevel, parseStyleRuleBody, parseViewLevel, parseEventDescriptor, parseActions, parseElement, parseParamNames, parseComponentParams, splitTopLevel };
