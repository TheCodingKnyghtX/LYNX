"use strict";
const assert = require("assert");
const vm = require("vm");
const LYNX = require("../compiler/lynx.js");
function scriptOf(html){ const m=html.match(/<script>([\s\S]*?)<\/script>/i); assert(m); return m[1]; }
function el(attrs={}) { return { attrs, listeners:{}, type:attrs.type||"button", tagName:(attrs.tagName||"BUTTON").toUpperCase(), value:"", checked:false, selectionStart:0, selectionEnd:0,
 getAttribute(n){return this.attrs[n]??null;}, addEventListener(n,f){this.listeners[n]=f;}, focus(){this.focused=true;}, setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}, dispatchEvent(){return true;} }; }
function rootMock(){ return { _html:"", elements:[],
 set innerHTML(v){ this._html=v; this.elements=[]; for(const m of v.matchAll(/data-lynx-event-(\d+)/g)) this.elements.push(el({[`data-lynx-event-${m[1]}`]:""})); for(const m of v.matchAll(/data-lynx-bind=\"([^\"]+)\"/g)) this.elements.push(el({"data-lynx-bind":m[1],tagName:"INPUT",type:"text"})); },
 get innerHTML(){return this._html;}, querySelector(s){ let m=s.match(/^\[data-lynx-event-(\d+)\]$/); if(m)return this.elements.find(x=>Object.hasOwn(x.attrs,`data-lynx-event-${m[1]}`))||null; m=s.match(/^\[data-lynx-bind=\"([^\"]+)\"\]$/); if(m)return this.elements.find(x=>x.getAttribute("data-lynx-bind")===m[1])||null; return null;}, querySelectorAll(s){return s==="[data-lynx-bind]"?this.elements.filter(x=>x.getAttribute("data-lynx-bind")!==null):[];}, dispatchEvent(){return true;} }; }
function launch(source){ const html=LYNX.compile(source), root=rootMock(), body={appendChild(){}}; const doc={getElementById:id=>id==="lynx-root"?root:null,activeElement:null,createElement:()=>el(),body,addEventListener(){},removeEventListener(){}}; const win={location:{href:""},addEventListener(){},removeEventListener(){}}; vm.runInNewContext(scriptOf(html),{document:doc,window:win,console,alert(){},queueMicrotask,CustomEvent:function(n,d){this.type=n;this.detail=d.detail;},setTimeout,clearTimeout}); return {root,doc,html}; }
(async()=>{
 // Arrow-key filters and mouse-button filters must not conflict.
 let app=launch('page "keys"\nstate hits=0\nview:\n  button: "{hits}"\n    on keydown.left:\n      increment hits');
 let target=app.root.elements.find(x=>x.listeners.keydown); assert(target); target.listeners.keydown({key:"ArrowLeft",target,currentTarget:target,cancelable:true,preventDefault(){},stopPropagation(){}}); await new Promise(r=>setImmediate(r)); assert(app.root.innerHTML.includes('>1</button>'), 'keydown.left should fire');
 app=launch('page "mouse"\nstate hits=0\nview:\n  button: "{hits}"\n    on click.left:\n      increment hits'); target=app.root.elements.find(x=>x.listeners.click); target.listeners.click({button:0,target,currentTarget:target,cancelable:true,preventDefault(){},stopPropagation(){}}); await new Promise(r=>setImmediate(r)); assert(app.root.innerHTML.includes('>1</button>'), 'click.left should fire');
 // .once identity must not move to another control after a conditional disappears.
 app=launch('page "once"\nstate show=true\nstate other=0\nview:\n  main:\n    if show:\n      button: "hide"\n        on click.once:\n          set show=false\n    button: "other {other}"\n      on click.once:\n        increment other');
 target=app.root.elements[0]; target.listeners.click({target,currentTarget:target,cancelable:true,preventDefault(){},stopPropagation(){}}); await new Promise(r=>setImmediate(r));
 target=app.root.elements[0]; target.listeners.click({target,currentTarget:target,cancelable:true,preventDefault(){},stopPropagation(){}}); await new Promise(r=>setImmediate(r)); assert(app.root.innerHTML.includes('other 1'), 'once state must belong to the source event, not current numeric index');

 // Bound-input focus identity survives when an earlier conditional binding disappears.
 app=launch('page "focus"\nstate show=true\nstate first=""\nstate second=""\nview:\n  main:\n    if show:\n      field:\n        bind: first\n    field:\n      bind: second\n    button: "hide"\n      on click:\n        set show=false'); const bound=app.root.elements.filter(x=>x.getAttribute("data-lynx-bind")!==null); app.doc.activeElement=bound[1]; target=app.root.elements.find(x=>x.listeners.click); target.listeners.click({target,currentTarget:target,cancelable:true,preventDefault(){},stopPropagation(){}}); await new Promise(r=>setImmediate(r)); const remaining=app.root.elements.find(x=>x.getAttribute("data-lynx-bind")!==null); assert(remaining.focused,'the surviving bound input should regain focus by source identity');
 // Top-level declaration at-rules must retain declarations.
 const font=LYNX.compile('page "font"\nstyles:\n  @font-face:\n    font-family: Demo\n    src: url(demo.woff2)\nview:\n  text: "x"'); assert(/@font-face \{\s+font-family: Demo;/.test(font), '@font-face declarations should not be dropped');
 // Duplicate timing modifiers should be rejected.
 assert.throws(()=>LYNX.compile('page "x"\nview:\n  button: "x"\n    on click.debounce(1).debounce(2):\n      log 1'), e=>e.code==='LNX304');

 // Malformed view lines and incompatible event filters have distinct diagnostic codes.
 const invalidView='page "a"\nview:\n  main:\n    = oops';
 assert.throws(()=>LYNX.compile(invalidView),e=>e.code==='LNX309' && /Could not understand view line/.test(e.message) && e.line===4 && e.column===5 && !!e.hint);
 const viewDiagnostic=LYNX.validate(invalidView);
 assert.strictEqual(viewDiagnostic.ok,false);
 assert.strictEqual(viewDiagnostic.diagnostics[0].code,'LNX309');
 assert.strictEqual(viewDiagnostic.diagnostics[0].line,4);
 assert.strictEqual(viewDiagnostic.diagnostics[0].column,5);
 for(const [descriptor,message] of [
   ['input.enter',/Keyboard key filters require/],
   ['keydown.middle',/\.middle is a mouse-button filter/],
   ['input.left',/Mouse-button filters require/]
 ]) {
   const invalidEvent='page "a"\nview:\n  field:\n    on '+descriptor+':\n      log 1';
   assert.throws(()=>LYNX.compile(invalidEvent),e=>e.code==='LNX307' && message.test(e.message) && e.line===4 && e.column===5);
   const eventDiagnostic=LYNX.validate(invalidEvent);
   assert.strictEqual(eventDiagnostic.ok,false);
   assert.strictEqual(eventDiagnostic.diagnostics[0].code,'LNX307');
 }


 // Named actions can use prevent/stop through the active event context.
 app=launch('page "action event"\nstate hits=0\naction submit():\n  prevent\n  increment hits\nview:\n  form:\n    on submit:\n      submit()\n    button: "{hits}"'); target=app.root.elements.find(x=>x.listeners.submit); let prevented=false; target.listeners.submit({target,currentTarget:target,cancelable:true,preventDefault(){prevented=true;},stopPropagation(){}}); await new Promise(r=>setImmediate(r)); assert(prevented); assert(app.root.innerHTML.includes('>1</button>'));
 // Component defaults can reference earlier component props.
 app=launch('page "defaults"\ncomponent Label(name, label = name + "!"):\n  text: "{label}"\nview:\n  Label:\n    prop name: "Lynx"'); assert(app.root.innerHTML.includes("Lynx!"));
 // Duplicate attributes, binding modifiers, IDs, and metadata should be diagnosed.
 assert.throws(()=>LYNX.compile('page "x"\nview:\n  div#a#b:'),e=>e.code==='LNX308');
 assert.throws(()=>LYNX.compile('page "x"\nview:\n  div:\n    @title: "a"\n    @title: "b"'),e=>e.code==='LNX523');
 assert.throws(()=>LYNX.compile('page "x"\nstate name=""\nview:\n  field:\n    bind value.trim.trim: name'),e=>e.code==='LNX522');
 assert.throws(()=>LYNX.compile('page "a"\npage "b"\nview:\n  text: "x"'),e=>e.code==='LNX108');

 // Static shorthand classes merge with dynamic class values into one attribute.
 app=launch('page "classes"\nstate active=true\nview:\n  div.card:\n    @class: {active ? ["active", "card"] : []}\n    text: "x"'); assert(app.root.innerHTML.includes('class="card active"')); assert.strictEqual((app.root.innerHTML.match(/ class=/g)||[]).length,1);
 assert.throws(()=>LYNX.compile('page "id"\nview:\n  div#one:\n    @id: "two"'),e=>e.code==='LNX524');
 // CSS raw-text terminators cannot escape the generated style element.
 const cssClose=LYNX.compile('page "css"\nstyles:\n  body:\n    content: "</style><script>bad()</script>"\nview:\n  text: "x"'); assert.strictEqual((cssClose.match(/<\/style>/gi)||[]).length,1);
 // Warnings collected before a fatal error remain available through validate().
 const warned=LYNX.validate('page "x"   \nview:\n  button ???'); assert.strictEqual(warned.ok,false); assert(warned.diagnostics.some(x=>x.code==='LNXW01'));
 // Element names that match Object.prototype members are ordinary tags, not aliases (found by test/fuzz.js).
 for(const name of ['constructor','toString','hasOwnProperty','valueOf']) assert(LYNX.compile(`page "x"\nview:\n  ${name}: "hi"`).includes(`<${name.toLowerCase()}>hi</${name.toLowerCase()}>`), `${name} should compile as a plain element`);
 assert(LYNX.compile('page "x"\nuse "p"\nview:\n  constructor: "a"',{plugins:[{name:"p",aliases:{constructor:{tag:"section"}}}]}).includes('<section>a</section>'), 'a plugin may define an alias named constructor');
 console.log('Adversarial regression tests passed.');
})().catch(e=>{console.error(e);process.exit(1);});
