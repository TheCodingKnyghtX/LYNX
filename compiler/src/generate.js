"use strict";
// Stage 6: generate the page: CSS, the HTML template and the browser runtime.
//
// Receives: the checked document (after stage 5), the context with
// context.plugins, and the compile options (generatorComment: false leaves out
// the generator meta tag).
// Returns: one complete HTML document as a string. It embeds the page's CSS
// (styles plus plugin styles) in <style>, and one <script> whose runtime keeps
// the declared state, rerenders the view template after events, binds and
// async callbacks, and runs the ready: steps once.
// The output is deterministic: the same document and options give the same
// bytes, which is what the golden files in test/golden check.
// Errors: LNX603 when the generated runtime is not valid JavaScript (a
// compiler bug or an invalid name that slipped past stage 5), and the markup
// errors raised while expanding elements and components: LNX515, LNX516,
// LNX517, LNX518 and LNX527.
const { LynxError, errorAt } = require("./diagnostics");
const { MAX_DEPTH } = require("./tokenize");
const { stripQuotes } = require("./text");
const { splitInterpolation } = require("./interpolation");
const { compileActions } = require("./actions");
const { isDynamicValue } = require("./validate");
const { VERSION } = require("./version");
const { buildRuntime } = require("./runtime");
const { VOID_TAGS, URL_ATTRIBUTES } = require("./language");

function generateDocument(doc, context, options) {
  const css = generateStyles(doc.styles, context.plugins || []); const componentMap = new Map(doc.components.map(x => [x.name, x]));
  const states = doc.states.map(x => `let ${x.name} = (${x.expression});`).join("\n  ");
  const namedActions = doc.actions.map(x => `function ${x.name}(${x.params.join(", ")}) { ${compileActions(x.actions, context)} }`).join("\n  ");
  const computedDeclarations = doc.computed.length ? `let ${doc.computed.map(x => x.name).join(", ")};` : "";
  const computed = doc.computed.map(x => `${x.name} = (${x.expression});`).join("\n    ");
  const bodyTemplate = compileNodes(doc.view, { context, componentMap, slot: "", componentStack: [] });
  const ready = doc.ready.length ? compileActions(doc.ready, context) : "";
  const pluginRuntime=(context.plugins||[]).map(x=>x.runtime).filter(Boolean).join("\n  ");
  const runtime = buildRuntime({ states, namedActions, computedDeclarations, computed, bodyTemplate, ready, hasReady: doc.ready.length > 0, pluginRuntime });
  try { new Function(runtime); }
  catch (cause) { throw errorAt(context, "LNX603", `The generated runtime is invalid: ${cause.message}`, 1, 1, "Check declaration names and report this compiler issue if valid LYNX produced the error.", null, cause); }
  const safeRuntime = runtime.replace(/<\/script/gi, "<\\/script"); const safeCss = css.replace(/<\/style/gi, "<\\/style"); const generator = options.generatorComment === false ? "" : `\n  <meta name="generator" content="LYNX ${VERSION}">`;
  return `<!doctype html>\n<html lang="${escapeAttribute(doc.lang)}">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">${generator}\n  <title>${escapeHtml(doc.title)}</title>\n  <style>\n${indentText(safeCss, 4)}\n  </style>\n</head>\n<body>\n  <div id="lynx-root"></div>\n  <script>${safeRuntime}\n  </script>\n</body>\n</html>\n`;
}

function generateStyles(rules, plugins = []) {
  const base = `* { box-sizing: border-box; }\n[hidden] { display: none !important; }\n.lynx-row { display: flex; align-items: center; gap: 1rem; }\n.lynx-column, .lynx-stack { display: flex; flex-direction: column; gap: 1rem; }\n#lynx-runtime-error { position: fixed; z-index: 2147483647; right: 1rem; bottom: 1rem; max-width: min(42rem, calc(100vw - 2rem)); max-height: 40vh; overflow: auto; margin: 0; padding: 1rem; border: 1px solid #ff7b7b; border-radius: .7rem; color: #ffeaea; background: #5b1010; white-space: pre-wrap; font: 13px/1.5 ui-monospace, monospace; }`;
  const custom=rules.map(rule=>flattenRule(rule,null)).filter(Boolean).join("\n\n");const pluginCss=plugins.map(x=>x.styles).filter(Boolean).join("\n\n");return [base,pluginCss,custom].filter(Boolean).join("\n\n");
}

function flattenRule(rule, parentSelector) {
  if (rule.selector.startsWith("@")) { const declarations = rule.items.filter(x => x.type === "declaration"); const rules = rule.items.filter(x => x.type === "rule"); const direct = declarations.length ? (parentSelector ? `${parentSelector} {\n${declarations.map(x => `  ${x.property}: ${x.value};`).join("\n")}\n}` : declarations.map(x => `${x.property}: ${x.value};`).join("\n")) : ""; const inside = [direct, ...rules.map(x => flattenRule(x, parentSelector))].filter(Boolean).join("\n\n"); return `${rule.selector} {\n${indentText(inside, 2)}\n}`; }
  const selector = parentSelector ? (rule.selector.includes("&") ? rule.selector.replaceAll("&", parentSelector) : `${parentSelector} ${rule.selector}`) : rule.selector;
  const declarations = rule.items.filter(x => x.type === "declaration"), children = rule.items.filter(x => x.type === "rule");
  const own = declarations.length ? `${selector} {\n${declarations.map(x => `  ${x.property}: ${x.value};`).join("\n")}\n}` : "";
  return [own, children.map(child => flattenRule(child, selector)).filter(Boolean).join("\n\n")].filter(Boolean).join("\n\n");
}

function compileNodes(nodes, env) {
  let output = "";
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node.type === "if") {
      const branches = [{ expression: node.expression, children: node.children }]; let elseChildren = null;
      while (nodes[i + 1] && nodes[i + 1].type === "elseif") { i += 1; branches.push({ expression: nodes[i].expression, children: nodes[i].children }); }
      if (nodes[i + 1] && nodes[i + 1].type === "else") { i += 1; elseChildren = nodes[i].children; }
      let expression = elseChildren ? `\`${compileNodes(elseChildren, env)}\`` : "``";
      for (let b = branches.length - 1; b >= 0; b -= 1) expression = `((${branches[b].expression}) ? \`${compileNodes(branches[b].children, env)}\` : ${expression})`;
      output += `\${${expression}}`;
    } else if (node.type === "elseif" || node.type === "else") throw new LynxError(`${node.type} must follow if at the same indentation.`, { code: "LNX515", line: node.line });
    else if (node.type === "each") output += `\${__list(${node.expression}).map((${node.item}, ${node.indexName}) => \`${compileNodes(node.children, env)}\`).join("")}`;
    else if (node.type === "element") output += compileElement(node, env);
    else if (node.type === "slot") output += env.slot || "";
    else throw new LynxError(`${node.type} can only appear inside an element.`, { code: "LNX516", line: node.line, hint: "Indent it under the element it belongs to." });
  }
  return output;
}

function compileElement(node, env) {
  const component = env.componentMap.get(node.originalTag); if (component) return compileComponent(node, component, env);
  const attributes = node.children.filter(x => x.type === "attribute"), events = node.children.filter(x => x.type === "event"), bindings = node.children.filter(x => x.type === "bind"), content = node.children.filter(x => !["attribute", "event", "bind", "prop"].includes(x.type));
  const classAttribute = attributes.find(attr => attr.name === "class");
  let attrs = ""; if (node.id) attrs += ` id="${escapeAttribute(node.id)}"`;
  if (classAttribute) attrs += `\${__attr("class", __classNames(${JSON.stringify(node.classes.join(" "))}, ${compileValueExpression(classAttribute.value)}))}`;
  else if (node.classes.length) attrs += ` class="${escapeAttribute(node.classes.join(" "))}"`;
  for (const attr of attributes) if (attr !== classAttribute) attrs += `\${__attr(${JSON.stringify(attr.name)}, ${URL_ATTRIBUTES.has(attr.name.toLowerCase()) && isDynamicValue(attr.value) ? `__url(${compileValueExpression(attr.value)})` : compileValueExpression(attr.value, attr.name.toLowerCase() === "style")})}`;
  for (const event of events) attrs += `\${__event(${compileEventConfig(event, env.context)})}`;
  if (bindings.length) { const binding = bindings[0]; attrs += `\${__bind({ site: ${JSON.stringify("bind:" + binding.line)}, getter: () => ${binding.name}, setter: value => { ${binding.name} = value; }, property: ${JSON.stringify(binding.property)}, modifiers: ${JSON.stringify(binding.modifiers)} })}`; }
  if (VOID_TAGS.has(node.tag)) { if (node.text || content.length) throw new LynxError(`<${node.tag}> cannot contain text or child elements.`, { code: "LNX517", line: node.line, hint: "Put the text next to it instead. For an image description, use @alt:." }); return `<${node.tag}${attrs}>`; }
  const inline = node.text === null || node.text === "" ? "" : compileText(node.text); return `<${node.tag}${attrs}>${inline}${compileNodes(content, env)}</${node.tag}>`;
}

function compileComponent(node, component, env) {
  if (env.componentStack.length >= MAX_DEPTH) throw new LynxError(`Components are nested more than ${MAX_DEPTH} levels deep.`, { code: "LNX527", line: node.line, hint: "Flatten the component structure so fewer components sit inside each other." });
  if (env.componentStack.includes(component.name)) throw new LynxError(`Recursive component cycle: ${[...env.componentStack, component.name].join(" -> ")}`, { code: "LNX518", line: node.line, hint: "Recursive components are not supported. Remove the cycle between these components." });
  const props = new Map(node.children.filter(x => x.type === "prop").map(x => [x.name, x]));
  const slotNodes = node.children.filter(x => !["prop", "attribute", "event", "bind"].includes(x.type));
  const inlineSlot = node.text === null || node.text === "" ? "" : compileText(node.text);
  const slot = inlineSlot + compileNodes(slotNodes, env);
  const entries = component.params.filter(param => props.has(param.name)).map(param => `${JSON.stringify(param.name)}: ${compileValueExpression(props.get(param.name).value)}`);
  const args = component.params.map(param => param.defaultExpression ? `${param.name} = (${param.defaultExpression})` : param.name).join(", ");
  const body = compileNodes(component.children, { ...env, slot, componentStack: [...env.componentStack, component.name] });
  return `\${(({ ${args} }) => \`${body}\`)({ ${entries.join(", ")} })}`;
}

function compileEventConfig(event, context) {
  const code = compileActions(event.actions, context); return `{ site: ${JSON.stringify("event:" + event.line)}, type: ${JSON.stringify(event.event)}, target: ${JSON.stringify(event.target)}, modifiers: ${JSON.stringify(event.modifiers)}, debounce: ${event.debounce}, throttle: ${event.throttle}, handler: event => { ${code} } }`;
}

function compileValueExpression(value, css = false) {
  const trimmed = value.trim(); if (!trimmed) return '""'; const expression = trimmed.match(/^\{([\s\S]+)\}$/); if (expression) return `(${expression[1]})`;
  const unquoted = stripQuotes(trimmed); if (unquoted !== trimmed || /^['"`]/.test(trimmed)) return compileRawString(unquoted, css);
  if (["true", "false", "null", "undefined"].includes(trimmed) || /^-?\d+(?:\.\d+)?$/.test(trimmed)) return trimmed;
  return JSON.stringify(trimmed);
}

// Splits quoted text into literal parts and {expression} parts. \{ and \} are
// literal braces. Braces inside an expression's strings, template literals and
// object literals are understood, so {'}'} and { {a: 1}.a } work. An empty {} stays
// literal text, as before. Returns null for unbalanced braces.
function compileRawString(text, css = false) {
  let output = ""; for (const part of splitInterpolation(text) || [{ type: "text", value: text }]) output += part.type === "text" ? escapeTemplate(part.value) : css ? `\${__cssPart(${part.value})}` : `\${String(${part.value} ?? "")}`;
  return `\`${output}\``;
}

function compileText(text) {
  text = stripQuotes(text.trim()); let output = "";
  for (const part of splitInterpolation(text) || [{ type: "text", value: text }]) output += part.type === "text" ? escapeTemplate(escapeHtml(part.value)) : `\${__esc(${part.value})}`;
  return output;
}

function escapeHtml(value) { return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"); }
function escapeAttribute(value) { return escapeHtml(value).replaceAll('"', "&quot;").replaceAll("'", "&#39;"); }
function escapeTemplate(value) { return String(value).replaceAll("\\", "\\\\").replaceAll("`", "\\`").replaceAll("${", "\\${"); }
function indentText(value, spaces) { const prefix = " ".repeat(spaces); return value.split("\n").map(line => prefix + line).join("\n"); }

// Link to the code's entry in docs/diagnostics.md, or null for a string that isn't a LYNX code.

module.exports = { generateDocument };
