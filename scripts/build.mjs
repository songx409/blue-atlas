import {build} from 'esbuild';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
const root=resolve(import.meta.dirname,'..'),output=resolve(root,'dist');
await mkdir(output,{recursive:true});
const html=await readFile(resolve(root,'index.html'),'utf8');
// Copy only browser assets referenced by HTML/CSS, not logs, backups or local LX data.
const files=new Set(['index.html']);
const visit=async file=>{
 if(files.has(file)&&file!=='index.html')return;
 files.add(file);
 const text=await readFile(resolve(root,file),'utf8');
 const patterns=file.endsWith('.html')?[/\b(?:src|href)=["']([^"']+)["']/g]:file.endsWith('.css')?[/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]*))\s*\)/g]:[];
 for(const pattern of patterns)for(const match of text.matchAll(pattern)){
  const asset=(match[1]??match[2]??match[3]).split(/[?#]/)[0];if(!asset||/^(https?:|mailto:|data:|\/\/)/.test(asset))continue;
  const child=resolve(dirname(resolve(root,file)),asset);
  if(!child.startsWith(root+'\\')&&!child.startsWith(root+'/'))throw Error('Asset outside project');
  const relative=child.slice(root.length+1).replaceAll('\\','/');
  await visit(relative);
 }
};
await visit('index.html');
// Standalone games are loaded only when selected in the arcade.
for (const [,id] of html.matchAll(/data-game="([a-z0-9-]+)"/g)) files.add('assets/arcade/'+id+'.html');
for(const file of files){const dest=resolve(output,file);await mkdir(dirname(dest),{recursive:true});await copyFile(resolve(root,file),dest);}
await build({entryPoints:[resolve(root,'pages-worker.mjs')],outfile:resolve(output,'_worker.js'),bundle:true,format:'esm',platform:'browser',target:'es2022'});
await writeFile(resolve(output,'_routes.json'),JSON.stringify({version:1,include:['/api/music/*'],exclude:[]},null,2));
await writeFile(resolve(output,'_headers'),'/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n');
console.log('Built dist: '+files.size+' static assets and Pages music function.');
