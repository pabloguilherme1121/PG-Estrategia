// Executar após copiar a pasta public/estrategia do PG-Arcade.
// Idempotente: adapta URLs para o repositório público independente.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root=join(dirname(fileURLToPath(import.meta.url)),"..");
const ARCADE="https://pabloguilherme1121.github.io/PG-Arcade/";
const BOT="https://pabloguilherme1121.github.io/PG-Bot/?product=estrategia";
const OLD="https://pabloguilherme1121.github.io/PG-Arcade/estrategia/";
const CURRENT="https://pabloguilherme1121.github.io/PG-Estrategia/";
function walk(dir){
 const results=[];
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  if(entry.name===".git"||entry.name==="node_modules"||entry.name==="dist"||entry.name==="tests"||entry.name==="scripts"||entry.name===".github")continue;
  const p=join(dir,entry.name);
  if(entry.isDirectory())results.push(...walk(p));else if(entry.name.endsWith(".html")||entry.name==="sw.js")results.push(p);
 }
 return results;
}
let htmlChanged=0;
for(const file of walk(root)){
 const rel=relative(root,file).replaceAll("\\","/");
 let html=readFileSync(file,"utf8"),before=html;
 if(file.endsWith(".html")){
  const depth=rel.split("/").length-1;
  // Both projects share a GitHub Pages host, but NOT the same base path.
  html=html.replaceAll(OLD,CURRENT);
  const originalBrand="../".repeat(depth+1)+"brand/";
  const ownBrand="../".repeat(depth)+"brand/";
  html=html.replaceAll(originalBrand,ownBrand);
  // All links that used to escape /estrategia/ pointed to PG Arcade.
  html=html.replaceAll('href="'+("../".repeat(depth+1))+'"','href="'+ARCADE+'"');
  if(rel==="index.html"&&!html.includes('href="'+BOT+'"')){
   const navTag='<nav class="topnav" aria-label="Entre os sites">';
   if(!html.includes(navTag))throw Error("Navegação raiz mudou");
   html=html.replace(navTag,navTag+'<a href="'+BOT+'">PG Bot</a>');
  }
  if(rel==="independentes/index.html"&&!html.includes('href="'+BOT+'"')){
   const navTag='<nav aria-label="Navegação entre os sites">';
   if(!html.includes(navTag))throw Error("Navegação independentes mudou");
   html=html.replace(navTag,navTag+'<a href="'+BOT+'">PG Bot</a>');
  }
 } else if(file.endsWith("sw.js")){
   // Cache names share an origin with the old site; isolate every release.
   html=html.replace(/pg-estrategia-(?!standalone-)/g,"pg-estrategia-standalone-");
 }
 if(html!==before){writeFileSync(file,html,"utf8");htmlChanged++;}
}
const hub=join(root,"strategy-hub.mjs");
let source=readFileSync(hub,"utf8");
const old="'../#/jogar/'",replacement="'"+ARCADE+"#/jogar/'";
if(source.includes(old)){source=source.replace(old,replacement);writeFileSync(hub,source,"utf8");}
if(!source.includes(replacement))throw Error("Não foi possível resolver URL do Arcade no hub");
const pageNames=["/", "/independentes/", ...readdirSync(join(root,"independentes"),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>"/independentes/"+x.name+"/")];
writeFileSync(join(root,"sitemap.xml"),'<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pageNames.map(name=>'  <url><loc>'+CURRENT.slice(0,-1)+name+'</loc></url>').join("\n")+'\n</urlset>\n');
writeFileSync(join(root,"robots.txt"),"User-agent: *\nAllow: /\nSitemap: "+CURRENT+"sitemap.xml\n");
console.log(JSON.stringify({updatedHtmlOrWorkers:htmlChanged,independentGames:pageNames.length-2,totalPages:pageNames.length,origin:CURRENT}));
