"use strict";
// Plugins: the registry (registerPlugin, unregisterPlugin, listPlugins), and
// compiler stages 3 and 4. Plugin objects are described in PLUGIN-GUIDE.md.
const { LynxError, errorAt } = require("./diagnostics");
const { ALIASES } = require("./language");

const PLUGIN_REGISTRY = new Map();
function normalizePlugin(plugin) {
  if (!plugin || typeof plugin !== "object") throw new LynxError("A plugin must export an object.", { code: "LNX700" });
  if (!/^[a-z][a-z0-9-]*$/.test(plugin.name || "")) throw new LynxError("A plugin needs a lowercase kebab-case name.", { code: "LNX700", hint: "Example: lynx-toolkit" });
  const value={...plugin,version:String(plugin.version||"0.0.0"),aliases:plugin.aliases||{},actions:plugin.actions||{},styles:String(plugin.styles||""),runtime:String(plugin.runtime||"")};
  value.aliases=Object.fromEntries(Object.entries(value.aliases).map(([name,alias])=>{
    const invalid=()=>Object.assign(new LynxError(`Plugin ${value.name} has an invalid alias “${name}”.`,{code:"LNX702",hint:"Alias names must start with a lowercase letter and use only letters, digits, - or _, and each alias needs a lowercase tag, such as { tag: \"section\" }."}),{pluginName:value.name});
    if(!/^[a-z][\w-]*$/.test(name)||!alias||typeof alias!=="object") throw invalid();
    const tag=alias.tag;
    if(!/^[a-z][\w-]*$/.test(tag||"")) throw invalid();
    const classes=alias.classes;
    // Copy the other enumerable own fields like a spread would, without reading tag or classes a second time.
    const copy={};
    for(const key of Reflect.ownKeys(alias)) if(key!=="tag"&&key!=="classes"&&Object.prototype.propertyIsEnumerable.call(alias,key)) copy[key]=alias[key];
    return [name,{...copy,tag,classes:Array.isArray(classes)?classes.map(String):[]}];
  }));
  for(const [name,fn] of Object.entries(value.actions)) if(!/^[a-z][\w-]*$/.test(name)||typeof fn!=="function") throw Object.assign(new LynxError(`Plugin ${value.name} has an invalid action “${name}”.`,{code:"LNX703",hint:"Action names must start with a lowercase letter and use only letters, digits, - or _, and each action must be a function."}),{pluginName:value.name});
  return value;
}
function registerPlugin(plugin){const value=normalizePlugin(plugin);PLUGIN_REGISTRY.set(value.name,value);return value;}
function unregisterPlugin(name){return PLUGIN_REGISTRY.delete(String(name));}
function listPlugins(){return [...PLUGIN_REGISTRY.values()].map(x=>({name:x.name,version:x.version,description:x.description||""}));}
function pluginPool(extra){const pool=new Map(PLUGIN_REGISTRY);for(const item of extra||[]){const value=typeof item==="string"?PLUGIN_REGISTRY.get(item):normalizePlugin(item);if(!value)throw new LynxError(`Plugin “${item}” is not registered.`,{code:"LNX701"});pool.set(value.name,value);}return pool;}

// Stage 3: find the plugins this page uses.
// Receives: the document from stage 2, the context, and options.plugins (plugin
// objects or names of registered plugins). Returns the plugins named by the
// page's `use` lines, normalized, in `use` order.
// Errors: LNX701 (a used plugin is not available); LNX702 and LNX703 (invalid
// plugin alias or action), pointed at the matching `use` line, or line 1 when
// no `use` line names that plugin; LNX700 (a passed plugin is not an object or
// has an invalid name), which has no line. Bad or duplicate `use` lines
// (LNX700, LNX705) are parse errors, raised in stage 2.
function loadPlugins(doc, context, extra) {
  let pool; try { pool=pluginPool(extra); } catch (error) {
    // Point plugin definition errors at the use line that activates the plugin.
    if (error instanceof LynxError && !error.line && error.pluginName) { const use = doc.uses.find(x => x.name === error.pluginName); throw errorAt(context, error.code, error.message, use ? use.line : 1, 1, error.hint); }
    throw error;
  } return doc.uses.map(use=>{const plugin=pool.get(use.name);if(!plugin)throw errorAt(context,"LNX701",`Plugin “${use.name}” is not available.`,use.line,1,"Register it, pass it in compile options, or load it with --plugin.");return plugin;});
}

// Stage 4: let the page's plugins change the document, in place.
// Receives: the document, and the context with context.plugins from stage 3.
// First each plugin alias (plugin.aliases) is applied to element nodes whose
// originalTag matches, setting tag and prepending the alias classes. Then each
// plugin's transformDocument(doc, { version }) runs, in `use` order.
// Errors: LNX706 (an alias clashes with a built-in or another plugin's alias),
// LNX704 (a transform threw).
function applyPlugins(doc, context, version) {
  applyPluginAliases(doc,context);
  for(const plugin of context.plugins)if(typeof plugin.transformDocument==="function")try{plugin.transformDocument(doc,{version});}catch(cause){throw errorAt(context,"LNX704",`Plugin ${plugin.name} transform failed: ${cause.message}`,1,1,"Check the plugin implementation.",null,cause);}
}

function applyPluginAliases(doc,context){const aliases=new Map();for(const plugin of context.plugins)for(const [name,alias] of Object.entries(plugin.aliases)){if(ALIASES[name]||aliases.has(name))throw errorAt(context,"LNX706",`Plugin alias “${name}” conflicts with another alias.`,1,1,"Use only one of the plugins that define this alias on this page.");aliases.set(name,alias);}const visit=nodes=>{for(const node of nodes){if(node.type==="element"){const alias=aliases.get(node.originalTag);if(alias){node.tag=alias.tag;node.classes=[...alias.classes,...node.classes];}visit(node.children||[]);}else if(node.children)visit(node.children);}};visit(doc.view);for(const component of doc.components)visit(component.children);}

module.exports = { registerPlugin, unregisterPlugin, listPlugins, loadPlugins, applyPlugins };
