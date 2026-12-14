import {MusicError,pickTrack,resolveSong,sourceHealth,allowedMedia,timedFetch,fetchLyrics,resolveCover,allowedCover} from './music-source.mjs';
const json=(status,data,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
// An isolate cache is only an optimization. A different isolate resolves the ID again.
const resolved=new Map();
function remember(id,url){
  if(resolved.size>=500)resolved.delete(resolved.keys().next().value);
  resolved.set(id,{url,expiry:Date.now()+300000});
}
async function stream(request,id){
  if(!/^\d{1,14}$/.test(id))throw new MusicError('INVALID_ID','歌曲编号无效',400);
  const cached=resolved.get(id);
  let fromCache=cached && cached.expiry>Date.now();
  let target=fromCache?cached.url:await resolveSong(id);
  if(!fromCache)remember(id,target);
  const headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.kuwo.cn/','Accept-Encoding':'identity'};
  const range=request.headers.get('Range');if(range){if(!/^bytes=\d*-\d*$/.test(range)||range==='bytes=-')throw new MusicError('INVALID_RANGE','音频范围无效',416);headers.Range=range;}
  for(let redirects=0;redirects<5;redirects++){
    if(!allowedMedia(target))throw new MusicError('SOURCE_INVALID_URL','音频地址域名不受支持');
    const headerDeadline=new AbortController();
    const timer=setTimeout(()=>headerDeadline.abort(),15000);
    let response;
    try{
      response=await timedFetch(target,{headers,method:request.method,redirect:'manual',signal:AbortSignal.any([request.signal,headerDeadline.signal])});
    }finally{
      // Fetch resolves at the headers; let the audio body continue until the client disconnects.
      clearTimeout(timer);
    }
    if([301,302,303,307,308].includes(response.status)){
      const location=response.headers.get('location');await response.body?.cancel();
      if(!location)break;target=new URL(location,target).href;continue;
    }
    // Signed audio URLs may expire before the local cache. Re-resolve this ID only once.
    if(fromCache && [401,403,404,410].includes(response.status)){
      await response.body?.cancel();
      resolved.delete(id);
      fromCache=false;
      target=await resolveSong(id);
      remember(id,target);
      continue;
    }
    if(!response.ok){await response.body?.cancel();throw new MusicError('MEDIA_UNAVAILABLE','歌曲音频暂不可用，请换一首重试',response.status===416?416:502);}
    const type=response.headers.get('content-type')||'';
    if(!/^(audio\/|application\/octet-stream)/i.test(type)){await response.body?.cancel();throw new MusicError('MEDIA_UNAVAILABLE','音源未返回有效音频');}
    const output=new Headers({'Content-Type':type,'Cache-Control':'private, max-age=60','X-Content-Type-Options':'nosniff'});
    for(const name of ['accept-ranges','content-length','content-range'])if(response.headers.has(name))output.set(name,response.headers.get(name));
    return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers:output});
  }
  throw new MusicError('MEDIA_UNAVAILABLE','音频跳转次数过多或跳转无效');
}
export async function handleMusicRequest(request){
  try{
    const url=new URL(request.url);
    if(!['GET','HEAD'].includes(request.method))return json(405,{message:'Method not allowed'},{Allow:'GET, HEAD'});
    if(url.pathname==='/api/music/health')return json(200,await sourceHealth());
    if(url.pathname==='/api/music/lyrics'){
      const title=url.searchParams.get('title')||'';const artist=url.searchParams.get('artist')||'';
      return json(200,await fetchLyrics(title,artist,url.searchParams.get('id')||''));
    }
    if(url.pathname.startsWith('/api/music/cover/')){
      let target=await resolveCover(url.pathname.slice('/api/music/cover/'.length));
      for(let n=0;n<4;n++){
        if(!allowedCover(target))throw new MusicError('COVER_UNAVAILABLE','封面地址无效');
        const response=await timedFetch(target,{redirect:'manual',headers:{Referer:'https://www.kuwo.cn/'}});
        if([301,302,303,307,308].includes(response.status)){
          const location=response.headers.get('location');await response.body?.cancel();
          if(!location)break;target=new URL(location,target).href;continue;
        }
        if(!response.ok||!/^image\//i.test(response.headers.get('content-type')||'')){await response.body?.cancel();break;}
        return new Response(request.method==='HEAD'?null:response.body,{headers:{'Content-Type':response.headers.get('content-type'),'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
      }
      throw new MusicError('COVER_UNAVAILABLE','封面暂不可用');
    }
    if(url.pathname==='/api/music/track'){
      const track=await pickTrack(url.searchParams.get('library'),url.searchParams.get('exclude')||'');
      remember(track.id,track.url);
      return json(200,{...track,url:'/api/music/stream/'+track.id,cover:'/api/music/cover/'+track.id});
    }
    if(url.pathname.startsWith('/api/music/stream/'))return await stream(request,url.pathname.slice('/api/music/stream/'.length));
    return json(404,{message:'音乐接口不存在'});
  }catch(error){return json(error instanceof MusicError?error.status:502,{code:error.code||'SERVICE_ERROR',message:error instanceof MusicError?error.message:'音乐服务暂时不可用'});}
}
