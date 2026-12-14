import { deflateSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSong, searchSong, pickTrack, COLLECTIONS, parseLyrics, decodeKuwoLyrics, fetchLyrics, resolveCover, allowedCover } from '../music-source.mjs';

test('Xinghai source integration', async t => {
  await t.test('all three existing collections are retained',()=>{
    assert.deepEqual(Object.keys(COLLECTIONS),['80s90s','00s10s','modern']);
  });
  await t.test('upstream 404 is surfaced without a fake playback URL',async t=>{
    const fetch=t.mock.method(globalThis,'fetch',async()=>new Response('Not Found',{status:404}));
    await assert.rejects(resolveSong('19534406'),error=>error.code==='SOURCE_UNAVAILABLE'&&error.message.includes('404'));
    assert.equal(fetch.mock.callCount(),1);
  });
  await t.test('source application error is rejected without fallback',async t=>{
    let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({code:1,msg:'unavailable'});});
    await assert.rejects(resolveSong('19534406'),error=>error.code==='SONG_UNAVAILABLE');
    assert.equal(calls,1);
  });
  await t.test('resolution calls Xinghai directly and returns the actual audio URL',async t=>{
    const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({code:200,url:'https://test.sycdn.kuwo.cn/track.mp3'}));
    assert.equal(await resolveSong('19534406'),'https://test.sycdn.kuwo.cn/track.mp3');
    assert.equal(fetch.mock.callCount(),1);
    const [url,options]=fetch.mock.calls[0].arguments;
    const parsed=new URL(url);
    assert.equal(parsed.origin+parsed.pathname,'https://yy.kxwa.top/lx/api/');
    assert.deepEqual(Object.fromEntries(parsed.searchParams),{source:'kw',action:'musicUrl',songmid:'19534406',type:'128k'});
    assert.equal(options.headers.Accept,'application/json');
    assert.equal(options.redirect,'manual');
  });
  await t.test('invalid IDs and unsafe protocols cannot become audio',async t=>{
    await assert.rejects(resolveSong('../foo'),error=>error.code==='INVALID_ID');
    t.mock.method(globalThis,'fetch',async()=>Response.json({code:200,url:'file:///etc/passwd'}));
    await assert.rejects(resolveSong('123'),error=>error.code==='SOURCE_INVALID_URL');
  });
  await t.test('search preserves Chinese metadata and only keeps playable song candidates',async t=>{
    t.mock.method(globalThis,'fetch',async()=>Response.json({abslist:[
      {MUSICRID:'MUSIC_123',SONGNAME:'测试歌曲 &amp; 音乐',ARTIST:'测试歌手',DURATION:'120'},
      {MUSICRID:'MUSIC_124',SONGNAME:'测试歌曲 伴奏',ARTIST:'测试歌手'}
    ]}));
    const songs=await searchSong('test-case-search');
    assert.equal(songs.length,1);assert.equal(songs[0].id,'123');
    assert.equal(songs[0].title,'测试歌曲 & 音乐');assert.equal(songs[0].duration,120);
  });
  await t.test('each era uses the same source and excludes the previous song',async t=>{
    t.mock.method(globalThis,'fetch',async url=>String(url).includes('search.kuwo.cn')?
      Response.json({abslist:[{MUSICRID:'MUSIC_111',SONGNAME:'previous',ARTIST:'A'},{MUSICRID:'MUSIC_222',SONGNAME:'next',ARTIST:'B'},{MUSICRID:'MUSIC_333',SONGNAME:'third',ARTIST:'C'}]}):
      Response.json({code:200,url:'https://test.sycdn.kuwo.cn/song.mp3'}));
    for(const library of Object.keys(COLLECTIONS)){
      const track=await pickTrack(library,'111');assert.notEqual(track.id,'111');assert.ok(['222','333'].includes(track.id));assert.equal(track.library,library);assert.equal(track.source,'kw');assert.equal(track.quality,'128k');
    }
    const noRecentRepeats=await pickTrack('modern','111,222');assert.equal(noRecentRepeats.id,'333');
    await assert.rejects(pickTrack('unknown'),error=>error.code==='UNKNOWN_LIBRARY');
  });
});

test('metadata decoding and same-song matching',async t=>{
  const lrc='[ti:Test]\n[offset:500]\n[00:01.25][00:05.00]第一行 &amp; 第二行\n[00:08.50]<1,2>下一行';
  await t.test('compressed and XOR encoded channel lyrics preserve timestamps',async()=>{
    const bytes=new TextEncoder().encode(lrc),key='yeelion';
    const encoded=Buffer.from(bytes.map((b,i)=>b^key.charCodeAt(i%7))).toString('base64');
    for(const body of [lrc,encoded]){
      const packed=Buffer.concat([Buffer.from('TP=content\r\nlrcx=1\r\n\r\n'),deflateSync(body)]);
      const result=parseLyrics(await decodeKuwoLyrics(packed));
      assert.equal(result.length,3);assert.equal(result[0].time,1.75);assert.equal(result[1].time,5.5);
      assert.equal(result[0].text,'第一行 & 第二行');assert.equal(result[2].text,'下一行');
    }
  });
  await t.test('song ID is preferred even when title contains a version suffix',async t=>{
    const calls=[];
    t.mock.method(globalThis,'fetch',async url=>{calls.push(String(url));return new Response(Buffer.concat([Buffer.from('TP=content\r\n\r\n'),deflateSync(lrc)]));});
    const result=await fetchLyrics('测试（3D环绕版）','歌手','77112233');
    assert.equal(result.source,'kw');assert.equal(result.synced,true);assert.equal(result.lines.length,3);
    assert.equal(calls.length,1);assert.ok(calls[0].includes('rid=77112233'));
  });
  await t.test('cover resolves by ID and upgrades HTTP; invalid domains stay rejected',async t=>{
    t.mock.method(globalThis,'fetch',async()=>new Response('http://img1.kwcdn.kuwo.cn/star/albumcover/500/test.jpg'));
    assert.equal(await resolveCover('77112233'),'https://img1.kuwo.cn/star/albumcover/500/test.jpg');
    assert.equal(allowedCover('https://kuwo.cn.attacker.example/pic.jpg'),false);
    assert.equal(allowedCover('https://127.0.0.1/pic.jpg'),false);
  });
});

test('a service-wide rate limit stops track selection immediately',async t=>{
  let requests=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if(new URL(url).hostname==='search.kuwo.cn')return Response.json({abslist:[
      {MUSICRID:'MUSIC_11234',SONGNAME:'A',ARTIST:'Artist'},
      {MUSICRID:'MUSIC_11235',SONGNAME:'B',ARTIST:'Artist'}
    ]});
    requests++;
    return Response.json({code:429},{status:429});
  });
  await assert.rejects(pickTrack('modern'),e=>e.code==='SOURCE_LIMIT'&&e.status===429);
  assert.equal(requests,1);
});

test('an unavailable resolver is not retried for each match',async t=>{
  let requests=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if(new URL(url).hostname==='search.kuwo.cn')return Response.json({abslist:[
      {MUSICRID:'MUSIC_99331',SONGNAME:'A',ARTIST:'Artist'},
      {MUSICRID:'MUSIC_99332',SONGNAME:'B',ARTIST:'Artist'}
    ]});
    requests++;
    return new Response(null,{status:503});
  });
  await assert.rejects(pickTrack('80s90s'),e=>e.code==='SOURCE_UNAVAILABLE');
  assert.equal(requests,1);
});
