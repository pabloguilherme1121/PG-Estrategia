import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,readdirSync} from "node:fs";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {MISSIONS,FAMILIES} from "../catalog.mjs";
const root=join(dirname(fileURLToPath(import.meta.url)),"..");
test("150 missões distintas em seis sistemas",()=>{
 assert.equal(FAMILIES.length,6);assert.equal(MISSIONS.length,150);
 assert.equal(new Set(MISSIONS.map(x=>x.id)).size,150);
});
test("jogos originais mantêm bot e arquivos locais",()=>{
 const names=readdirSync(join(root,"independentes"),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
 assert.ok(names.length>=27);
 for(const n of names)assert.match(readFileSync(join(root,"independentes",n,"index.html"),"utf8"),/id="pg-bot"/);
});
test("SEO, logo, navegação e PG Bot próprios",()=>{
 const html=readFileSync(join(root,"index.html"),"utf8");
 assert.match(html,/pabloguilherme1121.github.io\/PG-Estrategia\//);
 assert.match(html,/pabloguilherme1121.github.io\/PG-Arcade\//);
 assert.match(html,/pabloguilherme1121.github.io\/PG-Bot\//);
 assert.ok(existsSync(join(root,"brand","pg-bot","mascot.webp")));
 assert.ok(!html.includes('src="../brand/'));
});
test("clássicos jogam no Arcade real",()=>{
 const code=readFileSync(join(root,"strategy-hub.mjs"),"utf8");
 assert.match(code,/PG-Arcade\/#\/jogar\//);assert.ok(!code.includes("'../#/jogar/'"));
});
test("referências locais HTML resolvem dentro da nova raiz",()=>{
 const pages=["index.html","independentes/index.html",...readdirSync(join(root,"independentes"),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>"independentes/"+x.name+"/index.html")];
 const origin="https://pabloguilherme1121.github.io/PG-Estrategia/";
 for(const p of pages){
  const html=readFileSync(join(root,p),"utf8");
  for(const [,ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
   if(ref.startsWith("#")||/^(https?:|data:|mailto:|tel:)/.test(ref))continue;
   const resolved=new URL(ref,new URL(p,origin));
   if(!resolved.pathname.startsWith("/PG-Estrategia/"))continue;
   const local=join(root,decodeURIComponent(resolved.pathname.slice("/PG-Estrategia/".length)));
   assert.ok(existsSync(local)||existsSync(join(local,"index.html")),p+" -> "+ref);
  }
 }
});