(() => {
  'use strict';
  const libraries=window.MUSIC_CONFIG.libraries;
  const get=id=>document.getElementById(id);
  const launcher=get('musicLauncher'), card=get('musicCard'), tabs=get('musicTabs');
  const title=get('musicTitle'), artist=get('musicArtist'), status=get('musicStatus');
  const play=get('musicPlay'), next=get('musicNext'), mute=get('musicMute'), loop=get('musicLoop'), glow=get('musicGlow');
  const cover=get('musicCover'), lyrics=get('musicLyrics');
  const progress=get('musicProgress'), cur=get('musicCur'), dur=get('musicDur');
  const prev=get('musicPrev'),volume=get('musicVolume');
  const audio=new Audio(); audio.preload='metadata';
  try { volume.value=localStorage.getItem('blue-atlas-volume') || volume.value; } catch {}
  audio.volume=Number(volume.value)/100;
  const spectrum=get('musicSpectrum'),graph=spectrum.getContext('2d');
  const frequencies=new Uint8Array(1024);
  const gradient=graph.createLinearGradient(0,0,spectrum.width,0);
  gradient.addColorStop(0,'#7de3ff');gradient.addColorStop(.5,'#89aeff');gradient.addColorStop(1,'#bb9fff');
  function drawSpectrum(live){

    graph.clearRect(0,0,spectrum.width,spectrum.height);
    graph.strokeStyle=gradient;graph.lineWidth=5;graph.lineCap='round';
    graph.beginPath();
    for(let i=0;i<42;i++){
      const bin=Math.floor(2*Math.pow(240,i/42));
      const level=live?Math.pow(frequencies[bin]/255,2):.12+.20*Math.sin(i*.42)**2+.1*Math.sin(i*1.9);
      const half=1+level*29;
      graph.moveTo(5+i*10,33-half);graph.lineTo(5+i*10,33+half);
    }
    graph.stroke();
  }
  drawSpectrum(false);
  const aura=document.querySelector('.sunburst');
  const hero=document.getElementById('home');
  const launcherText=launcher.querySelector('span');
  const sendSpectrum=detail=>hero.dispatchEvent(new CustomEvent('music:meter',{detail}));
  const ambience=document.querySelector('.audio-ambience');
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let audioContext=null, analyser=null, samples=null, meterFrame=0, lastSample=0, energy=0, playing=false;
  const effectsAllowed=()=>playing&&!audio.paused&&!audio.ended&&!audio.error&&!document.hidden&&!reducedMotion.matches;
  const tickGlow=time=>{
    meterFrame=0;
    if(!effectsAllowed()||audioContext?.state!=='running'||(!glowEnabled&&card.hidden))return;
    const elapsed=time-lastSample;
    if(elapsed>=1000/30){
      analyser.getByteFrequencyData(frequencies);
      if(!card.hidden)drawSpectrum(true);
      analyser.getFloatTimeDomainData(samples);
      let sum=0;
      for(const sample of samples)sum+=sample*sample;
      const target=Math.max(0,Math.min(1,(Math.sqrt(sum/samples.length)-.02)*3.2));
      // Follow sustained energy, with a gentler fall after a loud passage.
      energy+=(target-energy)*(1-Math.exp(-Math.min(elapsed,100)/(target>energy?260:650)));
      if(glowEnabled){
        ambience.style.setProperty('--music-energy',energy.toFixed(3));
        aura.style.setProperty('--beat',energy.toFixed(3));
        sendSpectrum(frequencies);
      }
      lastSample=time;
    }
    meterFrame=requestAnimationFrame(tickGlow);
  };
  const syncGlow=()=>{
    const visible=glowEnabled&&effectsAllowed();
    if(!visible){aura.style.removeProperty('--beat');sendSpectrum(null);}
    card.classList.toggle('is-playing',playing);
    if(!playing||reducedMotion.matches)drawSpectrum(false);
    ambience.classList.toggle('is-active',visible);
    if(effectsAllowed()&&(glowEnabled||!card.hidden)&&analyser&&audioContext.state==='running'){
      if(!meterFrame){lastSample=performance.now();meterFrame=requestAnimationFrame(tickGlow);}
    }else{
      cancelAnimationFrame(meterFrame);meterFrame=0;
      // Keep the last brightness so the CSS fade starts at the displayed value.
    }
  };
  const prepareGlow=()=>{
    if(reducedMotion.matches&&!audioContext)return;
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    try{
      audioContext??=new Context();
      const connect=()=>{
        // Keep native playback intact if the browser won't start Web Audio.
        if(!analyser&&audioContext.state==='running'){
          const meter=audioContext.createAnalyser();
          meter.fftSize=2048;
          const source=audioContext.createMediaElementSource(audio);
          source.connect(meter);meter.connect(audioContext.destination);
          analyser=meter;samples=new Float32Array(meter.fftSize);
        }
        syncGlow();
      };
      if(audioContext.state==='running')connect();
      else audioContext.resume().then(connect).catch(()=>{});
    }catch{/* Playback does not require the visualizer. */}
  };
  const selections=libraries.map(()=>null);
  const previous=libraries.map(()=>[]);
  const historyKey='blue-atlas-music-history-v1';
  const savedHistory=(()=>{try{const value=JSON.parse(localStorage.getItem(historyKey)||'[]');return Array.isArray(value)?value:[];}catch{return [];}})();
  const history=libraries.map((_,index)=>Array.isArray(savedHistory[index])?savedHistory[index].filter(Boolean).slice(-10):[]);
  const randomLibrary=()=>{try{return crypto.getRandomValues(new Uint32Array(1))[0]%libraries.length;}catch{return Math.floor(Math.random()*libraries.length);}};
  const persistHistory=()=>{try{localStorage.setItem(historyKey,JSON.stringify(history));}catch{}};
  let active=randomLibrary(), controller=null, operation=0, loading=false, seeking=false, errorMessage='', autoplayNext=true, glowEnabled=true, lyricLines=[], lyricController=null, activeLyric=-1, coverUrl='';
  let notice='点击播放，随机选曲';
  const selected=()=>selections[active];
  const playbackNotice=()=>autoplayNext?'正在播放 · 随机漫游':'正在播放 · 单曲循环';
  const format=seconds=>Number.isFinite(seconds)&&seconds>=0?Math.floor(seconds/60)+':'+Math.floor(seconds%60).toString().padStart(2,'0'):'0:00';
  const renderProgress=()=>{
    const valid=Number.isFinite(audio.duration)&&audio.duration>0&&!!selected();
    progress.disabled=!valid||loading;
    if(!seeking)progress.value=valid?String(audio.currentTime/audio.duration*100):'0';
    const buffered=valid&&audio.buffered.length?Math.min(100,audio.buffered.end(audio.buffered.length-1)/audio.duration*100):0;
    progress.style.setProperty('--buffered',buffered+'%');
    progress.style.setProperty('--value',progress.value+'%');
    cur.textContent=format(audio.currentTime);dur.textContent=format(valid?audio.duration:0);
    renderLyrics();
  };
  const render=()=>{
    tabs.querySelectorAll('button').forEach((button,i)=>{button.classList.toggle('active',i===active);button.setAttribute('aria-pressed',String(i===active));});
    tabs.style.setProperty('--tab',active);
    get('musicLibName').textContent=['GOLDEN OLDIES','Y2K CLASSICS','MODERN POP'][active];
    title.textContent=selected()?.title||(loading?'正在选曲…':'随心听一首');
    title.title=title.textContent;
    artist.textContent=selected()?.artist||libraries[active].name;
    artist.title=artist.textContent;
    const image=selected()?.cover;
    if(image!==coverUrl){
      coverUrl=image;cover.style.backgroundImage='';cover.classList.remove('has-image');
      if(image){const thumbnail=new Image();thumbnail.onload=()=>{if(coverUrl!==image)return;cover.style.backgroundImage=`url("${image}")`;cover.classList.add('has-image');};thumbnail.src=image;}
    }
    status.textContent=errorMessage||notice;
    status.classList.toggle('is-error',!!errorMessage);
    card.setAttribute('aria-busy',String(loading));
    next.disabled=loading;play.disabled=loading;prev.disabled=loading||!previous[active].length;
    play.classList.toggle('is-paused',audio.paused);
    play.title=loading?'加载中':audio.paused?'播放':'暂停';
    play.setAttribute('aria-label',audio.paused?(errorMessage?'重试播放':'播放'):'暂停');
    launcher.classList.toggle('is-playing',playing);
    launcherText.textContent=playing&&selected()?selected().title:'音乐';
    launcher.title=selected()?`${selected().title} · ${selected().artist}`:'蓝屿电台';
    launcher.setAttribute('aria-label',card.hidden?'打开播放器':'收起播放器');
    loop.title=autoplayNext?'开启单曲循环':'关闭单曲循环';
    loop.classList.toggle('is-active',!autoplayNext);
    loop.setAttribute('aria-pressed',String(!autoplayNext));
    loop.setAttribute('aria-label',autoplayNext?'播完切歌已开启':'单曲循环已开启');
    glow.title=glowEnabled?'关闭音乐呼吸灯':'开启音乐呼吸灯';glow.classList.toggle('is-active',glowEnabled);glow.setAttribute('aria-pressed',String(glowEnabled));glow.setAttribute('aria-label',glowEnabled?'关闭音乐呼吸灯':'开启音乐呼吸灯');
    const silent=audio.muted||volume.value==='0';
    volume.style.setProperty('--value',silent?'0%':volume.value+'%');
    mute.title=silent?'取消静音':'静音';
    mute.setAttribute('aria-pressed',String(silent));mute.setAttribute('aria-label',mute.title);
    renderProgress();
  };
  const stopRequest=()=>{++operation;controller?.abort();controller=null;loading=false;};
  const clearAudio=()=>{audio.pause();audio.removeAttribute('src');audio.load();lyricController?.abort();lyricController=null;lyricLines=[];lyrics.innerHTML='<span>歌词将在播放后显示</span>';};
  const renderLyrics=(force=false)=>{
    if(!lyricLines.length||lyricLines[0].time===null)return;
    let index=-1;for(let i=0;i<lyricLines.length;i++){if(lyricLines[i].time<=audio.currentTime)index=i;else break;}
    if(index===activeLyric&&!force)return;activeLyric=index;
    const prior=lyrics.querySelector('.active');
    if(prior){prior.classList.remove('active');prior.tabIndex=-1;}
    const current=lyrics.children[index];
    if(current){current.classList.add('active');current.tabIndex=0;}
    const line=lyrics.querySelector('[data-lyric-index].active');
    if(line&&!card.hidden){
      const viewport=lyrics.getBoundingClientRect(),bounds=line.getBoundingClientRect();
      const top=lyrics.scrollTop+(bounds.top+bounds.height/2)-(viewport.top+lyrics.clientTop+lyrics.clientHeight/2);
      lyrics.scrollTo({top:Math.max(0,top),behavior:force||audio.seeking||reducedMotion.matches?'instant':'smooth'});
    }
  };
  async function loadLyrics(track,signal){
    activeLyric=-1;lyrics.textContent='歌词加载中…';
    try{
      const data=await window.MusicApiClient.lyrics(track.title,track.artist,signal,track.id);
      if(signal.aborted||selected()?.id!==track.id)return;
      lyricLines=Array.isArray(data.lines)?data.lines:[];
      lyrics.replaceChildren();
      if(lyricLines.length){for(const [i,line] of lyricLines.entries()){const span=document.createElement(Number.isFinite(line.time)?'button':'span');
        span.dataset.lyricIndex=i;span.textContent=line.text;
        if(span.tagName==='BUTTON'){
          span.type='button';span.tabIndex=-1;span.title='跳至 '+format(line.time);
          span.onclick=()=>{if(Number.isFinite(audio.duration)){audio.currentTime=line.time;renderLyrics(true);}};
        }
        lyrics.append(span);}}
      else lyrics.textContent='当前渠道暂无这首歌的歌词';
      lyrics.scrollTop=0;renderLyrics();
    }catch(error){if(!signal.aborted)lyrics.textContent='歌词暂不可用';}
  }
  const showPlaybackError=error=>{
    if(error?.name==='NotAllowedError'){notice='歌曲已就绪，点击播放继续';errorMessage='';}
    else if(error?.name!=='AbortError'){errorMessage='歌曲暂时无法播放，请点换一首重试';}
    render();
  };
  function setTrack(track){
    if(!reducedMotion.matches&&!card.hidden){
      card.querySelector('.now-playing').animate([{opacity:.1,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:390,easing:'ease-out'});
    }
    selections[active]=track;
    audio.src=track.url;
    notice='歌曲已就绪';errorMessage='';loading=false;
    lyricController=new AbortController();
    loadLyrics(track,lyricController.signal);
    render();
  }
  async function loadRandom(){
    stopRequest();
    const version=operation, index=active;
    const last=history[index].join(',');
    const former=selected();
    clearAudio();errorMessage='';loading=true;notice='连接星海音源…';
    controller=new AbortController();const request=controller;
    const timeout=setTimeout(()=>request.abort('timeout'),18000);
    render();
    try{
      const track=await window.MusicApiClient.track(libraries[index].id,last,request.signal);
      if(version!==operation)return;
      if(!track.url||!track.title||!track.id)throw new Error('音源返回的歌曲信息不完整');
      if(former && former.id!==track.id){
        previous[index].push(former);
        if(previous[index].length>12)previous[index].shift();
      }
      history[index]=[...history[index],track.id].slice(-10);persistHistory();
      setTrack(track);
      resume();
    }catch(error){
      if(version!==operation)return;
      errorMessage=request.signal.reason==='timeout'?'音源响应超时，点击播放重试':error.message||'音乐服务暂不可用';
      notice='点击播放重试';
    }finally{
      clearTimeout(timeout);
      if(version===operation){loading=false;controller=null;render();}
    }
  }
  async function resume(){
    if(!selected()||!audio.getAttribute('src'))return loadRandom();
    if(audio.error)audio.load();
    const version=operation;
    try{await audio.play();}catch(error){if(version===operation)showPlaybackError(error);}
  }
  function switchLibrary(index){
    if(index===active)return;
    const continuePlayback=loading||!audio.paused;
    stopRequest();clearAudio();active=index;errorMessage='';seeking=false;
    if(selected())setTrack(selected());
    else {notice='点击播放，随机选曲';render();}
    if(continuePlayback)resume();
  }
  libraries.forEach((library,index)=>{
    const button=document.createElement('button');button.type='button';
    button.textContent=['80–90 年代','00–10 年代','现代流行'][index];
    button.setAttribute('aria-label',library.name);
    button.addEventListener('click',()=>{if(loading||!audio.paused)prepareGlow();switchLibrary(index);});tabs.append(button);
  });
  const musicCardAction=get('musicCardAction'),closeButton=get('musicClose');
  const musicTriggers=[launcher,musicCardAction].filter(Boolean);
  let musicOpener=launcher;
  function open(trigger){
    musicOpener=trigger;card.hidden=false;syncGlow();
    musicTriggers.forEach(button=>button.setAttribute('aria-expanded','true'));
    render();closeButton.focus({preventScroll:true});requestAnimationFrame(()=>renderLyrics(true));
  }
  function close(restoreFocus=true){
    card.hidden=true;syncGlow();
    musicTriggers.forEach(button=>button.setAttribute('aria-expanded','false'));
    render();if(restoreFocus)(musicOpener.getClientRects().length?musicOpener:launcher).focus({preventScroll:true});
  }
  musicTriggers.forEach(button=>button.addEventListener('click',()=>card.hidden?open(button):close()));
  closeButton.addEventListener('click',()=>close());
  document.addEventListener('pointerdown',event=>{
    if(!card.hidden && !card.contains(event.target) && !musicTriggers.some(el=>el.contains(event.target)))close(false);
  });
  document.addEventListener('focusin',event=>{
    if(!card.hidden && !card.contains(event.target) && !musicTriggers.includes(event.target))close(false);
  });
  play.addEventListener('click',()=>{
    if(!audio.paused){audio.pause();render();}
    else {prepareGlow();resume();}
  });
  prev.addEventListener('click',()=>{
    const track=previous[active].pop();if(!track)return;
    prepareGlow();stopRequest();clearAudio();setTrack(track);resume();
  });
  next.addEventListener('click',()=>{prepareGlow();loadRandom();});
  glow.addEventListener('click',()=>{glowEnabled=!glowEnabled;if(glowEnabled&&!audio.paused)prepareGlow();syncGlow();render();});
  document.addEventListener('visibilitychange',syncGlow);
  reducedMotion.addEventListener('change',syncGlow);
  loop.addEventListener('click',()=>{autoplayNext=!autoplayNext;audio.loop=!autoplayNext;if(playing)notice=playbackNotice();render();});
  const setVolume=()=>{
    audio.muted=false;audio.volume=Number(volume.value)/100;
    try {localStorage.setItem('blue-atlas-volume',volume.value);} catch {}
    render();
  };
  volume.addEventListener('input',setVolume);
  mute.addEventListener('click',()=>{
    if(volume.value==='0'){volume.value='60';setVolume();}
    else {audio.muted=!audio.muted;render();}
  });
  // Only the current line is in the tab order; arrows navigate adjacent lines.
  lyrics.addEventListener('keydown',event=>{
    if(!['ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const line=event.key==='ArrowUp'?event.target.previousElementSibling:event.target.nextElementSibling;
    line?.focus();
  });
  card.querySelectorAll('button svg').forEach(svg=>svg.setAttribute('aria-hidden','true'));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!card.hidden&&!document.querySelector('dialog[open]'))close();});
  progress.addEventListener('pointerdown',()=>seeking=true);
  progress.addEventListener('input',()=>{seeking=true;progress.style.setProperty('--value',progress.value+'%');if(Number.isFinite(audio.duration))cur.textContent=format(Number(progress.value)/100*audio.duration);});
  const seek=()=>{if(Number.isFinite(audio.duration)&&audio.duration>0)audio.currentTime=Number(progress.value)/100*audio.duration;seeking=false;renderProgress();renderLyrics(true);};
  progress.addEventListener('change',seek);
  progress.addEventListener('pointerup',()=>seeking=false);
  progress.addEventListener('pointercancel',()=>{seeking=false;renderProgress();});
  progress.addEventListener('blur',()=>seeking=false);
  audio.addEventListener('timeupdate',renderProgress);
  audio.addEventListener('seeking',()=>renderLyrics(true));
  audio.addEventListener('seeked',()=>{renderProgress();renderLyrics(true);});
  new ResizeObserver(()=>{if(!card.hidden)renderLyrics(true);}).observe(lyrics);
  audio.addEventListener('progress',renderProgress);
  audio.addEventListener('canplay',renderProgress);
  audio.addEventListener('durationchange',renderProgress);
  audio.addEventListener('loadedmetadata',renderProgress);
  audio.addEventListener('play',()=>{errorMessage='';render();});
  audio.addEventListener('pause',()=>{playing=false;syncGlow();if(audio.paused&&audio.getAttribute('src')&&!loading&&!errorMessage)notice='已暂停';render();});
  audio.addEventListener('waiting',()=>{playing=false;syncGlow();if(!audio.paused){notice='正在缓冲…';render();}});
  audio.addEventListener('playing',()=>{playing=true;syncGlow();notice=playbackNotice();render();});
  audio.addEventListener('ended',()=>{playing=false;syncGlow();if(autoplayNext)loadRandom();else{audio.currentTime=0;audio.play().catch(showPlaybackError);}});
  audio.addEventListener('error',()=>{
    playing=false;syncGlow();
    if(!audio.getAttribute('src')||!audio.error)return;
    // Do not recursively skip on failure: a dead source must never create a request loop.
    errorMessage='音频读取失败，请点换一首重试';loading=false;render();
  });
  launcher.hidden=false;render();
})();
