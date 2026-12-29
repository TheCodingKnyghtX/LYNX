"use strict";
const assert=require('assert');
const {bootStudio}=require('./studio-harness');
const {els,tabs,panels,appEl,anchors,blobs,winListeners,storage,context}=bootStudio();
assert.strictEqual(context.LYNX.version,'0.3.2');
assert(els.docsContent.innerHTML.includes('LYNX 0.3.2'),'embedded README should render on startup');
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
assert(storage.has('lynx-studio-workspace-v1'),'Studio should keep the open files in its workspace key');
// Phone layout: the Code/Output switch shows one pane at a time, tabs open Output, and jumping to a line returns to Code.
els.showOutput.fire('click'); assert(appEl.classList.contains('show-output')); assert.strictEqual(els.showOutput['aria-pressed'],'true');
// Start here opens the first-15-minutes guide in Docs (and the Output view on a phone), then stops being highlighted, also after a reload.
assert(els.startHere.className.includes('new'),'Start here is highlighted before first use');
els.startHere.fire('click'); assert(appEl.classList.contains('show-output')); assert(tabs[4].classList.contains('active')); assert.strictEqual(els.docsSelect.value,'start'); assert(els.docsContent.innerHTML.includes('Your first 15 minutes'));
assert(!els.startHere.className.includes('new')); assert.strictEqual(storage.get('lynx-studio-start-seen-v1'),'1');
assert(!bootStudio({storage:new Map([['lynx-studio-start-seen-v1','1']])}).els.startHere.className.includes('new'),'Start here stays plain after it was opened once');
els.showCode.fire('click'); assert(!appEl.classList.contains('show-output')); assert.strictEqual(els.showCode['aria-pressed'],'true');
tabs[4].fire('click'); assert(appEl.classList.contains('show-output'),'opening an output tab should show the Output view');
els.source.value='page "Jump"\nview:\n  title: "{'; els.run.fire('click'); const diagButton=els.diagnosticsPanel.children[0]; assert(diagButton,'a broken source should list a diagnostic'); els.showOutput.fire('click'); diagButton.fire('click'); assert(!appEl.classList.contains('show-output'),'jumping to a diagnostic should show the Code view');
console.log('LYNX Studio app smoke tests passed: compile, docs, blob preview, handshake, preview focus, stale-output guard, download, runtime reporting, startup error retention, and Auto-run recovery.');
