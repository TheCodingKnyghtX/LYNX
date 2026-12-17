"use strict";
const assert=require("assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const LYNX=require("../compiler/lynx.js"),plugin=require("../plugins/lynx-toolkit.js");
assert.strictEqual(LYNX.version,"0.3.0");
assert.throws(()=>LYNX.compile('page "x"\nuse "missing"\nview:\n  text: "x"'),e=>e.code==="LNX701");
const result=LYNX.compileDetailed(fs.readFileSync(path.join(__dirname,"../examples/plugin-toolkit.lynx"),"utf8"),{plugins:[plugin]});
assert.deepStrictEqual(result.plugins,[{name:"lynx-toolkit",version:"1.0.0"}]);
assert(result.html.includes("lx-panel"));assert(result.html.includes("LYNXToolkit.toast"));assert(result.html.includes("lynx-toolkit-toast"));
const script=result.html.match(/<script>([\s\S]*?)<\/script>/i)[1];new Function(script);
LYNX.registerPlugin(plugin);assert(LYNX.listPlugins().some(x=>x.name==="lynx-toolkit"));assert(LYNX.unregisterPlugin("lynx-toolkit"));
assert.throws(()=>LYNX.registerPlugin({name:"Bad Name"}),e=>e.code==="LNX700");
// Normalization must not alter caller-owned alias maps, objects, or class arrays.
const panel={tag:"section"};
const classes=["featured",42];
const card=Object.freeze({tag:"article",classes:Object.freeze(classes)});
const aliases=Object.freeze({panel,card});
const demo=Object.freeze({name:"demo",aliases});
const demoSource='page "Demo"\nuse "demo"\nview:\n  panel:\n    card: "Hello"';
const normalized=LYNX.registerPlugin(demo);
try {
  assert.deepStrictEqual(panel,{tag:"section"});
  assert.deepStrictEqual(card,{tag:"article",classes:["featured",42]});
  assert.notStrictEqual(normalized.aliases,aliases);
  assert.notStrictEqual(normalized.aliases.panel,panel);
  assert.notStrictEqual(normalized.aliases.card,card);
  assert.notStrictEqual(normalized.aliases.card.classes,classes);
  assert.deepStrictEqual(normalized.aliases.panel.classes,[]);
  assert.deepStrictEqual(normalized.aliases.card.classes,["featured","42"]);
  const ast=LYNX.compileDetailed(demoSource,{includeAst:true}).ast.view[0];
  assert.strictEqual(ast.tag,"section");
  assert.strictEqual(ast.children[0].tag,"article");
  assert.deepStrictEqual(ast.children[0].classes,["featured","42"]);
} finally {
  LYNX.unregisterPlugin("demo");
}
// Passing a plugin directly to compilation uses the same normalization path.
const frozenAlias=Object.freeze({tag:"section"});
const inlinePlugin=Object.freeze({name:"demo",aliases:Object.freeze({panel:frozenAlias})});
const inlineAst=LYNX.compileDetailed('use "demo"\nview:\n  panel:',{plugins:[inlinePlugin],includeAst:true}).ast;
assert.strictEqual(inlineAst.view[0].tag,"section");
assert.deepStrictEqual(frozenAlias,{tag:"section"});
// A later invalid alias must not leave earlier caller aliases partially normalized.
const validAlias={tag:"div"};
assert.throws(()=>LYNX.registerPlugin({name:"invalid",aliases:{valid:validAlias,invalid:{tag:"BAD"}}}),e=>e.code==="LNX702");
assert.deepStrictEqual(validAlias,{tag:"div"});
assert(!LYNX.listPlugins().some(x=>x.name==="invalid"));
// Inherited and non-enumerable alias fields that pass validation must survive the copy, as they did before.
const inheritedAlias=Object.create({tag:"section",classes:["inherited"]});
const hiddenAlias=Object.defineProperty({},"tag",{value:"aside"});
Object.defineProperty(hiddenAlias,"classes",{value:["hidden"]});
const shapedPlugin={name:"demo",aliases:{panel:inheritedAlias,drawer:hiddenAlias}};
const shapedHtml=LYNX.compile('use "demo"\nview:\n  panel: "Hello"\n  drawer: "World"',{plugins:[shapedPlugin]});
assert(shapedHtml.includes('<section class="inherited">'),"inherited alias tag and classes are kept");
assert(shapedHtml.includes('<aside class="hidden">'),"non-enumerable alias tag and classes are kept");
assert(!shapedHtml.includes("<undefined"));
assert.deepStrictEqual(Object.keys(inheritedAlias),[]);
assert.deepStrictEqual(Object.keys(hiddenAlias),[]);
const registeredShaped=LYNX.registerPlugin(shapedPlugin);
try {
  assert.strictEqual(registeredShaped.aliases.panel.tag,"section");
  assert.deepStrictEqual(registeredShaped.aliases.drawer.classes,["hidden"]);
} finally {
  LYNX.unregisterPlugin("demo");
}
// An invalid alias name is reported before the alias's tag is read.
let tagGetterCalls=0;
const throwingAlias={get tag(){tagGetterCalls+=1;throw new Error("tag getter should not run");}};
assert.throws(()=>LYNX.registerPlugin({name:"demo",aliases:{"Bad Name":throwingAlias}}),e=>e.code==="LNX702");
assert.strictEqual(tagGetterCalls,0);
assert(!LYNX.listPlugins().some(x=>x.name==="demo"));
console.log("Plugin API and lynx-toolkit tests passed.");
