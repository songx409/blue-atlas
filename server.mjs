// Local preview only. Production uses the bundled Pages edge function.
import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import {Readable} from 'node:stream';
import {handleMusicRequest} from './music-api.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon'};
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/music/')){
   const aborter=new AbortController();res.on('close',()=>aborter.abort());
   const response=await handleMusicRequest(new Request(url,{method:req.method,headers:req.headers,signal:aborter.signal}));
   res.writeHead(response.status,Object.fromEntries(response.headers));
   if(response.body&&req.method!=='HEAD'){
    const stream=Readable.fromWeb(response.body);stream.on('error',()=>res.destroy());stream.pipe(res);
   }else res.end();return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
  const relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname).slice(1);
  const file=resolve(root,relative);
  if(!file.startsWith(resolve(root)+sep)||relative.split(/[\\/]/).some(part=>part.startsWith('.'))||!mime[extname(file)]||relative.startsWith('output/')||relative.startsWith('tests/')){res.writeHead(404);return res.end('Not found');}
  if(!(await stat(file)).isFile()){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:await readFile(file));
 }catch(error){if(res.headersSent)return res.destroy();res.writeHead(error.code==='ENOENT'?404:502);res.end('Not found');}
}).listen(Number(process.env.PORT||5320),process.env.HOST||'127.0.0.1',()=>console.log('Blue Atlas: http://127.0.0.1:'+(process.env.PORT||5320)));
