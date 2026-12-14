// Shared by the Pages edge function and the optional local preview server.
export const SOURCE = Object.freeze({
  name:'星海',platform:'kw',quality:'128k',
  url:'https://yy.kxwa.top/lx/api/'
});
const sourceHost = new URL(SOURCE.url).hostname;
export const COLLECTIONS = {
  '80s90s': ['光辉岁月 BEYOND', '海阔天空 BEYOND', '红豆 王菲', '吻别 张学友', '爱如潮水 张信哲', '千千阙歌 陈慧娴', '月亮代表我的心 邓丽君', '朋友 周华健', '同桌的你 老狼', '睡在我上铺的兄弟 老狼', '梦一场 那英', '白桦林 朴树'],
  '00s10s': ['晴天 周杰伦', '倔强 五月天', '十年 陈奕迅', '后来 刘若英', '小情歌 苏打绿', '遇见 孙燕姿', '江南 林俊杰', '隐形的翅膀 张韶涵', '生如夏花 朴树', '明天过后 张杰'],
  modern: ['年少有为 李荣浩', '起风了 买辣椒也用券', '我记得 赵雷', '告白气球 周杰伦', '这世界那么多人 莫文蔚', '孤勇者 陈奕迅', '乌梅子酱 李荣浩', '如愿 王菲', '写给黄淮 (Demo) 邵帅']
};
export class MusicError extends Error {
  constructor(code,message,status=502){super(message);this.code=code;this.status=status;}
}
export async function timedFetch(url,options={}){
  try{return await fetch(url,{...options,signal:options.signal||AbortSignal.timeout(9000)});}
  catch(error){console.warn('Music upstream request failed:',error.message);throw new MusicError('UPSTREAM_TIMEOUT','音源服务连接失败或超时，请稍后重试');}
}
export function allowedMedia(value){
  try{
    const url=new URL(value);
    return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&(!url.port||['80','443'].includes(url.port))&&
      ['kuwo.cn','kuwo.com',sourceHost].some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain));
  }catch{return false;}
}
export async function resolveSong(songmid){
  if(!/^\d{1,14}$/.test(songmid))throw new MusicError('INVALID_ID','歌曲编号无效',400);
  const endpoint=new URL(SOURCE.url);
  endpoint.search=new URLSearchParams({source:SOURCE.platform,action:'musicUrl',songmid,type:SOURCE.quality});
  const response=await timedFetch(endpoint.href,{headers:{Accept:'application/json'},redirect:'manual'});
  if(!response.ok){
    await response.body?.cancel();
    if(response.status===429)throw new MusicError('SOURCE_LIMIT','星海音源请求较多，请稍后重试',429);
    throw new MusicError('SOURCE_UNAVAILABLE','星海音源暂不可用（HTTP '+response.status+'）');
  }
  let result;try{result=await response.json();}catch{throw new MusicError('SOURCE_INVALID_RESPONSE','星海音源返回了无效数据');}
  if(result?.code===429)throw new MusicError('SOURCE_LIMIT','星海音源请求较多，请稍后重试',429);
  if(result?.code!==200)throw new MusicError('SONG_UNAVAILABLE','星海音源暂未提供这首歌');
  if(typeof result.url!=='string'||!allowedMedia(result.url))throw new MusicError('SOURCE_INVALID_URL','星海音源返回的播放地址无效或域名不受支持');
  return new URL(result.url).href;
}
const searchCache=new Map();
const unescape=value=>String(value||'').replace(/&nbsp;/g,' ').replace(/&#(\d+);/g,(_,n)=>{const code=Number(n);return code>0&&code<=0x10ffff?String.fromCodePoint(code):'';}).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
export async function searchSong(query){
  const cached=searchCache.get(query);if(cached&&cached.expiry>Date.now())return cached.tracks;
  const params=new URLSearchParams({client:'kt',all:query,pn:'0',rn:'6',uid:'794762570',ver:'kwplayer_ar_9.2.2.1',vipver:'1',show_copyright_off:'1',newver:'1',ft:'music',cluster:'0',strategy:'2012',encoding:'utf8',rformat:'json',vermerge:'1',mobi:'1',issubtitle:'1'});
  const response=await timedFetch('https://search.kuwo.cn/r.s?'+params);
  if(!response.ok)throw new MusicError('SEARCH_UNAVAILABLE','歌曲目录暂时不可用');
  const bytes=await response.arrayBuffer();let text=new TextDecoder().decode(bytes);
  if(text.includes('\uFFFD'))text=new TextDecoder('gb18030').decode(bytes);
  let result;try{result=JSON.parse(text);}catch{throw new MusicError('SEARCH_UNAVAILABLE','歌曲目录返回了无效数据');}
  const tracks=(Array.isArray(result.abslist)?result.abslist:[]).map(item=>({id:String(item.MUSICRID||'').replace('MUSIC_',''),source:'kw',title:unescape(item.SONGNAME||item.NAME),artist:unescape(item.ARTIST),duration:Number(item.DURATION)||0,cover:item.hts_MVPIC||(item.MVPIC?'https://img2.kuwo.cn/'+item.MVPIC:'')})).filter(item=>/^\d{1,14}$/.test(item.id)&&item.title&&!/伴奏|翻唱|铃声|DJ版|Remix/i.test(item.title));
  if(searchCache.size>=100)searchCache.delete(searchCache.keys().next().value);
  searchCache.set(query,{tracks,expiry:Date.now()+3600000});return tracks;
}
export function parseLyrics(raw){
  const lines=[];
  const offset=Number(String(raw).match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1000;
  for(const row of String(raw).split(/\r?\n/)){
    const stamps=[...row.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if(!stamps.length)continue;
    const text=unescape(row.replace(/\[\d+:\d+(?:[.:]\d+)?\]/g,'').replace(/<-?\d+,-?\d+(?:,-?\d+)?>/g,'')).trim();
    if(!text)continue;
    for(const stamp of stamps)lines.push({time:Math.max(0,Number(stamp[1])*60+Number(stamp[2].replace(':','.'))+offset),text});
  }
  return lines.sort((a,b)=>a.time-b.time).map((line,index)=>({...line,index}));
}
export async function decodeKuwoLyrics(bytes){
  const header=new TextDecoder().decode(bytes.subarray(0,128));
  if(!header.toLowerCase().startsWith('tp=content'))return '';
  let boundary=-1;
  for(let i=0;i<bytes.length-3;i++)if(bytes[i]===13&&bytes[i+1]===10&&bytes[i+2]===13&&bytes[i+3]===10){boundary=i+4;break;}
  if(boundary<0)return '';
  const stream=new Blob([bytes.subarray(boundary)]).stream().pipeThrough(new DecompressionStream('deflate'));
  const inflated=await new Response(stream).text();
  if(parseLyrics(inflated).length)return inflated;
  const encoded=atob(inflated.trim()),key='yeelion';
  return new TextDecoder().decode(Uint8Array.from(encoded,(char,i)=>char.charCodeAt(0)^key.charCodeAt(i%key.length)));
}
const lyricCache=new Map();
export async function fetchLyrics(title,artist,id=''){
  const cacheKey=id||title+'|'+artist;
  if(lyricCache.has(cacheKey))return lyricCache.get(cacheKey);
  const remember=value=>{if(lyricCache.size>=100)lyricCache.delete(lyricCache.keys().next().value);lyricCache.set(cacheKey,value);return value;};
  if(/^\d{1,14}$/.test(id)){
    try{
      const response=await timedFetch('https://mlyric.kuwo.cn/mobi.s?'+new URLSearchParams({f:'web',type:'lyric',lrcx:'0',rid:id,encode:'utf8'}));
      if(response.ok){const lines=parseLyrics(await decodeKuwoLyrics(new Uint8Array(await response.arrayBuffer())));if(lines.length)return remember({lines,synced:true,source:'kw'});}
    }catch{}
  }
  if(!title)return {lines:[],synced:false};
  const clean=title.replace(/\s*[（(][^）)]*[）)]/g,'').trim();
  const candidates=[title,clean].filter((value,index,list)=>value&&list.indexOf(value)===index);
  for(const candidate of candidates){
    try{
      const response=await timedFetch('https://lrclib.net/api/get?'+new URLSearchParams({track_name:candidate,artist_name:artist||''}),{headers:{Accept:'application/json'}});
      if(!response.ok)continue;
      const data=await response.json(),lines=parseLyrics(data.syncedLyrics||'');
      if(lines.length)return remember({lines,synced:true,source:'lrclib'});
      if(data.plainLyrics?.trim())return remember({lines:data.plainLyrics.split(/\r?\n/).filter(line=>line.trim()).map((text,index)=>({text,time:null,index})),synced:false,source:'lrclib'});
    }catch{}
  }
  return {lines:[],synced:false};
}
const coverCache=new Map();
export function allowedCover(value){
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['kuwo.cn','kuwo.com'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d));}catch{return false;}
}
export async function resolveCover(id){
  if(!/^\d{1,14}$/.test(id))throw new MusicError('INVALID_ID','歌曲编号无效',400);
  const cached=coverCache.get(id);if(cached&&cached.expiry>Date.now())return cached.url;
  const response=await timedFetch('https://artistpicserver.kuwo.cn/pic.web?'+new URLSearchParams({corp:'kuwo',type:'rid_pic',pictype:'500',size:'500',rid:id}),{redirect:'manual'});
  if(!response.ok)throw new MusicError('COVER_UNAVAILABLE','封面暂不可用');
  const value=(await response.text()).trim().replace(/^http:/,'https:').replace(/^(https:\/\/img[1-4])\.kwcdn\.kuwo\.cn\//,'$1.kuwo.cn/');
  if(!allowedCover(value))throw new MusicError('COVER_UNAVAILABLE','封面地址无效');
  if(coverCache.size>=200)coverCache.delete(coverCache.keys().next().value);
  coverCache.set(id,{url:value,expiry:Date.now()+3600000});return value;
}
function randomInt(length){return crypto.getRandomValues(new Uint32Array(1))[0]%length;}
function shuffled(values){
  const result=[...values];
  for(let i=result.length-1;i>0;i--){const j=randomInt(i+1);[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
export async function pickTrack(library,exclude=''){
  if(!Object.hasOwn(COLLECTIONS,library))throw new MusicError('UNKNOWN_LIBRARY','没有这个曲库',400);
  const excluded=new Set(String(exclude).split(',').map(value=>value.trim()).filter(Boolean));
  // A disconnected resolver is not a missing song: fail once rather than calling
  // the same unavailable service for every match in every collection.
  let lastError, attempts=0;
  for(const query of shuffled(COLLECTIONS[library]).slice(0,4)){
    const tracks=await searchSong(query);
    for(const track of tracks){
      if(excluded.has(track.id))continue;
      excluded.add(track.id);
      attempts++;
      try{
        const url=await resolveSong(track.id);
        return {...track,url,library,provider:SOURCE.name,quality:SOURCE.quality,delivery:'source'};
      }catch(error){
        if(error.code!=='SONG_UNAVAILABLE'||attempts>=3)throw error;
        lastError=error;
      }
    }
  }
  throw lastError||new MusicError('EMPTY_LIBRARY','暂时没有可用歌曲，请重试');
}
export async function sourceHealth(){
  const result={name:SOURCE.name,platform:SOURCE.platform,quality:SOURCE.quality,available:false};
  try{await resolveSong('19534406');result.available=true;}catch(error){result.code=error.code;result.message=error.message;}
  return result;
}
