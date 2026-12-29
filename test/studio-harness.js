"use strict";
// A small stand-in for the browser DOM that runs LYNX Studio's app script in Node.
// bootStudio() starts a fresh Studio. Pass the same `storage` Map to simulate a reload.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
class ClassList{constructor(el){this.el=el;this.s=new Set((el.className||'').split(/\s+/).filter(Boolean));} add(...x){x.forEach(v=>this.s.add(v));this.sync();} remove(...x){x.forEach(v=>this.s.delete(v));this.sync();} toggle(x,on){if(on===undefined? !this.s.has(x):on)this.s.add(x);else this.s.delete(x);this.sync();return this.s.has(x);} contains(x){return this.s.has(x);} sync(){this.el.className=[...this.s].join(' ');}}
class El{constructor(id='',cls=''){this.id=id;this.className=cls;this.classList=new ClassList(this);this.listeners={};this.value='';this.checked=false;this.textContent='';this.innerHTML='';this.hidden=false;this.children=[];this.dataset={};this.selectionStart=0;this.selectionEnd=0;this.scrollTop=0;this.scrollHeight=0;this.style={};this.contentWindow={frame:true,focus(){this.focused=true;}};this.files=[];}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f);} fire(n,e={}){for(const f of this.listeners[n]||[])f(Object.assign({target:this,preventDefault(){},stopPropagation(){}},e));}
 appendChild(x){this.children.push(x);this.scrollHeight=this.children.length*20;return x;} remove(){this.removed=true;} click(){this.clicked=true;this.fire('click');} focus(){} setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;} setRangeText(t,a,b){this.value=this.value.slice(0,a)+t+this.value.slice(b);this.selectionStart=this.selectionEnd=a+t.length;} removeAttribute(n){delete this[n];} setAttribute(n,v){this[n]=v;}}
// Unlike El, a Container forgets its children when innerHTML is reset, like a real element.
class Container extends El{ set innerHTML(v){this.children=[];this._html=v;} get innerHTML(){return this._html||'';} }
function bootStudio({storage=new Map(),confirmAnswer=()=>true,promptAnswer=()=>null,indexedDB=null}={}){
const confirms=[],prompts=[];
const ids=['showCode','showOutput','source','lineNumbers','preview','htmlOutput','diagnosticsPanel','runtimePanel','toast','fileName','cursorStatus','sourceStats','diagCount','runtimeCount','previewOverlay','previewStatus','compileStatus','autoRun','exampleSelect','snippetSelect','run','reloadPreview','focusPreview','openPreview','clearRuntime','format','newFile','openFile','fileInput','saveSource','saveAll','downloadZip','newTab','fileTabs','storageStatus','downloadHtml','versionStatus','docsSelect','docsSearch','docsClearSearch','docsOutline','docsContent','docsResults','startHere'];
const els=Object.fromEntries(ids.map(id=>[id,new El(id)]));els.fileTabs=new Container('fileTabs');els.autoRun.checked=true;els.previewStatus.textContent='Waiting';els.storageStatus.hidden=true;els.startHere=new El('startHere','start-here new');
const tabs=['preview','html','diagnostics','runtime','docs','help'].map((name,i)=>{const e=new El('',`tab${i?'':' active'}`);e.dataset.tab=name;return e;});
const panels=['preview','html','diagnostics','runtime','docs','help'].map((name,i)=>new El(name+'Panel',`panel${i?'':' active'}`));
for(const p of panels)els[p.id]=p;
const sizes=['desktop','tablet','mobile'].map((name,i)=>{const e=new El('',`size${i?'':' active'}`);e.dataset.size=name;return e;});
const appEl=new El('','app');let anchors=[];const document={baseURI:'file:///tmp/lynx/playground.html',documentElement:{dataset:{}},body:new El('body'),activeElement:null,getElementById:id=>els[id]||null,createElement(tag){const e=new El();e.tagName=tag.toUpperCase();if(tag==='a')anchors.push(e);return e;},querySelector(sel){return sel==='.app'?appEl:null;},querySelectorAll(sel){if(sel==='.tab')return tabs;if(sel==='.panel')return panels;if(sel==='.size')return sizes;return [];},listeners:{},addEventListener(n,f){(this.listeners[n]??=[]).push(f);}};
const blobs=new Map();let blobId=0;class BlobMock{constructor(parts,opts){this.parts=parts;this.type=opts&&opts.type;this.text=parts.join('');}}
const URLMock={createObjectURL(blob){const u='blob:test-'+(++blobId);blobs.set(u,blob);return u;},revokeObjectURL(u){blobs.delete(u);}};
const winListeners={};const windowMock={addEventListener(n,f){(winListeners[n]??=[]).push(f);},open(){return {};}};
let timerId=0;const timers=new Map();function fakeSetTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id;}function fakeClearTimeout(id){timers.delete(id);}
const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const context={document,window:windowMock,localStorage,URL:URLMock,Blob:BlobMock,console,confirm:message=>{confirms.push(message);return confirmAnswer(message);},prompt:(message,value)=>{prompts.push(message);return promptAnswer(message,value);},TextEncoder,Date,JSON,setTimeout:fakeSetTimeout,clearTimeout:fakeClearTimeout,queueMicrotask:fn=>fn()};
if(indexedDB)context.indexedDB=indexedDB;context.globalThis=context;vm.createContext(context);
const studio=fs.readFileSync(require('path').join(__dirname,'../playground.html'),'utf8');
const opens=[...studio.matchAll(/^<script>\s*$/gm)], closes=[...studio.matchAll(/^<\/script>\s*$/gm)];
assert.strictEqual(opens.length,2); assert.strictEqual(closes.length,2);
const compilerScript=studio.slice(opens[0].index+opens[0][0].length,closes[0].index);
const appScript=studio.slice(opens[1].index+opens[1][0].length,closes[1].index);
new Function(compilerScript); new Function(appScript);
vm.runInContext(compilerScript,context);
vm.runInContext(appScript,context);
return {els,tabs,panels,sizes,appEl,anchors,blobs,winListeners,timers,storage,context,document,confirms,prompts,
  runTimers(){for(const [id,t] of [...timers]){timers.delete(id);t.fn();}}};
}
module.exports={bootStudio,El};
