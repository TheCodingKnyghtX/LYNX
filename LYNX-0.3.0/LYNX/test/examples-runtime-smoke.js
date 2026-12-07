"use strict";
const assert=require("assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const LYNX=require("../compiler/lynx.js");
LYNX.registerPlugin(require("../plugins/lynx-toolkit.js"));
function scriptOf(html){const m=html.match(/<script>([\s\S]*?)<\/script>/i);assert(m);return m[1];}
function el(attrs={}){return{attrs,listeners:{},type:attrs.type||"button",tagName:(attrs.tagName||"BUTTON").toUpperCase(),value:"",checked:false,getAttribute(n){return this.attrs[n]??null;},addEventListener(n,f){this.listeners[n]=f;},focus(){},setSelectionRange(){},dispatchEvent(){return true;}};}
function rootMock(){return{_html:"",elements:[],set innerHTML(v){this._html=v;this.elements=[];for(const m of v.matchAll(/data-lynx-event-(\d+)/g))this.elements.push(el({[`data-lynx-event-${m[1]}`]:""}));for(const m of v.matchAll(/data-lynx-bind=\"(\d+)\"/g))this.elements.push(el({"data-lynx-bind":m[1],tagName:"INPUT",type:"text"}));},get innerHTML(){return this._html;},querySelector(s){let m=s.match(/^\[data-lynx-event-(\d+)\]$/);if(m)return this.elements.find(x=>Object.hasOwn(x.attrs,`data-lynx-event-${m[1]}`))||null;m=s.match(/^\[data-lynx-bind=\"(\d+)\"\]$/);if(m)return this.elements.find(x=>x.getAttribute("data-lynx-bind")===m[1])||null;return null;},querySelectorAll(s){return s==="[data-lynx-bind]"?this.elements.filter(x=>x.getAttribute("data-lynx-bind")!==null):[];},addEventListener(){},dispatchEvent(){return true;}};}
function listenerTarget(){const map=new Map();return{map,addEventListener(name,fn){if(!map.has(name))map.set(name,new Set());map.get(name).add(fn);},removeEventListener(name,fn){if(map.has(name))map.get(name).delete(fn);},fire(name,event){for(const fn of [...(map.get(name)||[])])fn(event);}};}
function launch(source){const html=LYNX.compile(source),script=scriptOf(html);new Function(script);const root=rootMock(),body={appendChild(){}},docEvents=listenerTarget(),winEvents=listenerTarget();const doc={getElementById:id=>id==="lynx-root"?root:null,activeElement:null,createElement:()=>el(),body,addEventListener:docEvents.addEventListener.bind(docEvents),removeEventListener:docEvents.removeEventListener.bind(docEvents)};const win={location:{href:""},addEventListener:winEvents.addEventListener.bind(winEvents),removeEventListener:winEvents.removeEventListener.bind(winEvents)};vm.runInNewContext(script,{document:doc,window:win,console,alert(){},queueMicrotask,CustomEvent:function(n,d){this.type=n;this.detail=d.detail;},setTimeout,clearTimeout});return{html,root,docEvents,winEvents};}
const keyEvent=(key,code,extra={})=>({key,code,repeat:false,cancelable:true,target:null,currentTarget:null,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...extra});
(async()=>{
 const dir=path.join(__dirname,"../examples"),files=fs.readdirSync(dir).filter(x=>x.endsWith(".lynx")).sort();
 for(const file of files){const source=fs.readFileSync(path.join(dir,file),"utf8"),app=launch(source);assert(app.root.innerHTML.length>0,`${file} did not render`);console.log(`rendered ${file}: ${app.root.innerHTML.length} chars`);}
 const counter=launch(fs.readFileSync(path.join(dir,"counter.lynx"),"utf8"));let button=counter.root.elements.find(x=>x.listeners.click);assert(button);button.listeners.click({target:button,currentTarget:button,cancelable:true,preventDefault(){},stopPropagation(){}});await new Promise(r=>setImmediate(r));assert(counter.root.innerHTML.includes("Clicked 1 times"));
 const dashboard=launch(fs.readFileSync(path.join(dir,"component-dashboard.lynx"),"utf8"));assert(dashboard.root.innerHTML.includes("Profile summary"));assert(!dashboard.root.innerHTML.includes("Keyboard event"));
 const tester=launch(fs.readFileSync(path.join(dir,"keyboard-tester.lynx"),"utf8"));assert(tester.root.innerHTML.includes("Keyboard Tester"));assert(tester.root.innerHTML.includes("No keys held"));assert(tester.root.innerHTML.includes("KeyK"),"keyboard map should include the K key title");
 tester.docEvents.fire("keydown",keyEvent("Control","ControlLeft"));await new Promise(r=>setImmediate(r));
 tester.docEvents.fire("keydown",keyEvent("k","KeyK",{ctrlKey:true}));await new Promise(r=>setImmediate(r));
 assert(tester.root.innerHTML.includes("ControlLeft + KeyK"),"held-key summary should show simultaneous keys");
 assert((tester.root.innerHTML.match(/class=\"key active/g)||[]).length>=2,"pressed physical keys should be visibly active");
 tester.docEvents.fire("keyup",keyEvent("k","KeyK",{ctrlKey:true}));await new Promise(r=>setImmediate(r));
 assert(tester.root.innerHTML.includes("Held: ControlLeft"));
 tester.docEvents.fire("keyup",keyEvent("Control","ControlLeft"));await new Promise(r=>setImmediate(r));
 assert(tester.root.innerHTML.includes("No keys held"));assert(!tester.root.innerHTML.includes('class="key active'));
 tester.docEvents.fire("keydown",keyEvent("a","KeyA"));await new Promise(r=>setImmediate(r));assert(tester.root.innerHTML.includes("Held: KeyA"));
 tester.winEvents.fire("blur",{});await new Promise(r=>setImmediate(r));assert(tester.root.innerHTML.includes("No keys held"));
 const legacyKey=launch('page "Legacy key"\nstate hits = 0\nview:\n  button: "Escape {hits}"\n    on keydown.escape.prevent:\n      increment hits');const escapeTarget=legacyKey.root.elements.find(x=>x.listeners.keydown);assert(escapeTarget);let escPrevented=false;escapeTarget.listeners.keydown({key:"Esc",target:escapeTarget,currentTarget:escapeTarget,cancelable:true,preventDefault(){escPrevented=true;},stopPropagation(){}});await new Promise(r=>setImmediate(r));assert(escPrevented);assert(legacyKey.root.innerHTML.includes("Escape 1"));
 console.log("All example runtime smoke tests passed, including live keyboard-map highlighting.");
})().catch(e=>{console.error(e);process.exit(1);});
