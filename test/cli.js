"use strict";
const assert=require("assert"),fs=require("fs"),os=require("os"),path=require("path"),cp=require("child_process");
const cli=path.join(__dirname,"../bin/lynx-cli.js"),dir=fs.mkdtempSync(path.join(os.tmpdir(),"lynx-cli-")),input=path.join(dir,"app.lynx"),output=path.join(dir,"out.html");
fs.writeFileSync(input,'page "CLI"\nview:\n  title: "Works"\n');
let r=cp.spawnSync(process.execPath,[cli,"build","-o",output,input],{encoding:"utf8"}); assert.strictEqual(r.status,0,r.stderr); assert(fs.readFileSync(output,"utf8").includes("Works"));
r=cp.spawnSync(process.execPath,[cli,"check","--json",input],{encoding:"utf8"}); assert.strictEqual(r.status,0,r.stderr); assert.strictEqual(JSON.parse(r.stdout).ok,true);
r=cp.spawnSync(process.execPath,[cli,"--unknown",input],{encoding:"utf8"}); assert.strictEqual(r.status,2); assert(r.stderr.includes("Unknown option"));
r=cp.spawnSync(process.execPath,[cli,"check","-o",output,input],{encoding:"utf8"}); assert.strictEqual(r.status,2); assert(r.stderr.includes("only valid with build"));
const broken=path.join(dir,"broken.lynx"); fs.writeFileSync(broken,'page "CLI"\nview:\n  text "Hi"\n');
for(const args of [["check",broken],["build","-o",output,broken]]){ r=cp.spawnSync(process.execPath,[cli,...args],{encoding:"utf8"}); assert.strictEqual(r.status,1); assert(r.stderr.includes("LNX309")&&r.stderr.includes("help: https://github.com/TheCodingKnyghtX/LYNX/blob/main/docs/diagnostics.md#lnx309"),r.stderr); }
const untitled=path.join(dir,"untitled.lynx"); fs.writeFileSync(untitled,'view:\n  text: "Hi"\n');
r=cp.spawnSync(process.execPath,[cli,"check",untitled],{encoding:"utf8"}); assert.strictEqual(r.status,0,r.stderr); assert(r.stdout.includes("warning LNXW02")&&r.stdout.includes("diagnostics.md#lnxw02"),r.stdout);
const LYNX=require("../compiler/lynx.js"); assert.strictEqual(LYNX.diagnosticUrl("LNX525"),"https://github.com/TheCodingKnyghtX/LYNX/blob/main/docs/diagnostics.md#lnx525"); assert.strictEqual(LYNX.diagnosticUrl("CLI"),null); assert.strictEqual(LYNX.diagnosticUrl(undefined),null);
console.log("CLI argument tests passed.");
