"use strict";
// LYNX Studio tabs and workspace (TheCodingKnyghtX/LYNX#18 step 2), run against the built playground.html
// with the DOM stand-in from studio-harness.js. Real-browser checks are in test/browser/studio-tabs.js.
const assert = require("assert");
const zlib = require("zlib");
const { bootStudio } = require("./studio-harness");

const tabsOf = s => s.els.fileTabs.children.map(tab => ({ name: tab.children[0].textContent, active: tab.className.includes("active"), el: tab }));
const names = s => tabsOf(s).map(t => t.name);
const activeName = s => tabsOf(s).find(t => t.active).name;
const clickTab = (s, label) => { const tab = tabsOf(s).find(t => t.name.replace(/ •$/, "") === label); assert(tab, `tab ${label} should exist (have ${names(s)})`); tab.el.children[0].fire("click"); };
const closeTab = (s, label) => { const tab = tabsOf(s).find(t => t.name.replace(/ •$/, "") === label); assert(tab, `tab ${label} should exist`); tab.el.children[1].fire("click"); };
const type = (s, text) => { s.els.source.value = text; s.els.source.selectionStart = s.els.source.selectionEnd = text.length; s.els.source.fire("input", { inputType: "insertText" }); };
const tick = () => new Promise(resolve => setImmediate(resolve));
const savedWorkspace = s => JSON.parse(s.storage.get("lynx-studio-workspace-v1"));
const downloads = s => s.anchors.filter(a => a.clicked && a.download);
const blobOf = (s, anchor) => s.blobs.get(anchor.href);

// Read back a stored ZIP and check each entry's CRC.
function unzip(bytes) {
  const view = Buffer.from(bytes), entries = [];
  const end = view.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert(end >= 0, "ZIP needs an end record");
  const count = view.readUInt16LE(end + 10), cdOffset = view.readUInt32LE(end + 16);
  let at = cdOffset;
  for (let i = 0; i < count; i++) {
    assert.strictEqual(view.readUInt32LE(at), 0x02014b50, "central directory entry");
    const crc = view.readUInt32LE(at + 16), size = view.readUInt32LE(at + 24), nameLength = view.readUInt16LE(at + 28), local = view.readUInt32LE(at + 42);
    assert.strictEqual(view.readUInt16LE(at + 8) & 0x0800, 0x0800, "names are flagged as UTF-8");
    const name = view.slice(at + 46, at + 46 + nameLength).toString("utf8");
    assert.strictEqual(view.readUInt32LE(local), 0x04034b50, "local header");
    const localName = view.readUInt16LE(local + 26), localExtra = view.readUInt16LE(local + 28);
    const data = view.slice(local + 30 + localName + localExtra, local + 30 + localName + localExtra + size);
    assert.strictEqual(zlib.crc32(data), crc, `CRC of ${name}`);
    entries.push({ name, text: data.toString("utf8") });
    at += 46 + nameLength;
  }
  return entries;
}


// A tiny IndexedDB stand-in whose open() answers only when the test says so.
function slowIndexedDB(saved) {
  const db = { value: saved, objectStoreNames: { contains: () => true }, createObjectStore() {},
    transaction() { const tx = { objectStore: () => ({
      get() { const r = {}; setImmediate(() => { r.result = db.value; r.onsuccess && r.onsuccess(); }); return r; },
      put(value) { db.value = JSON.parse(JSON.stringify(value)); setImmediate(() => tx.oncomplete && tx.oncomplete()); } }) }; return tx; } };
  let request; return { db, open() { request = {}; return request; }, answer() { request.result = db; request.onsuccess(); }, fail() { request.error = new Error("simulated read failure"); request.onerror(); } };
}

(async () => {
  // A fresh start shows the default example in one saved tab.
  let s = bootStudio();
  assert.deepStrictEqual(names(s), ["component-dashboard.lynx"]);
  assert.strictEqual(s.document.documentElement.dataset.workspace, "localStorage", "without IndexedDB, tabs fall back to localStorage");

  // New opens a fresh tab each time, with a unique name.
  s.els.newFile.fire("click"); s.els.newTab.fire("click");
  assert.deepStrictEqual(names(s), ["component-dashboard.lynx", "untitled.lynx", "untitled-2.lynx"]);
  assert.strictEqual(activeName(s), "untitled-2.lynx");
  assert(s.els.htmlOutput.textContent.includes("New LYNX App"), "the preview compiles the active tab");

  // Typing marks only the active tab as unsaved; switching tabs keeps each file's text and compiles it.
  type(s, 'page "Second"\nview:\n  title: "Two"\n');
  assert.strictEqual(activeName(s), "untitled-2.lynx •");
  assert.strictEqual(s.els.fileName.textContent, "untitled-2.lynx •");
  clickTab(s, "component-dashboard.lynx");
  assert(s.els.htmlOutput.textContent.includes("LYNX Component Dashboard"), "switching tabs compiles the new active file");
  assert.strictEqual(s.els.fileName.textContent, "component-dashboard.lynx");
  clickTab(s, "untitled-2.lynx");
  assert.strictEqual(s.els.source.value, 'page "Second"\nview:\n  title: "Two"\n', "each tab keeps its own text");
  assert(s.els.htmlOutput.textContent.includes("Two"));

  // Rename: from the file name button or by double-clicking a tab. A taken name gets a number.
  s.context.prompt = () => "second";
  s.els.fileName.fire("click");
  assert.strictEqual(activeName(s), "second.lynx •");
  s.context.prompt = () => "Untitled.lynx";
  tabsOf(s).find(t => t.active).el.children[0].fire("dblclick");
  assert.strictEqual(activeName(s), "Untitled-2.lynx •", "a name already open (any case) gets a number");
  assert(/already open/.test(s.els.toast.textContent));
  s.context.prompt = () => "../notes/a:b.txt";
  s.els.fileName.fire("click");
  assert.strictEqual(activeName(s), "-notes-a-b.txt.lynx •", "names can't hold folders or reserved characters");
  s.context.prompt = () => null;
  s.els.fileName.fire("click");
  assert.strictEqual(activeName(s), "-notes-a-b.txt.lynx •", "cancelling the prompt keeps the name");

  // Closing a tab with unsaved changes asks first.
  let asked = 0; s.context.confirm = () => { asked++; return false; };
  closeTab(s, "-notes-a-b.txt.lynx");
  assert.strictEqual(asked, 1); assert(names(s).includes("-notes-a-b.txt.lynx •"), "declining keeps the tab");
  s.context.confirm = () => { asked++; return true; };
  closeTab(s, "-notes-a-b.txt.lynx");
  assert.strictEqual(asked, 2); assert.deepStrictEqual(names(s), ["component-dashboard.lynx", "untitled.lynx"]);
  assert.strictEqual(activeName(s), "untitled.lynx", "closing the active tab shows its neighbour");
  closeTab(s, "untitled.lynx");
  assert.strictEqual(asked, 2, "a tab with no unsaved changes closes without asking");
  closeTab(s, "component-dashboard.lynx");
  assert.deepStrictEqual(names(s), ["untitled.lynx"], "closing the last tab leaves a fresh file");

  // Examples open in their own tab, and again in that tab.
  s.els.exampleSelect.value = "counter"; s.els.exampleSelect.fire("change");
  assert.deepStrictEqual(names(s), ["untitled.lynx", "counter.lynx"]);
  type(s, s.els.source.value + "\n");
  clickTab(s, "untitled.lynx");
  s.context.confirm = () => false;
  s.els.exampleSelect.value = "counter"; s.els.exampleSelect.fire("change");
  assert.deepStrictEqual(names(s), ["untitled.lynx", "counter.lynx •"], "loading an open example again reuses its tab");
  assert.strictEqual(activeName(s), "counter.lynx •", "declining the reload still shows the example's tab with its changes");

  // Open several files at once. A file with the same name as an open tab replaces it.
  s.context.confirm = () => true;
  s.els.fileInput.files = [
    { name: "home.lynx", text: async () => 'page "Home"\nview:\n  title: "Home"\n' },
    { name: "counter.lynx", text: async () => 'page "Disk counter"\nview:\n  title: "Disk"\n' },
    { name: "broken.lynx", text: async () => { throw new Error("unreadable"); } },
    { name: "about.lynx", text: async () => 'page "About"\nview:\n  title: "About"\n' }
  ];
  s.els.fileInput.fire("change"); for (let i = 0; i < 10; i++) await tick();
  assert.deepStrictEqual(names(s), ["untitled.lynx", "counter.lynx", "home.lynx", "about.lynx"]);
  assert.strictEqual(activeName(s), "about.lynx", "the last opened file is shown");
  assert(/Couldn't open broken\.lynx/.test(s.els.toast.textContent), "a file that can't be read is named");
  clickTab(s, "counter.lynx");
  assert(s.els.source.value.includes("Disk counter"), "the opened file replaced the tab with the same name: "+s.els.source.value.slice(0,80));

  // Files are applied only once all of them are read: pressing New while one is still loading can't undo a replacement.
  let release; const slow = new Promise(resolve => { release = resolve; });
  s.els.fileInput.files = [
    { name: "counter.lynx", text: async () => 'page "Counter v2"\nview:\n  title: "v2"\n' },
    { name: "slow.lynx", text: () => slow }
  ];
  s.els.fileInput.fire("change"); await tick();
  s.els.newTab.fire("click"); s.els.source.value += "# typed while loading\n";
  release('page "Slow"\nview:\n  title: "Slow"\n'); for (let i = 0; i < 10; i++) await tick();
  clickTab(s, "counter.lynx");
  assert(s.els.source.value.includes("Counter v2"), "a replacement survives a tab change made while files load");
  closeTab(s, "slow.lynx"); s.context.confirm = () => true; closeTab(s, "untitled-2.lynx");
  assert.deepStrictEqual(names(s), ["untitled.lynx", "counter.lynx", "home.lynx", "about.lynx"]);

  // Save .lynx downloads the active file. Save all downloads only files with changes.
  type(s, s.els.source.value + "\n");
  clickTab(s, "home.lynx"); type(s, s.els.source.value + "\n");
  let before = downloads(s).length;
  s.els.saveSource.fire("click");
  assert.strictEqual(downloads(s).length, before + 1); assert.strictEqual(downloads(s).at(-1).download, "home.lynx");
  assert.strictEqual(activeName(s), "home.lynx", "saving clears the dot");
  // One of two saves fails: only that file keeps its dot, and the message names it.
  clickTab(s, "about.lynx"); type(s, s.els.source.value + "\n");
  const realCreate = s.context.URL.createObjectURL; let calls = 0;
  s.context.URL.createObjectURL = blob => { if (++calls === 2) throw new Error("disk full"); return realCreate(blob); };
  before = downloads(s).length;
  s.els.saveAll.fire("click");
  s.context.URL.createObjectURL = realCreate;
  assert.strictEqual(downloads(s).length, before + 1, "only the save that worked downloads");
  assert.deepStrictEqual(names(s), ["untitled.lynx", "counter.lynx", "home.lynx", "about.lynx •"]);
  assert(/Couldn't save about\.lynx/.test(s.els.toast.textContent));
  s.els.saveAll.fire("click");
  assert.deepStrictEqual(names(s), ["untitled.lynx", "counter.lynx", "home.lynx", "about.lynx"]);
  s.els.saveAll.fire("click");
  assert(/already saved/.test(s.els.toast.textContent));

  // Download ZIP holds every open file, byte for byte, and marks them saved.
  type(s, 'page "About"\nview:\n  title: "About é ünïcode"\n');
  s.els.downloadZip.fire("click");
  const zip = downloads(s).at(-1); assert.strictEqual(zip.download, "lynx-files.zip");
  const blob = blobOf(s, zip); assert.strictEqual(blob.type, "application/zip");
  const entries = unzip(Buffer.concat(blob.parts.map(part => Buffer.from(part))));
  assert.deepStrictEqual(entries.map(e => e.name), ["untitled.lynx", "counter.lynx", "home.lynx", "about.lynx"]);
  assert.strictEqual(entries[3].text, 'page "About"\nview:\n  title: "About é ünïcode"\n', "UTF-8 text survives the ZIP");
  assert(!names(s).some(n => n.endsWith("•")));

  // HTML download uses the active tab's name.
  s.els.downloadHtml.fire("click"); assert.strictEqual(downloads(s).at(-1).download, "about.html");

  // Reload: tabs, their text, the active tab and unsaved dots all come back.
  clickTab(s, "home.lynx"); type(s, 'page "Home 2"\nview:\n  title: "Changed"\n');
  for (const fn of s.winListeners.pagehide || []) fn({});
  const kept = savedWorkspace(s);
  assert.strictEqual(kept.version, 1); assert.strictEqual(kept.files.length, 4); assert.strictEqual(kept.active, 2);
  const reloaded = bootStudio({ storage: s.storage });
  assert.deepStrictEqual(names(reloaded), ["untitled.lynx", "counter.lynx", "home.lynx •", "about.lynx"]);
  assert.strictEqual(activeName(reloaded), "home.lynx •");
  assert.strictEqual(reloaded.els.source.value, 'page "Home 2"\nview:\n  title: "Changed"\n');
  assert(reloaded.els.htmlOutput.textContent.includes("Changed"));
  assert(/Restored 4 open files/.test(reloaded.els.toast.textContent));

  // Moving from 0.3.x: the old single-file recovery copy becomes the first tab, and the old keys stay.
  const old = new Map([["lynx-studio-source-v1", 'page "Old"\nview:\n  title: "From 0.3"\n'], ["lynx-studio-filename-v1", "club.lynx"]]);
  const migrated = bootStudio({ storage: old });
  assert.deepStrictEqual(names(migrated), ["club.lynx •"]);
  assert(migrated.els.source.value.includes("From 0.3"));
  assert(/Recovered your last source/.test(migrated.els.toast.textContent));
  assert.strictEqual(savedWorkspace(migrated).files[0].name, "club.lynx", "the migrated file is saved as a workspace");
  assert(old.has("lynx-studio-source-v1"), "the old recovery copy is left in place");
  const legacy = bootStudio({ storage: new Map([["lynx-studio-v021-source", 'page "Older"\nview:\n  title: "0.2"\n']]) });
  assert.deepStrictEqual(names(legacy), ["untitled.lynx •"]);

  // A damaged workspace entry falls back instead of breaking Studio.
  for (const bad of ["{not json", JSON.stringify({ files: "x" }), JSON.stringify({ files: [null, { name: 5 }] })]) {
    const damaged = bootStudio({ storage: new Map([["lynx-studio-workspace-v1", bad]]) });
    assert.deepStrictEqual(names(damaged), ["component-dashboard.lynx"], `damaged workspace ${bad}`);
  }
  const odd = bootStudio({ storage: new Map([["lynx-studio-workspace-v1", JSON.stringify({ active: 99, files: [{ name: "a/b", source: "page \"A\"\nview:\n  title: \"A\"\n", selectionStart: -5 }, { name: "a-b.lynx", source: "x" }] })]]) });
  assert.deepStrictEqual(names(odd), ["a-b.lynx", "a-b-2.lynx"], "restored names are cleaned and kept unique");
  assert.strictEqual(activeName(odd), "a-b-2.lynx", "an out-of-range active tab picks the last one");

  // Storage that refuses writes shows one warning and Studio keeps working.
  const full = new Map(); const refusing = bootStudio({ storage: full });
  refusing.context.localStorage.setItem = () => { throw new Error("QuotaExceededError"); };
  type(refusing, 'page "Full"\nview:\n  title: "Full"\n'); type(refusing, 'page "Full"\nview:\n  title: "Full 2"\n');
  assert.strictEqual(refusing.els.storageStatus.hidden, false, "the status bar says the tabs aren't being kept");
  assert.strictEqual(s.els.storageStatus.hidden, true, "working storage shows no warning");
  refusing.els.run.fire("click"); assert(refusing.els.htmlOutput.textContent.includes("Full 2"), "Studio keeps compiling");

  // Studio keeps at most 200 tabs (the most it restores), and says so instead of opening another.
  const many = bootStudio();
  for (let i = 0; i < 205; i++) many.els.newTab.fire("click");
  assert.strictEqual(many.els.fileTabs.children.length, 200, "New stops at 200 tabs");
  assert(/at most 200 tabs/.test(many.els.toast.textContent));
  many.els.exampleSelect.value = "counter"; many.els.exampleSelect.fire("change");
  assert.strictEqual(many.els.fileTabs.children.length, 200, "examples respect the limit too");
  assert.strictEqual(bootStudio({ storage: many.storage }).els.fileTabs.children.length, 200, "every tab Studio allowed comes back");

  // IndexedDB that answers after Studio gave up waiting: nothing is saved meanwhile, and the stored tabs aren't lost.
  const storedTabs = { version: 1, savedAt: 1, active: 0, files: [{ name: "kept.lynx", source: 'page "Kept"\nview:\n  title: "Kept"\n', dirty: true }] };
  let slowDb = slowIndexedDB(storedTabs);
  let late = bootStudio({ indexedDB: slowDb });
  assert.strictEqual(late.els.source.readOnly, true, "the editor waits for the saved tabs");
  late.runTimers();
  assert.strictEqual(late.document.documentElement.dataset.workspace, "waiting");
  assert.strictEqual(late.els.storageStatus.hidden, false, "the status bar says the saved tabs are still loading");
  assert.strictEqual(late.storage.get("lynx-studio-workspace-v1"), undefined, "nothing is written while the saved tabs are pending");
  slowDb.answer(); for (let i = 0; i < 10; i++) await tick();
  assert.deepStrictEqual(names(late), ["kept.lynx •"], "untouched, the late saved tabs replace the stand-in");
  assert.strictEqual(late.els.storageStatus.hidden, true);
  // If the person already worked while waiting, both sets of tabs are kept.
  slowDb = slowIndexedDB(storedTabs); late = bootStudio({ indexedDB: slowDb }); late.runTimers();
  type(late, 'page "Mine"\nview:\n  title: "Typed while waiting"\n');
  assert.strictEqual(late.storage.get("lynx-studio-workspace-v1"), undefined);
  slowDb.answer(); for (let i = 0; i < 10; i++) await tick();
  assert.deepStrictEqual(names(late), ["component-dashboard.lynx •", "kept.lynx •"], "the person's tab stays and the saved tab is added");
  assert(late.els.source.value.includes("Typed while waiting"));
  for (let i = 0; i < 10; i++) await tick();
  assert.deepStrictEqual(slowDb.db.value.files.map(f => f.name), ["component-dashboard.lynx", "kept.lynx"], "the merged tabs are what gets saved");

  // A late merge never drops saved tabs, even past the 200 limit for new tabs, and all of them come back after a reload.
  const bigSaved = { version: 1, savedAt: 1, active: 0, files: Array.from({ length: 200 }, (_, i) => ({ name: `saved-${i}.lynx`, source: `page "S${i}"\nview:\n  title: "S${i}"\n`, dirty: false })) };
  slowDb = slowIndexedDB(bigSaved); late = bootStudio({ indexedDB: slowDb }); late.runTimers();
  type(late, 'page "Mine"\nview:\n  title: "Mine"\n');
  slowDb.answer(); for (let i = 0; i < 20; i++) await tick();
  assert.strictEqual(late.els.fileTabs.children.length, 201, "all 200 saved tabs are kept next to the person's tab");
  assert.strictEqual(slowDb.db.value.files.length, 201, "and all 201 are saved");
  const again = slowIndexedDB(slowDb.db.value); const back = bootStudio({ indexedDB: again }); again.answer(); for (let i = 0; i < 20; i++) await tick();
  assert.strictEqual(back.els.fileTabs.children.length, 201, "all 201 come back after a reload");
  back.els.newTab.fire("click"); assert.strictEqual(back.els.fileTabs.children.length, 201, "no new tabs past the limit");

  // Leaving the page while a write is still in flight submits the newest snapshot at once.
  const inFlight = slowIndexedDB(null); const leaving = bootStudio({ indexedDB: inFlight }); inFlight.answer(); for (let i = 0; i < 10; i++) await tick();
  type(leaving, 'page "A"\nview:\n  title: "first edit"\n'); type(leaving, 'page "A"\nview:\n  title: "last edit"\n');
  for (const fn of leaving.winListeners.pagehide || []) fn({});
  // Checked before any callback runs: once the page is gone, a write queued for later may never be made.
  assert(inFlight.db.value.files[0].source.includes("last edit"), "the last edit is submitted at once when the page is left mid-write");
  for (let i = 0; i < 10; i++) await tick();
  inFlight.db.value = null; type(leaving, 'page "A"\nview:\n  title: "hidden edit"\n'); for (let i = 0; i < 10; i++) await tick();
  type(leaving, 'page "A"\nview:\n  title: "hidden edit 2"\n');
  leaving.document.visibilityState = "hidden"; for (const fn of leaving.document.listeners.visibilitychange || []) fn({});
  assert(inFlight.db.value.files[0].source.includes("hidden edit 2"), "hiding Studio saves the newest snapshot too");

  // Tabs opened while the saved ones are still loading aren't wiped when they arrive.
  const early = slowIndexedDB(storedTabs); const booting = bootStudio({ indexedDB: early });
  booting.els.newTab.fire("click");
  assert(/still loading/.test(booting.els.toast.textContent), "New waits for the saved tabs");
  booting.els.fileInput.files = [{ name: "important.lynx", text: async () => 'page "Important"\nview:\n  title: "Important"\n' }];
  booting.els.fileInput.fire("change"); for (let i = 0; i < 5; i++) await tick();
  early.answer(); for (let i = 0; i < 20; i++) await tick();
  assert.deepStrictEqual(names(booting), ["kept.lynx •", "important.lynx"], "a file opened during loading is added once the saved tabs are back");

  // IndexedDB can't be read once: the untouched stand-in isn't saved, so the next healthy start still has the saved tabs.
  const shared = new Map(); let flaky = slowIndexedDB(storedTabs);
  let first = bootStudio({ storage: shared, indexedDB: flaky }); flaky.fail(); for (let i = 0; i < 10; i++) await tick();
  assert.deepStrictEqual(names(first), ["component-dashboard.lynx"]);
  assert.strictEqual(shared.get("lynx-studio-workspace-v1"), undefined, "an untouched stand-in isn't saved after a failed read");
  let healthy = slowIndexedDB(flaky.db.value); let second = bootStudio({ storage: shared, indexedDB: healthy }); healthy.answer(); for (let i = 0; i < 10; i++) await tick();
  assert.deepStrictEqual(names(second), ["kept.lynx •"], "the saved tabs survive a failed read");
  // If the person worked during the failed read, both their tabs and the saved ones are kept, and the localStorage copy is cleared once merged.
  flaky = slowIndexedDB(storedTabs); first = bootStudio({ storage: shared, indexedDB: flaky }); flaky.fail(); for (let i = 0; i < 10; i++) await tick();
  type(first, 'page "Offline"\nview:\n  title: "Typed during a failed read"\n');
  assert.strictEqual(JSON.parse(shared.get("lynx-studio-workspace-v1")).fallback, "read-failed");
  healthy = slowIndexedDB(flaky.db.value); second = bootStudio({ storage: shared, indexedDB: healthy }); healthy.answer(); for (let i = 0; i < 20; i++) await tick();
  assert.deepStrictEqual(names(second), ["component-dashboard.lynx •", "kept.lynx •"], "both sets of tabs are kept");
  assert(second.els.source.value.includes("Typed during a failed read"));
  assert.deepStrictEqual(healthy.db.value.files.map(f => f.name), ["component-dashboard.lynx", "kept.lynx"], "the merge is saved to IndexedDB");
  assert.strictEqual(shared.get("lynx-studio-workspace-v1"), undefined, "the localStorage copy is cleared after the merge is saved");

  // A start with no IndexedDB at all in between keeps the "read-failed" marker, so the saved tabs are still merged later.
  const trio = new Map(); flaky = slowIndexedDB(storedTabs);
  first = bootStudio({ storage: trio, indexedDB: flaky }); flaky.fail(); for (let i = 0; i < 10; i++) await tick();
  type(first, 'page "One"\nview:\n  title: "During the failed read"\n');
  const noIdb = bootStudio({ storage: trio }); type(noIdb, 'page "One"\nview:\n  title: "Without IndexedDB"\n');
  assert.strictEqual(JSON.parse(trio.get("lynx-studio-workspace-v1")).fallback, "read-failed", "the marker survives a start without IndexedDB");
  healthy = slowIndexedDB(flaky.db.value); second = bootStudio({ storage: trio, indexedDB: healthy }); healthy.answer(); for (let i = 0; i < 20; i++) await tick();
  assert.deepStrictEqual(names(second), ["component-dashboard.lynx •", "kept.lynx •"], "the saved tabs are still merged in");
  assert(second.els.source.value.includes("Without IndexedDB"));

  console.log("LYNX Studio workspace tests passed: tabs, new, rename, close, examples, open several files, save, Save all with a failure, ZIP, reload, 0.3.x migration, damaged storage.");
})().catch(error => { console.error(error); process.exit(1); });
