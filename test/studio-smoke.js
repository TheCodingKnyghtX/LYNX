"use strict";
const fs=require('fs'),vm=require('vm'),assert=require('assert');
class ClassList{constructor(el){this.el=el;this.s=new Set((el.className||'').split(/\s+/).filter(Boolean));} add(...x){x.forEach(v=>this.s.add(v));this.sync();} remove(...x){x.forEach(v=>this.s.delete(v));this.sync();} toggle(x,on){if(on===undefined? !this.s.has(x):on)this.s.add(x);else this.s.delete(x);this.sync();return this.s.has(x);} contains(x){return this.s.has(x);} sync(){this.el.className=[...this.s].join(' ');}}
class El{constructor(id='',cls=''){this.id=id;this.className=cls;this.classList=new ClassList(this);this.listeners={};this.value='';this.checked=false;this.textContent='';this.innerHTML='';this.hidden=false;this.children=[];this.dataset={};this.selectionStart=0;this.selectionEnd=0;this.scrollTop=0;this.scrollHeight=0;this.style={};this.contentWindow={frame:true,focus(){this.focused=true;}};this.files=[];}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f);} fire(n,e={}){for(const f of this.listeners[n]||[])f(Object.assign({target:this,preventDefault(){},stopPropagation(){}},e));}
 appendChild(x){this.children.push(x);this.scrollHeight=this.children.length*20;return x;} remove(){this.removed=true;} click(){this.clicked=true;this.fire('click');} focus(){} setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;} setRangeText(t,a,b){this.value=this.value.slice(0,a)+t+this.value.slice(b);this.selectionStart=this.selectionEnd=a+t.length;} removeAttribute(n){delete this[n];} setAttribute(n,v){this[n]=v;}}
const ids=['showCode','showOutput','source','lineNumbers','preview','htmlOutput','diagnosticsPanel','runtimePanel','toast','fileName','cursorStatus','sourceStats','diagCount','runtimeCount','previewOverlay','previewStatus','compileStatus','autoRun','exampleSelect','snippetSelect','run','reloadPreview','focusPreview','openPreview','clearRuntime','format','newFile','openFile','fileInput','saveSource','downloadHtml','versionStatus','docsSelect','docsSearch','docsClearSearch','docsOutline','docsContent','docsResults'];
const els=Object.fromEntries(ids.map(id=>[id,new El(id)]));els.autoRun.checked=true;els.previewStatus.textContent='Waiting';
const tabs=['preview','html','diagnostics','runtime','docs','help'].map((name,i)=>{const e=new El('',`tab${i?'':' active'}`);e.dataset.tab=name;return e;});
const panels=['preview','html','diagnostics','runtime','docs','help'].map((name,i)=>new El(name+'Panel',`panel${i?'':' active'}`));
for(const p of panels)els[p.id]=p;
const sizes=['desktop','tablet','mobile'].map((name,i)=>{const e=new El('',`size${i?'':' active'}`);e.dataset.size=name;return e;});
const appEl=new El('','app');let anchors=[];const document={baseURI:'file:///tmp/lynx/playground.html',body:new El('body'),activeElement:null,getElementById:id=>els[id]||null,createElement(tag){const e=new El();e.tagName=tag.toUpperCase();if(tag==='a')anchors.push(e);return e;},querySelector(sel){return sel==='.app'?appEl:null;},querySelectorAll(sel){if(sel==='.tab')return tabs;if(sel==='.panel')return panels;if(sel==='.size')return sizes;return [];},listeners:{},addEventListener(n,f){(this.listeners[n]??=[]).push(f);}};
const blobs=new Map();let blobId=0;class BlobMock{constructor(parts,opts){this.parts=parts;this.type=opts&&opts.type;this.text=parts.join('');}}
const URLMock={createObjectURL(blob){const u='blob:test-'+(++blobId);blobs.set(u,blob);return u;},revokeObjectURL(u){blobs.delete(u);}};
const winListeners={};const windowMock={addEventListener(n,f){(winListeners[n]??=[]).push(f);},open(){return {};}};
let timerId=0;const timers=new Map();function fakeSetTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id;}function fakeClearTimeout(id){timers.delete(id);}
const storage=new Map();const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
const context={document,window:windowMock,localStorage,URL:URLMock,Blob:BlobMock,console,confirm:()=>true,Date,JSON,setTimeout:fakeSetTimeout,clearTimeout:fakeClearTimeout,queueMicrotask:fn=>fn()};
context.globalThis=context;vm.createContext(context);
const studio=fs.readFileSync(require('path').join(__dirname,'../playground.html'),'utf8');
const opens=[...studio.matchAll(/^<script>\s*$/gm)], closes=[...studio.matchAll(/^<\/script>\s*$/gm)];
assert.strictEqual(opens.length,2); assert.strictEqual(closes.length,2);
const compilerScript=studio.slice(opens[0].index+opens[0][0].length,closes[0].index);
const appScript=studio.slice(opens[1].index+opens[1][0].length,closes[1].index);
new Function(compilerScript); new Function(appScript);
vm.runInContext(compilerScript,context);
vm.runInContext(appScript,context);
assert.strictEqual(context.LYNX.version,'0.3.1');
assert(els.docsContent.innerHTML.includes('LYNX 0.3.1'),'embedded README should render on startup');
assert(els.docsSelect.innerHTML.includes('Code Help Guide'),'documentation selector should include the code guide');
els.docsSelect.value='help'; els.docsSelect.fire('change');
assert(els.docsContent.innerHTML.includes('Code Help'),'document switching should render the selected guide');
els.docsSearch.value='component'; els.docsSearch.fire('input');
assert.strictEqual(els.docsResults.hidden,false,'documentation search should display results');
assert(els.docsResults.children.length>0,'documentation search should find component sections');
els.docsClearSearch.fire('click');
assert.strictEqual(els.docsResults.hidden,true,'clearing documentation search should hide results');
assert(els.preview.src.startsWith('blob:test-'));
assert(blobs.get(els.preview.src).text.includes('channel:"lynx-preview"'));
assert(blobs.get(els.preview.src).text.includes('LYNX Component Dashboard'));
assert.strictEqual(els.fileName.textContent,'component-dashboard.lynx','default example should show its own filename');
const previewDocument=blobs.get(els.preview.src).text;
const previewScripts=[...previewDocument.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match=>match[1]);
assert.strictEqual(previewScripts.length,2,'preview should contain app runtime and Studio bridge');
assert(previewScripts[0].includes('lynx-preview'),'preview bridge must load before application runtime');
assert(previewDocument.includes('<base href=\"file:///tmp/lynx/\">'),'preview should preserve a base for relative resources');
previewScripts.forEach(code=>new Function(code));
// Preview readiness handshake.
for(const fn of winListeners.message||[])fn({source:els.preview.contentWindow,data:{channel:'lynx-preview',token:1,type:'ready',payload:{title:'LYNX Component Dashboard'}}});
assert.strictEqual(els.previewOverlay.hidden,true);
assert(/Preview ready/.test(els.previewStatus.textContent));
els.focusPreview.fire('click');
assert.strictEqual(els.preview.contentWindow.focused,true);
// A compile error must replace the preview and must not allow stale HTML download.
els.source.value='page "Bad"\nview:\n  button ???';
els.run.fire('click');
assert(/LNX309: compile failed/.test(els.compileStatus.textContent));
assert(blobs.get(els.preview.src).text.includes('Preview unavailable'));
// Each diagnostic offers a "How to fix" button that opens its entry in the embedded error reference.
const fixButton=els.diagnosticsPanel.children.find(c=>c.className==='diag-help');
assert(fixButton&&fixButton.textContent==='How to fix LNX309','a compile error should offer a How to fix button');
fixButton.fire('click');
assert(panels.find(p=>p.id==='docsPanel').classList.contains('active'),'How to fix should open the Docs panel');
assert.strictEqual(els.docsSelect.value,'errors','How to fix should open the Error Codes document');
assert(els.docsContent.innerHTML.includes('id="lnx309"'),'the error reference should have an entry for LNX309');
// Typing a code into docs search lists its entry first.
const resultsBefore=els.docsResults.children.length; els.docsSearch.value='LNX525'; els.docsSearch.fire('input');
assert(els.docsResults.children[resultsBefore].innerHTML.includes('Error Codes · LNX525'),'searching a code should list its entry first');
els.docsClearSearch.fire('click');
const clicksBefore=anchors.filter(a=>a.clicked).length;
els.downloadHtml.fire('click');
assert.strictEqual(anchors.filter(a=>a.clicked).length,clicksBefore,'stale HTML must not download');
// Valid output can be downloaded.
els.source.value='page "Good"\nview:\n  title: "Works"';
els.run.fire('click');
assert(/Compiled/.test(els.compileStatus.textContent));
els.downloadHtml.fire('click');
assert.strictEqual(anchors.filter(a=>a.clicked).length,clicksBefore+1);
// Runtime errors are received from the iframe.
for(const fn of winListeners.message||[])fn({source:els.preview.contentWindow,data:{channel:'lynx-preview',token:4,type:'error',payload:{message:'boom',detail:'stack'}}});
assert.strictEqual(els.runtimeCount.textContent,'1');
assert.strictEqual(els.previewStatus.textContent,'Preview runtime error');
for(const fn of winListeners.message||[])fn({source:els.preview.contentWindow,data:{channel:'lynx-preview',token:4,type:'ready',payload:{title:'Good',failed:true}}});
assert.strictEqual(els.previewStatus.textContent,'Preview loaded with runtime errors','ready must not hide a startup/runtime failure');
// Re-enabling Auto-run recompiles stale source immediately.
els.autoRun.checked=false; els.source.value='page \"Auto\"\nview:\n  title: \"Updated\"'; els.source.fire('input');
assert(/out of date|changed/.test(els.compileStatus.textContent)); els.autoRun.checked=true; els.autoRun.fire('change'); assert(els.htmlOutput.textContent.includes('Updated'));
assert(storage.has('lynx-studio-source-v1'),'Studio should use the stable recovery key');
// Phone layout: the Code/Output switch shows one pane at a time, tabs open Output, and jumping to a line returns to Code.
els.showOutput.fire('click'); assert(appEl.classList.contains('show-output')); assert.strictEqual(els.showOutput['aria-pressed'],'true');
els.showCode.fire('click'); assert(!appEl.classList.contains('show-output')); assert.strictEqual(els.showCode['aria-pressed'],'true');
tabs[4].fire('click'); assert(appEl.classList.contains('show-output'),'opening an output tab should show the Output view');
els.source.value='page "Jump"\nview:\n  title: "{'; els.run.fire('click'); const diagButton=els.diagnosticsPanel.children[0]; assert(diagButton,'a broken source should list a diagnostic'); els.showOutput.fire('click'); diagButton.fire('click'); assert(!appEl.classList.contains('show-output'),'jumping to a diagnostic should show the Code view');
console.log('LYNX Studio app smoke tests passed: compile, docs, blob preview, handshake, preview focus, stale-output guard, download, runtime reporting, startup error retention, and Auto-run recovery.');
