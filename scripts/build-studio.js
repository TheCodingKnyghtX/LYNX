"use strict";
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const esc = value => String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const slugger = () => { const used=new Map(); return text => { let base=text.toLowerCase().replace(/<[^>]+>/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"section"; const n=used.get(base)||0; used.set(base,n+1); return n?`${base}-${n+1}`:base; }; };
function inline(text){ let value=esc(text); value=value.replace(/`([^`]+)`/g,"<code>$1</code>"); value=value.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>"); value=value.replace(/\*([^*]+)\*/g,"<em>$1</em>"); value=value.replace(/\[([^\]]+)\]\(([^)]+)\)/g,'<a href="$2" target="_blank" rel="noreferrer">$1</a>'); return value; }
function renderMarkdown(markdown){ const lines=markdown.replace(/\r\n?/g,"\n").split("\n"), idFor=slugger(), headings=[], sections=[]; let html="", i=0, current=null;
 const closeSection=()=>{ if(current){ current.text=current.parts.join("\n").trim(); delete current.parts; sections.push(current); current=null; } };
 while(i<lines.length){ const line=lines[i]; let m;
  if((m=line.match(/^```(.*)$/))){ const lang=m[1].trim(); const body=[]; i++; while(i<lines.length&&!/^```/.test(lines[i])) body.push(lines[i++]); if(i<lines.length)i++; html+=`<pre><code${lang?` class="language-${esc(lang)}"`:""}>${esc(body.join("\n"))}</code></pre>`; if(current)current.parts.push(body.join("\n")); continue; }
  if((m=line.match(/^(#{1,6})\s+(.+)$/))){ closeSection(); const level=m[1].length,title=m[2].trim(),id=idFor(title); headings.push({id,title,level}); current={id,title,level,parts:[]}; html+=`<h${level} id="${id}">${inline(title)}<a class="heading-link" href="#${id}" aria-label="Link to this section">#</a></h${level}>`; i++; continue; }
  if(/^>\s?/.test(line)){ const body=[]; while(i<lines.length&&/^>\s?/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/,"")); html+=`<blockquote><p>${inline(body.join(" "))}</p></blockquote>`; if(current)current.parts.push(body.join(" ")); continue; }
  if(/^\|.*\|\s*$/.test(line)&&i+1<lines.length&&/^\|?\s*:?-+/.test(lines[i+1])){ const rows=[]; const cells=x=>x.trim().replace(/^\||\|$/g,"").split("|").map(v=>v.trim()); const head=cells(line); i+=2; while(i<lines.length&&/^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++])); html+='<div class="table-scroll"><table><thead><tr>'+head.map(x=>`<th>${inline(x)}</th>`).join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>`<td>${inline(x)}</td>`).join("")+'</tr>').join("")+'</tbody></table></div>'; if(current)current.parts.push(head.join(" "),...rows.map(r=>r.join(" "))); continue; }
  if(/^\s*[-*]\s+/.test(line)){ const items=[]; while(i<lines.length&&/^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/,"")); html+='<ul>'+items.map(x=>`<li>${inline(x)}</li>`).join("")+'</ul>'; if(current)current.parts.push(...items); continue; }
  if(/^\s*\d+[.)]\s+/.test(line)){ const items=[]; while(i<lines.length&&/^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/,"")); html+='<ol>'+items.map(x=>`<li>${inline(x)}</li>`).join("")+'</ol>'; if(current)current.parts.push(...items); continue; }
  if(!line.trim()){ i++; continue; }
  const para=[line.trim()]; i++; while(i<lines.length&&lines[i].trim()&&!/^(#{1,6})\s+|^```|^>\s?|^\s*[-*]\s+|^\s*\d+[.)]\s+|^\|.*\|\s*$/.test(lines[i])) para.push(lines[i++].trim()); const text=para.join(" "); html+=`<p>${inline(text)}</p>`; if(current)current.parts.push(text);
 }
 closeSection(); return {html,headings,sections,text:markdown}; }
const docFiles = [
 ["readme","Overview","README.md"], ["start","First 15 Minutes","docs/first-15-minutes.md"], ["guide","Language Guide","LANGUAGE-GUIDE.md"], ["help","Code Help Guide","CODE-HELP-GUIDE.md"], ["plugins","Plugin Authoring Guide","PLUGIN-GUIDE.md"], ["spec","Language Specification","SPEC.md"], ["errors","Error Codes","docs/diagnostics.md"],
 ["migration","Migration Guide","MIGRATION.md"], ["changelog","Changelog","CHANGELOG.md"], ["debugging","Debugging Guide","DEBUGGING.md"]
];
const docs={}; for(const [key,title,file] of docFiles) docs[key]={title,...renderMarkdown(fs.readFileSync(path.join(root,file),"utf8"))};
// Starters come first in the example menu, so the first-15-minutes guide can say "Load example, then Club Events (starter)".
const examples={}; for(const dir of fs.readdirSync(path.join(root,"starters")).sort()){ const file=path.join(root,"starters",dir,dir+".lynx"); if(fs.existsSync(file)) examples[dir]={name:dir.split("-").map(x=>x[0].toUpperCase()+x.slice(1)).join(" ")+" (starter)",source:fs.readFileSync(file,"utf8")}; }
for(const file of fs.readdirSync(path.join(root,"examples")).filter(x=>x.endsWith(".lynx")).sort()){ const key=file.replace(/\.lynx$/,""); examples[key]={name:key.split("-").map(x=>x[0].toUpperCase()+x.slice(1)).join(" "),source:fs.readFileSync(path.join(root,"examples",file),"utf8")}; }
let compiler=(fs.readFileSync(path.join(root,"compiler/lynx.js"),"utf8")+"\n"+fs.readFileSync(path.join(root,"plugins/lynx-toolkit.js"),"utf8")+"\n"+fs.readFileSync(path.join(root,"compiler/lynx-assist.js"),"utf8")).replace(/<\/script/gi,"<\\/script");
let output=fs.readFileSync(path.join(root,"studio/Studio.template.html"),"utf8");
output=output.replace(/__LYNX_VERSION__/g,pkg.version).replace('/*__LYNX_COMPILER__*/',compiler).replace('/*__LYNX_DOCS__*/{}',JSON.stringify(docs)).replace('/*__LYNX_EXAMPLES__*/{}',JSON.stringify(examples));
fs.writeFileSync(path.join(root,"playground.html"),output,"utf8"); console.log(`Built playground.html for LYNX ${pkg.version}`);
