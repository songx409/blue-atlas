import {handleMusicRequest} from './music-api.mjs';
export default {
  async fetch(request,env){
    if(new URL(request.url).pathname.startsWith('/api/music/'))return handleMusicRequest(request);
    return env.ASSETS.fetch(request);
  }
};
