import test from 'node:test';
import assert from 'node:assert/strict';
import {handleMusicRequest} from '../music-api.mjs';
import {allowedMedia} from '../music-source.mjs';
const request=(path,options)=>new Request('https://site.example/api/music/'+path,options);
const isResolver=url=>new URL(url).hostname==='yy.kxwa.top' && new URL(url).pathname==='/lx/api/';
const resolvedUrl=url=>Response.json({code:200,url});

test('Pages music API',async t=>{
 await t.test('a cold edge isolate resolves a numeric ID and streams real bytes with Range',async t=>{
  const calls=[];const audio=new Uint8Array([73,68,51,4,0,0,1,2]);
  t.mock.method(globalThis,'fetch',async(url,options)=>{
   calls.push({url:String(url),options});
   if(isResolver(url))return resolvedUrl('https://car-lv.kuwo.cn/audio.mp3');
   return new Response(audio,{status:206,headers:{'content-type':'audio/mpeg','content-range':'bytes 0-7/4000000','content-length':'8','accept-ranges':'bytes'}});
  });
  const response=await handleMusicRequest(request('stream/987654',{headers:{Range:'bytes=0-7'}}));
  assert.equal(response.status,206);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),audio);
  assert.equal(response.headers.get('content-range'),'bytes 0-7/4000000');
  assert.equal(calls.length,2);assert.equal(new URL(calls[0].url).searchParams.get('songmid'),'987654');assert.equal(calls[1].options.headers.Range,'bytes=0-7');
 });
 await t.test('health reports Xinghai and only calls its resolver',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>resolvedUrl('https://car-lv.kuwo.cn/audio.mp3'));
  const response=await handleMusicRequest(request('health'));
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{name:'星海',platform:'kw',quality:'128k',available:true});
  assert.equal(fetch.mock.callCount(),1);
  assert.ok(isResolver(fetch.mock.calls[0].arguments[0]));
 });
 await t.test('audio body survives the header deadline but still follows client cancellation',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const client=new AbortController();
  let upstreamSignal,body;
  t.mock.method(globalThis,'fetch',async(url,{signal})=>{
   if(isResolver(url))return resolvedUrl('https://car-lv.kuwo.cn/slow.mp3');
   upstreamSignal=signal;
   return new Response(new ReadableStream({start(controller){body=controller;}}),{headers:{'content-type':'audio/mpeg'}});
  });
  const response=await handleMusicRequest(request('stream/987659',{signal:client.signal}));
  assert.equal(response.status,200);
  t.mock.timers.tick(15001);
  assert.equal(upstreamSignal.aborted,false);
  const reader=response.body.getReader();
  const chunk=Uint8Array.of(73,68,51);
  body.enqueue(chunk);
  assert.deepEqual((await reader.read()).value,chunk);
  client.abort();
  assert.equal(upstreamSignal.aborted,true);
  await reader.cancel();
 });
 await t.test('the header deadline still rejects an upstream that never responds',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let waiting;
  const ready=new Promise(resolve=>{waiting=resolve;});
  t.mock.method(globalThis,'fetch',async(url,{signal})=>{
   if(isResolver(url))return resolvedUrl('https://car-lv.kuwo.cn/timeout.mp3');
   return new Promise((_,reject)=>{signal.addEventListener('abort',()=>reject(signal.reason),{once:true});waiting();});
  });
  const pending=handleMusicRequest(request('stream/987660'));
  await ready;
  t.mock.timers.tick(15000);
  const response=await pending;
  assert.equal(response.status,502);
  assert.equal((await response.json()).code,'UPSTREAM_TIMEOUT');
 });
 await t.test('upstream failures stay errors and never use local caches or substitute tracks',async t=>{
  let count=0;t.mock.method(globalThis,'fetch',async()=>{count++;return new Response('Not found',{status:404});});
  const response=await handleMusicRequest(request('stream/987655'));
  assert.equal(response.status,502);const data=await response.json();
  assert.equal(data.code,'SOURCE_UNAVAILABLE');assert.match(data.message,/404/);assert.equal(data.url,undefined);assert.equal(count,1);
 });
 await t.test('invalid IDs, unsupported hosts and methods do not become an open proxy',async t=>{
  let count=0;t.mock.method(globalThis,'fetch',async()=>{count++;return resolvedUrl('http://127.0.0.1/private');});
  assert.equal((await handleMusicRequest(request('stream/https://bad.example'))).status,400);
  assert.equal(count,0);
  const response=await handleMusicRequest(request('stream/987656'));assert.equal(response.status,502);assert.equal(count,1);
  assert.equal((await handleMusicRequest(request('track',{method:'POST'}))).status,405);
  assert.equal(allowedMedia('https://kuwo.cn.attacker.example/file.mp3'),false);
 });
 await t.test('track response uses a reproducible stream URL across edge isolates',async t=>{
  t.mock.method(globalThis,'fetch',async url=>String(url).includes('search.kuwo.cn')?
   Response.json({abslist:[{MUSICRID:'MUSIC_987657',SONGNAME:'测试',ARTIST:'测试'}]}):
   resolvedUrl('https://car-lv.kuwo.cn/real.mp3'));
  const response=await handleMusicRequest(request('track?library=modern'));
  assert.equal(response.status,200);const data=await response.json();
  assert.equal(data.url,'/api/music/stream/987657');assert.equal(data.delivery,'source');assert.equal(data.provider,'星海');
 });
 await t.test('redirects to private hosts are rejected before requesting them',async t=>{
  let count=0;t.mock.method(globalThis,'fetch',async url=>{
   count++;return isResolver(url)?resolvedUrl('https://car-lv.kuwo.cn/start'):new Response(null,{status:302,headers:{Location:'http://127.0.0.1/private'}});
  });
  assert.equal((await handleMusicRequest(request('stream/987658'))).status,502);assert.equal(count,2);
 });
});

test('cover API returns images and blocks redirects to unrelated hosts',async t=>{
  await t.test('same-origin cover endpoint returns image bytes',async t=>{
    t.mock.method(globalThis,'fetch',async url=>String(url).includes('artistpicserver')?new Response('http://img1.kwcdn.kuwo.cn/star/test.jpg'):new Response(new Uint8Array([255,216,255]),{headers:{'Content-Type':'image/jpeg'}}));
    const response=await handleMusicRequest(request('cover/88001122'));
    assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/jpeg');assert.equal((await response.arrayBuffer()).byteLength,3);
  });
  await t.test('redirects to a private address are not requested',async t=>{
    let calls=0;t.mock.method(globalThis,'fetch',async url=>{calls++;return String(url).includes('artistpicserver')?new Response('https://img2.kuwo.cn/start.jpg'):new Response(null,{status:302,headers:{Location:'http://127.0.0.1/internal'}});});
    assert.equal((await handleMusicRequest(request('cover/88001123'))).status,502);assert.equal(calls,2);
  });
});

test('cached link expiry refreshes the same song once and retains Range',async t=>{
  let resolutions=0,streams=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(isResolver(url)){
      assert.equal(new URL(url).searchParams.get('songmid'),'4077881');
      return resolvedUrl('https://yy.kxwa.top/audio/'+(++resolutions));
    }
    streams++;
    if(streams===2)return new Response(null,{status:403});
    assert.equal(options.headers.Range,streams===1?'bytes=0-2':'bytes=3-5');
    return new Response(new Uint8Array([1,2,3]),{status:206,headers:{'Content-Type':'audio/x-flac'}});
  });
  for(const range of ['bytes=0-2','bytes=3-5']){
    const response=await handleMusicRequest(request('stream/4077881',{headers:{Range:range}}));
    assert.equal(response.status,206);
    assert.equal((await response.arrayBuffer()).byteLength,3);
  }
  assert.equal(resolutions,2);assert.equal(streams,3);
});

