"use strict";
// The LYNX compiler entry point. scripts/build-compiler.js bundles this file and
// the stage modules it requires into compiler/lynx.js; edit these sources, not
// the bundle. Stages run in this order (see compileDetailed):
//   1. tokenize (./tokenize)  2. parse (./parse)  3. load plugins  4. plugin aliases and
//   transforms (./plugins)  5. semantic checks (./validate)  6. generate CSS, HTML and the runtime.
const { LynxError, normalizeError, errorAt } = require("./diagnostics");
const { tokenize, MAX_DEPTH } = require("./tokenize");
const { parseDocument } = require("./parse");
const { registerPlugin, unregisterPlugin, listPlugins, loadPlugins, applyPlugins } = require("./plugins");
const { stripQuotes } = require("./text");
const { splitInterpolation } = require("./interpolation");
const { compileActions } = require("./actions");
const { validateDocument, isDynamicValue } = require("./validate");
const { VOID_TAGS, ALIASES, URL_ATTRIBUTES, KEY_FILTERS, KNOWN_MODIFIERS, TOP_LEVEL, BIND_MODIFIERS, ACTION_WORDS, KNOWN_ELEMENTS } = require("./language");

const VERSION = "0.3.2";
const DIAGNOSTICS_URL = "https://github.com/TheCodingKnyghtX/LYNX/blob/main/docs/diagnostics.md";
function compile(source, options = {}) { return compileDetailed(source, options).html; }

function compileDetailed(source, options = {}) {
  if (typeof source !== "string") throw new LynxError("Source must be text.", { code: "LNX001", hint: "Pass a UTF-8 string to LYNX.compile()." });
  const context = { source, rawLines: source.replace(/\r\n?/g, "\n").split("\n"), warnings: [] };
  try {
    const lines = tokenize(source, context);
    if (!lines.length) throw errorAt(context, "LNX002", "The LYNX file is empty.", 1, 1, "Add a view: block with at least one element.");
    const doc = parseDocument(lines, context);
    context.plugins = loadPlugins(doc, context, options.plugins);
    applyPlugins(doc, context, VERSION);
    validateDocument(doc, context);
    const html = generateDocument(doc, context, options);
    return { html, warnings: context.warnings, plugins:context.plugins.map(x=>({name:x.name,version:x.version})), ast: options.includeAst ? doc : undefined, version: VERSION };
  } catch (error) {
    const normalized = normalizeError(error); normalized.warnings = context.warnings.slice(); throw normalized;
  }
}

function validate(source, options = {}) {
  try {
    const result = compileDetailed(source, { ...options, generatorComment: false });
    return { ok: true, diagnostics: result.warnings, version: VERSION };
  } catch (error) {
    const err = normalizeError(error);
    return { ok: false, diagnostics: [err.toDiagnostic(), ...(error.warnings || [])], version: VERSION };
  }
}

function generateDocument(doc, context, options) {
  const css = generateStyles(doc.styles, context.plugins || []); const componentMap = new Map(doc.components.map(x => [x.name, x]));
  const states = doc.states.map(x => `let ${x.name} = (${x.expression});`).join("\n  ");
  const namedActions = doc.actions.map(x => `function ${x.name}(${x.params.join(", ")}) { ${compileActions(x.actions, context)} }`).join("\n  ");
  const computedDeclarations = doc.computed.length ? `let ${doc.computed.map(x => x.name).join(", ")};` : "";
  const computed = doc.computed.map(x => `${x.name} = (${x.expression});`).join("\n    ");
  const bodyTemplate = compileNodes(doc.view, { context, componentMap, slot: "", componentStack: [] });
  const ready = doc.ready.length ? compileActions(doc.ready, context) : "";
  const pluginRuntime=(context.plugins||[]).map(x=>x.runtime).filter(Boolean).join("\n  ");
  const runtime = `
((__Promise, __Reflect, __Object) => {
  "use strict";
  // State changed in a timer or fetch callback redraws the page (#36). These
  // function declarations shadow the browser's versions for LYNX code only, and
  // are hoisted so state initializers can use them. Each callback queues a
  // render when it finishes, and again when a promise it returns settles. In a
  // promise chain the watcher handles both outcomes on its own branch, so a
  // rejection the app catches downstream is not reported as unhandled. Timers
  // drop the callback's result, so there a rejection goes to the error report,
  // after the render (which clears the error panel) has run.
  function __afterAsync(fn, reportRejection = false) { if (typeof fn !== "function") return fn; return function (...args) { let result; try { result = fn.apply(this, args); } finally { __queueRender(); } if (result && typeof result.then === "function") result.then(__queueRender, error => { __queueRender(); if (reportRejection) queueMicrotask(() => __report(error)); }); return result; }; }
  // A real Promise subclass, so instanceof Promise still holds. Its then wraps
  // both callbacks; catch, finally, await and chained thens all go through it.
  // Promise, Reflect and Object come in as parameters from outside this scope,
  // since LYNX code may declare state with those names.
  function __TrackedPromise(executor) { return __Reflect.construct(__Promise, [executor], __TrackedPromise); }
  function __track(promise) { return __TrackedPromise.resolve(promise); }
  function __trackResponse(response) { if (response && typeof response === "object") for (const name of ["json", "text", "blob", "arrayBuffer", "formData", "bytes"]) { const original = response[name]; if (typeof original === "function") { try { __Object.defineProperty(response, name, { configurable: true, value: (...args) => __track(original.apply(response, args)) }); } catch (_) {} } } return response; }
  function setTimeout(callback, ...rest) { return window.setTimeout(__afterAsync(callback, true), ...rest); }
  function setInterval(callback, ...rest) { return window.setInterval(__afterAsync(callback, true), ...rest); }
  function requestAnimationFrame(callback) { return window.requestAnimationFrame(__afterAsync(callback, true)); }
  function fetch(...args) { return __track(window.fetch(...args).then(__trackResponse)); }
  __Object.setPrototypeOf(__TrackedPromise, __Promise);
  __TrackedPromise.prototype = __Object.create(__Promise.prototype, { constructor: { value: __TrackedPromise, writable: true, configurable: true }, then: { value(onFulfilled, onRejected) { return __Promise.prototype.then.call(this, __afterAsync(onFulfilled), __afterAsync(onRejected)); }, writable: true, configurable: true } });
  const __root = document.getElementById("lynx-root");
  ${states}
  ${computedDeclarations}
  ${pluginRuntime}
  ${namedActions}
  let __handlers = [], __bindings = new Map(), __eventSiteCounts = new Map(), __bindSiteCounts = new Map(), __globalCleanups = [], __scheduled = false, __rendering = false, __currentEvent = null, __restoringFocus = false;
  const __debounceTimers = new Map(), __throttleTimes = new Map(), __onceFired = new Set();
  const __esc = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  const __classNames = (...values) => { const out = []; const add = value => { if (!value) return; if (Array.isArray(value)) { value.forEach(add); return; } if (typeof value === "object") { Object.keys(value).forEach(key => { if (value[key]) out.push(key); }); return; } String(value).split(/\\s+/).filter(Boolean).forEach(item => out.push(item)); }; values.forEach(add); return [...new Set(out)].join(" "); };
  function __cssPart(value) { const text = String(value ?? ""); return /[;{}]/.test(text) ? "" : text; }
  function __url(value) { if (value === false || value === null || value === undefined || value === true) return value; const text = String(value); if (/^(?:javascript|vbscript):/i.test(text.replace(/[\\u0000-\\u0020\\u007f-\\u009f]/g, ""))) { console.warn("LYNX blocked an unsafe URL:", text.slice(0, 80)); return "about:blank#blocked"; } return text; }
  const __attr = (name, value) => { if (value === false || value === null || value === undefined) return ""; if (value === true) return " " + name; if (name === "class") value = __classNames(value); if (name === "style" && value && typeof value === "object") value = Object.entries(value).filter(([,v]) => v !== null && v !== undefined && v !== false).filter(([k,v]) => /^(?:--[A-Za-z0-9_-]+|-?[A-Za-z][A-Za-z0-9_-]*)$/.test(k) && !/[;{}]/.test(String(v))).map(([k,v]) => k.replace(/[A-Z]/g, m => "-" + m.toLowerCase()) + ":" + v).join(";"); return " " + name + '=\"' + __esc(value) + '\"'; };
  const __list = value => Array.isArray(value) ? value : (value == null ? [] : (typeof value[Symbol.iterator] === "function" ? Array.from(value) : Object.entries(value)));
  const __event = config => { const id = __handlers.length, occurrence = __eventSiteCounts.get(config.site) || 0; __eventSiteCounts.set(config.site, occurrence + 1); config.key = config.site + ":" + occurrence; __handlers.push(config); return config.target === "element" ? " data-lynx-event-" + id : ""; };
  const __bind = config => { const occurrence = __bindSiteCounts.get(config.site) || 0; __bindSiteCounts.set(config.site, occurrence + 1); const key = config.site + ":" + occurrence; __bindings.set(key, config); return " data-lynx-bind=\\\"" + key + "\\\""; };
  const __dispatch = (name, detail, origin) => (origin && origin.dispatchEvent ? origin : __root).dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  const __queueRender = () => { if (__scheduled) return; __scheduled = true; queueMicrotask(() => { __scheduled = false; __safeRender(); }); };
  const __report = error => { console.error("LYNX runtime error", error); let panel = document.getElementById("lynx-runtime-error"); if (!panel && document.body) { panel = document.createElement("pre"); panel.id = "lynx-runtime-error"; panel.setAttribute("role", "alert"); document.body.appendChild(panel); } if (panel) panel.textContent = "LYNX runtime error: " + (error && error.message ? error.message : String(error)); try { if (__root) __root.dispatchEvent(new CustomEvent("lynx:error", { detail: error, bubbles: true })); } catch (_) {} };
  const __clearError = () => { const panel = document.getElementById("lynx-runtime-error"); if (panel && panel.remove) panel.remove(); };
  const __passes = (entry, event) => { const mods = entry.modifiers; if (mods.includes("self") && event.target !== event.currentTarget) return false; if (mods.includes("ctrl") && !event.ctrlKey) return false; if (mods.includes("shift") && !event.shiftKey) return false; if (mods.includes("alt") && !event.altKey) return false; if (mods.includes("meta") && !event.metaKey) return false; const keyboardEvent = /^key(?:down|up|press)$/i.test(entry.type); if (keyboardEvent) { const keyMap = ${JSON.stringify(KEY_FILTERS)}; const eventKey = event.key === "Esc" ? "Escape" : event.key === "Spacebar" ? " " : event.key; for (const key of Object.keys(keyMap)) if (mods.includes(key) && eventKey !== keyMap[key]) return false; } else { const buttons = { left: 0, middle: 1, right: 2 }; for (const key of Object.keys(buttons)) if (mods.includes(key) && event.button !== buttons[key]) return false; } return true; };
  const __invoke = (entry, event) => { const key = entry.key; if (__restoringFocus) return; if (!__passes(entry, event) || (entry.modifiers.includes("once") && __onceFired.has(key))) return; if (entry.modifiers.includes("prevent") && event.cancelable !== false) event.preventDefault(); if (entry.modifiers.includes("stop")) event.stopPropagation(); const run = () => { if (entry.modifiers.includes("once")) __onceFired.add(key); const previousEvent = __currentEvent; __currentEvent = event; try { entry.handler(event); __queueRender(); } catch (error) { __report(error); } finally { __currentEvent = previousEvent; } }; if (entry.debounce) { clearTimeout(__debounceTimers.get(key)); __debounceTimers.set(key, window.setTimeout(() => { __debounceTimers.delete(key); run(); }, entry.debounce)); return; } if (entry.throttle) { const now = Date.now(), last = __throttleTimes.get(key) || 0; if (now - last < entry.throttle) return; __throttleTimes.set(key, now); } run(); };
  function __safeRender() { if (__rendering) return; if (!__root) { __report(new Error("LYNX root element was not found.")); return; } try { __rendering = true; __clearError(); __render(); } catch (error) { __report(error); } finally { __rendering = false; } }
  function __render() {
    const __activeElement = document.activeElement; const __activeInside = !!(__activeElement && __activeElement !== __root && __root.contains && __root.contains(__activeElement)); let __activeEventKey = null; if (__activeInside && __activeElement.attributes) for (const attribute of Array.from(__activeElement.attributes)) { const match = /^data-lynx-event-(\\d+)$/.exec(attribute.name); if (match && __handlers[Number(match[1])]) { __activeEventKey = __handlers[Number(match[1])].key; break; } } const __activeId = __activeInside && __activeElement.id ? __activeElement.id : null; const __activeBindKey = __activeElement && __activeElement.getAttribute ? __activeElement.getAttribute("data-lynx-bind") : null; const __selection = __activeElement && typeof __activeElement.selectionStart === "number" ? [__activeElement.selectionStart, __activeElement.selectionEnd] : null;
    __globalCleanups.forEach(fn => fn()); __globalCleanups = []; __handlers = []; __bindings = new Map(); __eventSiteCounts = new Map(); __bindSiteCounts = new Map();
    ${computed}
    __root.innerHTML = \`${bodyTemplate}\`;
    for (let id = 0; id < __handlers.length; id += 1) { const entry = __handlers[id]; const listener = event => __invoke(entry, event); const options = { capture: entry.modifiers.includes("capture"), passive: entry.modifiers.includes("passive") }; if (entry.target === "element") { const element = __root.querySelector("[data-lynx-event-" + id + "]"); if (element) element.addEventListener(entry.type, listener, options); } else { const target = entry.target === "window" ? window : document; target.addEventListener(entry.type, listener, options); __globalCleanups.push(() => target.removeEventListener(entry.type, listener, options)); } }
    __root.querySelectorAll("[data-lynx-bind]").forEach(element => { const key = element.getAttribute("data-lynx-bind"), binding = __bindings.get(key); if (!binding) return; const property = binding.property === "auto" ? (element.type === "checkbox" || element.type === "radio" ? "checked" : "value") : binding.property; const value = binding.getter(); if (element[property] !== value && String(element[property]) !== String(value ?? "")) element[property] = value ?? ""; const eventName = binding.modifiers.includes("lazy") || property === "checked" || element.tagName === "SELECT" ? "change" : "input"; element.addEventListener(eventName, () => { let next = element[property]; if (binding.modifiers.includes("trim") && typeof next === "string") next = next.trim(); if (binding.modifiers.includes("number")) next = next === "" ? null : Number(next); binding.setter(next); __queueRender(); }); });
    if (__activeBindKey !== null) { const next = __root.querySelector('[data-lynx-bind="' + __activeBindKey + '"]'); if (next) { __restoringFocus = true; try { next.focus(); } finally { __restoringFocus = false; } if (__selection && typeof next.setSelectionRange === "function") try { next.setSelectionRange(__selection[0], __selection[1]); } catch (_) {} } } else if (__activeEventKey !== null || __activeId !== null) { let next = null; if (__activeEventKey !== null) for (let id = 0; id < __handlers.length && !next; id += 1) if (__handlers[id].key === __activeEventKey && __handlers[id].target === "element") next = __root.querySelector("[data-lynx-event-" + id + "]"); if (!next && __activeId !== null) next = Array.from(__root.querySelectorAll("[id]")).find(element => element.id === __activeId) || null; if (next && typeof next.focus === "function" && document.activeElement !== next) { __restoringFocus = true; try { next.focus(); } finally { __restoringFocus = false; } } }
  }
  __safeRender();
  try { ${ready}${doc.ready.length ? " __queueRender();" : ""} } catch (error) { __report(error); }
})(Promise, Reflect, Object);`;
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

function format(source, indentSize = 2) {
  const raw = String(source).replace(/\r\n?/g, "\n").split("\n"); const stack = [0]; const out = [];
  for (const line of raw) {
    if (!line.trim()) { if (out.length && out[out.length - 1] !== "") out.push(""); continue; }
    const spaces = line.match(/^ */)[0].length; while (stack.length > 1 && spaces < stack[stack.length - 1]) stack.pop();
    if (spaces > stack[stack.length - 1]) stack.push(spaces); const level = Math.max(0, stack.indexOf(spaces) >= 0 ? stack.indexOf(spaces) : stack.length - 1);
    out.push(" ".repeat(level * indentSize) + line.trimEnd().trimStart());
  }
  while (out.length && !out[out.length - 1]) out.pop(); return out.join("\n") + "\n";
}

function escapeHtml(value) { return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"); }
function escapeAttribute(value) { return escapeHtml(value).replaceAll('"', "&quot;").replaceAll("'", "&#39;"); }
function escapeTemplate(value) { return String(value).replaceAll("\\", "\\\\").replaceAll("`", "\\`").replaceAll("${", "\\${"); }
function indentText(value, spaces) { const prefix = " ".repeat(spaces); return value.split("\n").map(line => prefix + line).join("\n"); }

// Link to the code's entry in docs/diagnostics.md, or null for a string that isn't a LYNX code.
function diagnosticUrl(code) {
  return /^LNXW?\d{2,3}$/.test(String(code)) ? `${DIAGNOSTICS_URL}#${String(code).toLowerCase()}` : null;
}
// Word lists for editors (Studio autocomplete, later the VS Code extension). Copies, so callers can't change the compiler's.
function vocabulary() {
  return { topLevel: TOP_LEVEL.slice(), aliases: Object.keys(ALIASES), elements: [...KNOWN_ELEMENTS], modifiers: [...KNOWN_MODIFIERS], keyFilters: Object.keys(KEY_FILTERS), mouseButtons: ["left", "middle", "right"], bindProperties: ["value", "checked"], bindModifiers: BIND_MODIFIERS.slice(), actionWords: ACTION_WORDS.slice() };
}
module.exports = { compile, compileDetailed, validate, format, registerPlugin, unregisterPlugin, listPlugins, diagnosticUrl, vocabulary, version: VERSION, LynxError };
