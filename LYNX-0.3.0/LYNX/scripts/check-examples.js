"use strict";
const fs=require("fs"),path=require("path"),LYNX=require("../compiler/lynx.js");
LYNX.registerPlugin(require("../plugins/lynx-toolkit.js"));
const dir=path.join(__dirname,"../examples"); let failed=0;
for(const file of fs.readdirSync(dir).filter(x=>x.endsWith(".lynx")).sort()){const source=fs.readFileSync(path.join(dir,file),"utf8"),result=LYNX.validate(source);if(!result.ok){failed++;console.error(`${file}: invalid`);for(const d of result.diagnostics)console.error(`  ${d.code} ${d.line||1}:${d.column||1} ${d.message}`);}else console.log(`${file}: valid LYNX ${LYNX.version}`);}
process.exitCode=failed?1:0;
