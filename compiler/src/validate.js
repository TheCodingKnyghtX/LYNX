"use strict";
// Stage 5: semantic checks on the document after plugins have run.
//
// Receives: the document (stages 2-4) and the context with context.plugins.
// Returns nothing. It throws the first error it finds and records warnings in
// context.warnings. It checks names (state, computed, actions, components,
// props, parameters, loop variables), expressions and action code (by
// compiling them), events and bind targets, attributes that would run data as
// code (LNX526), and the nesting rules for text and inline elements (LNX525,
// LNX530) on the tree as it renders, with components expanded.
// Also exports isDynamicValue(value), which the generator uses to tell fixed
// attribute values from ones that contain {expressions}.
const { errorAt, warningAt, suggestion } = require("./diagnostics");
const { MAX_DEPTH } = require("./tokenize");
const { stripQuotes } = require("./text");
const { splitInterpolation } = require("./interpolation");
const { compileActions } = require("./actions");
const { ALIASES, CODE_ATTRIBUTE, URL_ATTRIBUTES, BIND_PROPERTIES, PHRASING_ONLY, INLINE_ONLY, BLOCK_TAGS, RESERVED, JS_RESERVED, BIND_MODIFIERS, ACTION_WORDS, KNOWN_ELEMENTS } = require("./language");

function isDynamicValue(value) {
  const trimmed = value.trim(); if (/^\{[\s\S]+\}$/.test(trimmed)) return true;
  const unquoted = stripQuotes(trimmed); return (unquoted !== trimmed || /^['"`]/.test(trimmed)) && (splitInterpolation(unquoted) || []).some(part => part.type === "expr");
}
// LNX525 and LNX530: check the tree as it will render, with components expanded
// and each caller's slot content placed where the component's slot is. A block
// element anywhere inside <p> or <h1>-<h6> is LNX525 (the browser splits them),
// and one inside an inline element such as <button> or <span> is LNX530. Each component is summarized
// once (its first block, whether it renders its slot, and the paragraph that
// slot sits in), so shared components are never expanded more than once.
const contentOf = node => node.children.filter(x => !["attribute", "prop", "bind", "event"].includes(x.type));
function phrasingChecker(context, componentMap) {
  const summaries = new Map(), active = [];
  const report = (node, phrasing) => {
    if (phrasing.inline) return reportInline(node, phrasing);
    const where = `${phrasing.owner ? ` in component ${phrasing.owner}` : ""}${phrasing.node.line === node.line ? "" : ` (line ${phrasing.node.line})`}`;
    throw errorAt(context, "LNX525", `${node.originalTag}: (<${node.tag}>) ends up inside ${phrasing.node.originalTag}: (<${phrasing.node.tag}>)${where}. The browser would split them apart.`, node.line, 1, phrasing.owner ? `Use inline content such as span:, link: or strong: here, or change ${phrasing.node.originalTag}: in component ${phrasing.owner} to box: (<div>).` : `Make ${node.originalTag}: a sibling of ${phrasing.node.originalTag}: instead, or change ${phrasing.node.originalTag}: to box: (<div>). Inline elements like span:, link: and strong: are fine inside.`);
  };
  const reportInline = (node, outer) => {
    const where = `${outer.owner ? ` in component ${outer.owner}` : ""}${outer.node.line === node.line ? "" : ` (line ${outer.node.line})`}`;
    const fix = node.originalTag === "text" && !outer.owner ? `Put the words on the ${outer.node.originalTag}: line itself, like ${outer.node.originalTag}: "Hi", or use span: instead of text:.` : `Use inline content such as span: or strong: inside ${outer.node.originalTag}:, or move ${node.originalTag}: outside it.`;
    throw errorAt(context, "LNX530", `${node.originalTag}: (<${node.tag}>) ends up inside ${outer.node.originalTag}: (<${outer.node.tag}>)${where}, which can only hold inline content.`, node.line, 1, fix);
  };
  // The summary of a component as rendered on its own (caller content ignored).
  function summary(component) {
    if (summaries.has(component.name)) return summaries.get(component.name);
    const empty = { block: null, rendersSlot: false, slotPhrasing: null };
    if (active.includes(component.name) || active.length >= MAX_DEPTH) return empty; // cycles and depth are reported elsewhere
    active.push(component.name);
    const result = { block: null, rendersSlot: false, slotPhrasing: null };
    walk(component.children, null, component.name, {
      onBlock: node => { if (!result.block) result.block = node; },
      onSlot: phrasing => { result.rendersSlot = true; if (phrasing && !result.slotPhrasing) result.slotPhrasing = phrasing; }
    });
    active.pop(); summaries.set(component.name, result); return result;
  }
  // Walk nodes owned by one definition (or the view). phrasing is the nearest
  // enclosing paragraph or heading; onBlock and onSlot collect a summary.
  function walk(nodes, phrasing, owner, hooks) {
    for (const node of nodes) {
      if (["if", "elseif", "else", "each"].includes(node.type)) { walk(node.children, phrasing, owner, hooks); continue; }
      if (node.type === "slot") { if (hooks) hooks.onSlot(phrasing); continue; }
      if (node.type !== "element") continue;
      const component = componentMap.get(node.originalTag);
      if (component) {
        const inner = summary(component);
        if (inner.block) { if (phrasing) report(inner.block, phrasing); if (hooks) hooks.onBlock(inner.block); }
        if (inner.rendersSlot) walk(contentOf(node), phrasing || inner.slotPhrasing, owner, hooks);
        continue;
      }
      if (BLOCK_TAGS.has(node.tag)) { if (phrasing) report(node, phrasing); if (hooks) hooks.onBlock(node); }
      walk(contentOf(node), phrasing || (PHRASING_ONLY.has(node.tag) ? { node, owner } : INLINE_ONLY.has(node.tag) ? { node, owner, inline: true } : null), owner, hooks);
    }
  }
  return {
    view: nodes => walk(nodes, null, null, null),
    component: component => { summary(component); walk(component.children, null, component.name, null); }
  };
}

function validateDocument(doc, context) {
  const declarations = new Map();
  for (const item of [...doc.states, ...doc.computed, ...doc.actions, ...doc.components]) {
    if (declarations.has(item.name)) throw errorAt(context, "LNX501", `Duplicate declaration “${item.name}”.`, item.line, 1, `It was first declared on line ${declarations.get(item.name)}.`);
    if (RESERVED.has(item.name) || item.name.startsWith("__") || JS_RESERVED.has(item.name)) throw errorAt(context, "LNX502", `“${item.name}” is reserved and cannot be declared.`, item.line, 1, "Choose a different JavaScript-compatible name that does not begin with __.");
    declarations.set(item.name, item.line);
  }
  for (const state of doc.states) validateExpression(state.expression, context, state.line, `initial value for state ${state.name}`);
  for (const item of doc.computed) validateExpression(item.expression, context, item.line, `computed value ${item.name}`);
  for (const action of doc.actions) validateParameterList(action.params, context, action.line, `action ${action.name}`);
  for (const component of doc.components) {
    validateParameterList(component.params.map(param => param.name), context, component.line, `component ${component.name}`);
    for (const param of component.params) if (param.defaultExpression) validateExpression(param.defaultExpression, context, component.line, `default value for ${component.name}.${param.name}`);
  }
  for (const action of doc.actions) validateStatementBlock(compileActions(action.actions, context), context, action.line, `action ${action.name}`, action.params, action.actions);
  if (doc.ready.length) validateStatementBlock(compileActions(doc.ready, context), context, doc.ready[0].line, "ready block", [], doc.ready);
  const stateNames = new Set(doc.states.map(x => x.name));
  const componentMap = new Map(doc.components.map(x => [x.name, x]));
  validateNodes(doc.view, context, stateNames, componentMap, new Set());
  for (const component of doc.components) validateNodes(component.children, context, stateNames, componentMap, new Set(component.params.map(x => x.name)), component);
  const phrasingCheck = phrasingChecker(context, componentMap);
  phrasingCheck.view(doc.view);
  for (const component of doc.components) phrasingCheck.component(component);
  if (doc.title === "LYNX App") warningAt(context, "LNXW02", "No page title was declared; using “LYNX App”.", 1, 1, "Add page \"Your title\".");
}

function validateParameterList(names, context, line, label) {
  const seen = new Set();
  for (const name of names) {
    if (seen.has(name)) throw errorAt(context, "LNX520", `Duplicate parameter “${name}” in ${label}.`, line, 1, "Give every parameter a unique name.");
    if (RESERVED.has(name) || name.startsWith("__") || JS_RESERVED.has(name)) throw errorAt(context, "LNX521", `Parameter “${name}” is reserved.`, line, 1, "Choose a different JavaScript-compatible parameter name.");
    seen.add(name);
  }
}

function validateNodes(nodes, context, stateNames, componentMap, scope, ownerComponent = null) {
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node.type === "if" || node.type === "elseif") validateExpression(node.expression, context, node.line, "condition");
    if (node.type === "else" && (!nodes[i - 1] || !["if", "elseif"].includes(nodes[i - 1].type))) throw errorAt(context, "LNX503", "else: must immediately follow if: or else if: at the same indentation.", node.line, 1, "Put else: directly after an if: block, lined up with it.");
    if (node.type === "elseif" && (!nodes[i - 1] || !["if", "elseif"].includes(nodes[i - 1].type))) throw errorAt(context, "LNX504", "else if: must immediately follow if: or another else if:.", node.line, 1, "Put else if directly after an if: block, lined up with it.");
    if (node.type === "each") { for (const name of [node.item, node.indexName]) if (RESERVED.has(name) || name.startsWith("__") || JS_RESERVED.has(name)) throw errorAt(context, "LNX528", `Loop variable “${name}” is reserved.`, node.line, 1, name === "event" ? "Pick another name, such as item: inside on blocks, event already means the browser event." : name.startsWith("__") ? "Names starting with __ are used inside LYNX itself. Pick another name, such as item." : "This name is reserved by LYNX or JavaScript. Pick another name, such as item."); validateExpression(node.expression, context, node.line, "loop collection"); validateNodes(node.children, context, stateNames, componentMap, new Set([...scope, node.item, node.indexName]), ownerComponent); continue; }
    if (["if", "elseif", "else"].includes(node.type)) { validateNodes(node.children, context, stateNames, componentMap, scope, ownerComponent); continue; }
    if (node.type === "slot" && !ownerComponent) throw errorAt(context, "LNX505", "slot can only be used inside a component.", node.line, 1, "Move slot: into a component declaration.");
    if (node.type !== "element") continue;
    const component = componentMap.get(node.originalTag);
    if (/^[A-Z]/.test(node.originalTag) && !component) { const near = suggestion(context, node.originalTag, [...componentMap.keys()], node.line, "^\\s*"); throw errorAt(context, "LNX506", `Unknown component “${node.originalTag}”.`, node.line, 1, near ? near.hint : "Declare it with component Name(...): before view:.", null, null, near && near.fix); }
    if (!component && /^[a-z]/.test(node.originalTag) && !node.originalTag.includes("-") && node.tag === node.originalTag.toLowerCase() && !ALIASES[node.originalTag] && !KNOWN_ELEMENTS.has(node.tag) && !BLOCK_TAGS.has(node.tag)) {
      const near = suggestion(context, node.originalTag, [...KNOWN_ELEMENTS, ...Object.keys(ALIASES)], node.line, "^\\s*");
      warningAt(context, "LNXW05", `“${node.originalTag}” is not an HTML element.`, node.line, near ? near.column : 1, near ? near.hint : "Check the spelling. A custom element needs a dash in its name, such as my-widget.", near && near.fix);
    }
    const attrs = node.children.filter(x => x.type === "attribute");
    const props = node.children.filter(x => x.type === "prop");
    const binds = node.children.filter(x => x.type === "bind");
    const events = node.children.filter(x => x.type === "event");
    if (!component && props.length) throw errorAt(context, "LNX507", "prop declarations are only valid inside component uses.", props[0].line, 1, "Use @attribute: for an HTML element.");
    if (component) {
      if (attrs.length || binds.length || events.length) {
        const invalid = attrs[0] || binds[0] || events[0];
        throw errorAt(context, "LNX519", `Attributes, bindings, and events cannot be attached directly to component ${component.name}.`, invalid.line, 1, "Pass data with prop declarations and place events on an HTML element inside the component or its slot.");
      }
      const allowed = new Set(component.params.map(x => x.name)); const seen = new Set();
      for (const prop of props) { if (!allowed.has(prop.name)) { const near = suggestion(context, prop.name, [...allowed], prop.line, "^\\s*prop\\s+"); throw errorAt(context, "LNX508", `Component ${component.name} has no prop named “${prop.name}”.`, prop.line, 1, (near ? near.hint + " " : "") + `Available props: ${[...allowed].join(", ") || "none"}.`, null, null, near && near.fix); } if (seen.has(prop.name)) throw errorAt(context, "LNX509", `Prop “${prop.name}” is provided more than once.`, prop.line, 1, "Give each prop once."); seen.add(prop.name); validateValue(prop.value, context, prop.line, `prop ${prop.name}`); }
      for (const param of component.params) if (!param.defaultExpression && !seen.has(param.name)) throw errorAt(context, "LNX510", `Component ${component.name} requires prop “${param.name}”.`, node.line, 1, `Add prop ${param.name}: value beneath ${component.name}:`);
    }
    if (binds.length > 1) throw errorAt(context, "LNX511", "An element can only have one bind declaration.", binds[1].line, 1, "Use a separate element for each value you bind.");
    for (const bind of binds) {
      if (!BIND_PROPERTIES.has(bind.property)) { const near = suggestion(context, bind.property, ["value", "checked"], bind.line, "^\\s*bind\\s+"); if (near) throw errorAt(context, "LNX529", `bind ${bind.property}: is not supported. bind can only set value or checked.`, bind.line, 1, near.hint, null, null, near.fix); }
      if (!BIND_PROPERTIES.has(bind.property)) throw errorAt(context, "LNX529", `bind ${bind.property}: is not supported. bind can only set value or checked.`, bind.line, 1, /^(?:inner|outer)html$|^srcdoc$/i.test(bind.property) ? "Setting HTML from data lets that data run as code. Show data with text: \"{value}\" instead." : URL_ATTRIBUTES.has(bind.property.toLowerCase()) ? `Use @${bind.property.toLowerCase()}: {${bind.name}} instead. LYNX checks URLs set that way.` : `Use bind value:, bind checked:, or an attribute such as @${bind.property.toLowerCase()}: {${bind.name}}.`);
      if (!stateNames.has(bind.name)) { const near = suggestion(context, bind.name, [...stateNames], bind.line, ":\\s*"); throw errorAt(context, "LNX512", `Cannot bind to unknown or read-only value “${bind.name}”.`, bind.line, 1, near ? `${near.hint} Bindings must target a declared state variable.` : "Bindings must target a declared state variable.", null, null, near && near.fix); }
      if (new Set(bind.modifiers).size !== bind.modifiers.length) throw errorAt(context, "LNX522", "A binding modifier was repeated.", bind.line, 1, "Remove the duplicate binding modifier.");
      for (const mod of bind.modifiers) if (!BIND_MODIFIERS.includes(mod)) { const near = suggestion(context, mod, BIND_MODIFIERS, bind.line, "\\."); throw errorAt(context, "LNX513", `Unknown binding modifier “${mod}”.`, bind.line, 1, near ? `${near.hint} Use trim, number, or lazy.` : "Use trim, number, or lazy.", null, null, near && near.fix); }
    }
    const attributeNames = new Set();
    for (const attr of attrs) { if (attributeNames.has(attr.name)) throw errorAt(context, "LNX523", `Attribute @${attr.name} is declared more than once.`, attr.line, 1, "Keep one value for each attribute."); if (attr.name === "id" && node.id) throw errorAt(context, "LNX524", "The element ID is declared in both shorthand and @id.", attr.line, 1, "Keep either #id or @id, not both."); attributeNames.add(attr.name); validateValue(attr.value, context, attr.line, `attribute @${attr.name}`); if (URL_ATTRIBUTES.has(attr.name.toLowerCase()) && !isDynamicValue(attr.value) && /^(?:javascript|vbscript):/i.test(stripQuotes(attr.value.trim()).replace(/[\u0000-\u0020\u007f-\u009f]/g, ""))) warningAt(context, "LNXW03", `@${attr.name} uses a javascript: URL.`, attr.line, 1, "Use an on click: block for behavior, and keep @href for real addresses."); if (CODE_ATTRIBUTE.test(attr.name) && isDynamicValue(attr.value)) throw errorAt(context, "LNX526", `@${attr.name} cannot use a dynamic value, because the browser runs it as code or HTML.`, attr.line, 1, /^on/i.test(attr.name) ? `Use on ${attr.name.slice(2).toLowerCase()}: with an action block instead.` : "Give it fixed text, or show the content with elements instead."); }
    if (node.text) validateInterpolations(node.text, context, node.line);
    for (const event of events) validateStatementBlock(compileActions(event.actions, context), context, event.line, `${event.event} event`, ["event"], event.actions);
    validateNodes(node.children.filter(x => !["attribute", "prop", "bind", "event"].includes(x.type)), context, stateNames, componentMap, scope, ownerComponent);
  }
}

function validateValue(value, context, line, label) {
  const trimmed = value.trim(); const expression = trimmed.match(/^\{([\s\S]+)\}$/);
  if (expression) validateExpression(expression[1], context, line, label); else validateInterpolations(stripQuotes(trimmed), context, line);
}

function validateInterpolations(text, context, line) {
  const parts = splitInterpolation(text);
  if (!parts) throw errorAt(context, "LNX514", "Unbalanced braces in an interpolated value.", line, 1, "Every {expression} needs a closing brace. To show a brace as text, write \\{ or \\}.");
  for (const part of parts) if (part.type === "expr") validateExpression(part.value, context, line, "interpolation");
}

function validateExpression(expression, context, line, label) {
  try { new Function(`return (${expression});`); }
  catch (cause) { throw errorAt(context, "LNX601", `Invalid ${label}: ${cause.message}`, line, 1, "Check parentheses, quotes, operators, commas, and property access.", null, cause); }
}

function validateStatementBlock(code, context, line, label, params, actions = []) {
  try { new Function(...params, code); }
  catch (cause) {
    // A misspelled built-in such as "incremnt count" is a JavaScript syntax error. Point at it.
    const words = [...ACTION_WORDS, ...(context.plugins || []).flatMap(plugin => Object.keys(plugin.actions))];
    for (const action of actions) {
      const first = action.text.trim().match(/^([a-z]+)\s+[^\s=(.[]/);
      if (!first || words.includes(first[1]) || JS_RESERVED.has(first[1])) continue;
      const near = suggestion(context, first[1], words, action.line, "^\\s*");
      // Only blame a statement that is broken on its own and works with the suggested word.
      const compiles = text => { try { new Function(...params, compileActions([{ ...action, text }], context)); return true; } catch (_) { return false; } };
      if (near && !compiles(action.text) && compiles(action.text.trim().replace(first[1], near.fix.replace))) throw errorAt(context, "LNX602", `Invalid code in ${label}: “${first[1]}” is not a built-in action.`, action.line, near.column, near.hint, null, cause, near.fix);
    }
    throw errorAt(context, "LNX602", `Invalid code in ${label}: ${cause.message}`, line, 1, "Use a built-in action or a valid JavaScript-compatible statement.", null, cause); }
}

module.exports = { validateDocument, isDynamicValue };
