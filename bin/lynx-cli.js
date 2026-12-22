#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const LYNX = require("../compiler/lynx.js");
const helpLink = code => { const url = LYNX.diagnosticUrl(code); return url ? `\n  help: ${url}` : ""; };
function help() { console.log(`LYNX ${LYNX.version}\n\nUsage:\n  lynx input.lynx [-o output.html]\n  lynx build input.lynx [-o output.html]\n  lynx check input.lynx [--json]\n  lynx format input.lynx [--write]\n  lynx --help\n  lynx --version\n\nCommands:\n  build (default)  Compile a LYNX file to standalone HTML\n  check            Validate without writing HTML\n  format           Print formatted source or update it with --write\n\nOptions:\n  -o, --output     Output HTML filename (build only)\n  --json           Print validation/errors as JSON\n  --no-generator   Omit the generator meta tag (build only)\n  --write          Overwrite the source (format only)\n  --plugin FILE    Load a trusted JavaScript plugin; repeatable`); }
function sameFile(a,b){ const real=p=>{try{return fs.realpathSync(p);}catch{return path.resolve(p);}}; if(real(a)===real(b)) return true; try{ const x=fs.statSync(a), y=fs.statSync(b); return x.dev===y.dev && x.ino===y.ino && x.ino!==0; }catch{ return false; } }
const FILE_ERRORS={ENOENT:"file or folder not found",EISDIR:"is a folder, not a file",EACCES:"permission denied",EPERM:"permission denied",ENOTDIR:"part of the path is not a folder"};
function fileError(error){ return error&&FILE_ERRORS[error.code]&&error.path!==undefined?`Cannot use ${error.path}: ${FILE_ERRORS[error.code]}.`:null; }
function fail(message, code=2){ console.error(message); process.exit(code); }
let args=process.argv.slice(2);
if (!args.length || args.includes("--help") || args.includes("-h")) { help(); process.exit(0); }
if (args.includes("--version") || args.includes("-v")) { console.log(LYNX.version); process.exit(0); }
let command="build"; if(["build","check","format"].includes(args[0])) command=args.shift();
const options={json:false,generator:true,write:false,output:null,plugins:[]}, positional=[];
for(let i=0;i<args.length;i++){
 const arg=args[i];
 if(arg==="-o"||arg==="--output"){ if(i+1>=args.length||args[i+1].startsWith("-")) fail("Missing filename after -o/--output."); options.output=args[++i]; continue; }
 if(arg==="--plugin"){if(i+1>=args.length||args[i+1].startsWith("-"))fail("Missing filename after --plugin.");options.plugins.push(args[++i]);continue;}
 if(arg==="--json"){options.json=true;continue;} if(arg==="--no-generator"){options.generator=false;continue;} if(arg==="--write"){options.write=true;continue;}
 if(arg.startsWith("-")) fail(`Unknown option: ${arg}`); positional.push(arg);
}
if(positional.length!==1) fail(positional.length?"Provide exactly one input .lynx file.":"No input .lynx file was provided.");
if(command!=="build"&&options.output) fail("-o/--output is only valid with build.");
if(command!=="build"&&!options.generator) fail("--no-generator is only valid with build.");
if(command!=="format"&&options.write) fail("--write is only valid with format.");
const input=positional[0];
try {
 const loadedPlugins=options.plugins.map(file=>{const value=require(path.resolve(file));return value&&value.default||value;});
 const source=fs.readFileSync(input,"utf8");
 if(command==="check"){
  const result=LYNX.validate(source,{plugins:loadedPlugins}); if(options.json) console.log(JSON.stringify(result,null,2)); else if(result.ok){console.log(`${input}: valid LYNX ${LYNX.version}`);for(const item of result.diagnostics)console.log(`warning ${item.code} at ${item.line}:${item.column} - ${item.message}${helpLink(item.code)}`);} else for(const item of result.diagnostics)console.error(`${input}:${item.line||1}:${item.column||1} - ${item.code} ${item.message}${item.hint?`\n  hint: ${item.hint}`:""}${helpLink(item.code)}`); process.exit(result.ok?0:1);
 }
 if(command==="format"){ const formatted=LYNX.format(source); if(options.write){fs.writeFileSync(input,formatted,"utf8");console.log(`Formatted ${input}`);}else process.stdout.write(formatted); process.exit(0); }
 const output=options.output||input.replace(/\.lynx$/i,"")+".html"; if(sameFile(input,output)) fail(`Refusing to overwrite the source file ${input}. Choose a different -o/--output name.`); const result=LYNX.compileDetailed(source,{generatorComment:options.generator,plugins:loadedPlugins}); fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true}); fs.writeFileSync(output,result.html,"utf8"); console.log(`Compiled ${input} -> ${output}`); for(const item of result.warnings)console.warn(`warning ${item.code} at ${item.line}:${item.column} - ${item.message}${helpLink(item.code)}`);
} catch(error){ const warnings=error&&error.warnings||[]; if(options.json)console.error(JSON.stringify({ok:false,diagnostics:[error.toDiagnostic?error.toDiagnostic():{severity:"error",code:"CLI",message:error.message},...warnings]},null,2)); else {console.error(error&&error.format?error.format(input)+helpLink(error.code):(fileError(error)||(error&&error.message?error.message:String(error))));for(const item of warnings)console.error(`warning ${item.code} at ${item.line}:${item.column} - ${item.message}${helpLink(item.code)}`);} process.exit(1); }
