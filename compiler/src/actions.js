"use strict";
// Turning action steps (`set`, `toggle`, `increment`, `go`, plugin actions,
// plain JavaScript ...) into JavaScript. Shared by the checks (stage 5), which
// compile steps to check their syntax, and the generator (stage 6).
//
// compileActions(actions, context) receives action steps [{ text, ... }] from
// the parser and a context whose plugins supply extra actions; it returns one
// string of JavaScript statements. Errors: LNX707 when a plugin action throws.
const { LynxError } = require("./diagnostics");

function compileActions(actions, context = {}) {
  return actions.map(action => {
    const text=action.text.trim();
    for(const plugin of context.plugins||[])for(const [name,fn] of Object.entries(plugin.actions))if(text===name||text.startsWith(name+" ")){try{const code=fn({text,argument:text.slice(name.length).trim(),plugin:{name:plugin.name,version:plugin.version}});if(typeof code!=="string"||!code.trim())throw new Error("action compiler returned no code");return /[;}\n]$/.test(code.trim())?code:code+";";}catch(cause){throw new LynxError(`Plugin ${plugin.name} action “${name}” failed: ${cause.message}`,{code:"LNX707",line:action.line,hint:"Check the plugin action syntax."});}}
    let match = text.match(/^set\s+(.+?)\s*=\s*(.+)$/); if (match) return `${match[1]} = ${match[2]};`;
    match = text.match(/^toggle\s+(.+)$/); if (match) return `${match[1]} = !(${match[1]});`;
    match = text.match(/^increment\s+(.+?)(?:\s+by\s+(.+))?$/); if (match) return `${match[1]} += (${match[2] || "1"});`;
    match = text.match(/^decrement\s+(.+?)(?:\s+by\s+(.+))?$/); if (match) return `${match[1]} -= (${match[2] || "1"});`;
    match = text.match(/^append\s+(.+)\s+to\s+([A-Za-z_$][\w$]*)$/); if (match) return `${match[2]} = [...${match[2]}, ${match[1]}];`;
    match = text.match(/^remove\s+(.+)\s+from\s+([A-Za-z_$][\w$]*)$/); if (match) return `${match[2]} = ${match[2]}.filter((_, __index) => __index !== (${match[1]}));`;
    match = text.match(/^clear\s+([A-Za-z_$][\w$]*)$/); if (match) return `${match[1]} = Array.isArray(${match[1]}) ? [] : "";`;
    match = text.match(/^show\s+(.+)$/); if (match) return `alert(${match[1]});`;
    match = text.match(/^log\s+(.+)$/); if (match) return `console.log(${match[1]});`;
    match = text.match(/^go\s+(.+)$/); if (match) return `window.location.href = __url(${match[1]});`;
    match = text.match(/^dispatch\s+(.+?)(?:\s+with\s+(.+))?$/); if (match) return `__dispatch(${match[1]}, ${match[2] || "null"}, __currentEvent && __currentEvent.currentTarget ? __currentEvent.currentTarget : __root);`;
    if (text === "prevent") return "if (__currentEvent && __currentEvent.cancelable !== false) __currentEvent.preventDefault();"; if (text === "stop") return "if (__currentEvent) __currentEvent.stopPropagation();";
    return /[;{}]$/.test(text) ? text : `${text};`;
  }).join(" ");
}

module.exports = { compileActions };
