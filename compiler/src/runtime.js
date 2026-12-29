"use strict";
// The browser runtime: the script that runs a compiled LYNX page. Part of
// stage 6; generateDocument (./generate) fills it in.
//
// buildRuntime(parts) receives JavaScript source strings the generator has
// already built and checked:
//   states               `let name = (expr);` for each state
//   namedActions         one function per declared action
//   computedDeclarations `let a, b;` for the computed names, or ""
//   computed             `a = (expr);` for each computed value, run before every render
//   bodyTemplate         the view as the inside of a template literal
//   ready                the ready: steps, or ""
//   hasReady             whether there are ready: steps (queue a render after them)
//   pluginRuntime        the plugins' runtime code, or ""
// Returns: the runtime as one IIFE string. It wraps timers and fetch so their
// callbacks rerender (#36), renders the view into #lynx-root, wires events and
// bindings, keeps focus across renders, and reports errors in a panel.
// The runtime's own helper names start with "__".
const { KEY_FILTERS } = require("./language");

function buildRuntime({ states, namedActions, computedDeclarations, computed, bodyTemplate, ready, hasReady, pluginRuntime }) {
  return `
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
  try { ${ready}${hasReady ? " __queueRender();" : ""} } catch (error) { __report(error); }
})(Promise, Reflect, Object);`;
}

module.exports = { buildRuntime };
