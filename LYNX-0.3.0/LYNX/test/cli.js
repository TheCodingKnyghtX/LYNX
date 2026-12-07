"use strict";
const assert=require("assert"),fs=require("fs"),os=require("os"),path=require("path"),cp=require("child_process");
const cli=path.join(__dirname,"../bin/lynx-cli.js"),dir=fs.mkdtempSync(path.join(os.tmpdir(),"lynx-cli-")),input=path.join(dir,"app.lynx"),output=path.join(dir,"out.html");
fs.writeFileSync(input,'page "CLI"\nview:\n  title: "Works"\n');
let r=cp.spawnSync(process.execPath,[cli,"build","-o",output,input],{encoding:"utf8"}); assert.strictEqual(r.status,0,r.stderr); assert(fs.readFileSync(output,"utf8").includes("Works"));
r=cp.spawnSync(process.execPath,[cli,"check","--json",input],{encoding:"utf8"}); assert.strictEqual(r.status,0,r.stderr); assert.strictEqual(JSON.parse(r.stdout).ok,true);
r=cp.spawnSync(process.execPath,[cli,"--unknown",input],{encoding:"utf8"}); assert.strictEqual(r.status,2); assert(r.stderr.includes("Unknown option"));
r=cp.spawnSync(process.execPath,[cli,"check","-o",output,input],{encoding:"utf8"}); assert.strictEqual(r.status,2); assert(r.stderr.includes("only valid with build"));
console.log("CLI argument tests passed.");
