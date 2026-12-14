window.MusicApiClient=Object.freeze({
  async request(path,signal){
    let response;
    try{response=await fetch(window.MUSIC_CONFIG.apiBase+path,{signal});}
    catch(error){if(signal?.aborted)throw error;throw new Error('音乐接口连接失败，请稍后重试');}
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('音乐接口未部署，请使用包含音乐边缘函数的部署包');
    let data;try{data=await response.json();}catch{throw new Error('音乐接口返回了无效数据');}
    if(!response.ok)throw new Error(data.message||'音乐服务暂时不可用');return data;
  },
  track(library,exclude,signal){return this.request('/track?'+new URLSearchParams({library,exclude:exclude||''}),signal);},
  lyrics(title,artist,signal,id=''){return this.request('/lyrics?'+new URLSearchParams({title,artist:artist||'',id}),signal);}
});
