// Canvas-only alternatives for browsers without a working WebGL 2 context.
window.playArcadeLite = function (screen, game, signal) {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  screen.append(canvas);
  canvas.focus();
  const c = canvas.getContext('2d');
  const ink = game === 'ink', flight = game === 'qingyun';
  const hint = ink ? '拖动涂色 · 30 秒内胜过橙队' : flight ? '移动收集 20 道灵气' : '避开陨石 · 坚持 30 秒';
  canvas.setAttribute('aria-label', `轻量版 · ${hint}`);
  const keys = new Set(), objects = [], tiles = new Int8Array(24*18);
  let w, h, x, y, target, time = 0, last, frame, score = 0, result = '', running = false;
  const rand = (a,b) => a + Math.random()*(b-a);
  function resize() {
    const scale = Math.min(2, devicePixelRatio);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w*scale; canvas.height = h*scale;
    c.scale(scale,scale);
    x = w/2; y = h*.72;
    objects.length = 0;
    for (let i=0;i<16;i++) objects.push({x:rand(16,w-16),y:-i*h/10,r:rand(9,18)});
  }
  resize();
  window.addEventListener('resize',resize,{signal});
  function aim(e) {
    const box = canvas.getBoundingClientRect();
    target = [e.clientX-box.left,e.clientY-box.top];
  }
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    running = true;
    aim(e);
  },{signal});
  canvas.addEventListener('pointermove', e => { if (running) aim(e); },{signal});
  canvas.addEventListener('keydown', e => {
    if (!/^Arrow|^Space$/.test(e.code)) return;
    e.preventDefault();
    keys.add(e.code); running = true; target = null;
  },{signal});
  canvas.addEventListener('keyup', e => keys.delete(e.code),{signal});
  canvas.addEventListener('blur', () => keys.clear(),{signal});
  function dot(px,py,r,color) {
    c.fillStyle=color; c.beginPath(); c.arc(px,py,r,0,Math.PI*2); c.fill();
  }
  function text(str,py,size=15) {
    c.textAlign='center'; c.fillStyle='white'; c.font=`600 ${size}px system-ui`;
    c.fillText(str,w/2,py,w-20);
  }
  function paint(px,py,team) {
    const col = Math.floor(px*24/w), row = Math.floor((py-48)*18/(h-48));
    for(let i=0;i<tiles.length;i++) if(Math.hypot(i%24-col,Math.floor(i/24)-row)<1.5) tiles[i]=team;
  }
  function loop(now) {
    const dt = running ? Math.min((now-last)/1000,.05) : 0;
    time+=dt; last=now;
    const bg=c.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,flight?'#15508a':'#080f28'); bg.addColorStop(1,flight?'#65aec4':'#242451');
    c.fillStyle=bg; c.fillRect(0,0,w,h);
    for(let i=0;i<90;i++) dot((i*137)%w,(i*67+time*55)%h,1,'#ffffff88');
    if(target) {
      x+=(target[0]-x)*dt*14; y+=(target[1]-y)*dt*14;
    } else {
      x+=dt*370*(keys.has('ArrowRight')-keys.has('ArrowLeft'));
      y+=dt*370*(keys.has('ArrowDown')-keys.has('ArrowUp'));
    }
    x=Math.max(14,Math.min(w-14,x)); y=Math.max(60,Math.min(h-14,y));
    if (ink) {
      const bx=w*(.5+.46*Math.sin(time*1.6)), by=48+(h-48)*(.5+.47*Math.cos(time*1.1));
      if(running) { paint(bx,by,-1); paint(x,y,1); }
      let blue=0, orange=0;
      tiles.forEach((v,i)=>{
        c.fillStyle=v===1?'#128ddf':v===-1?'#ee712b':'#343760';
        c.fillRect(i%24*w/24,48+Math.floor(i/24)*(h-48)/18,w/24-1,(h-48)/18-1);
        if(v===1) blue++; if(v===-1) orange++;
      });
      dot(bx,by,11,'#ffd397'); dot(x,y,11,'#b4ffff');
      score=`蓝 ${blue}  :  ${orange} 橙`;
      if(time>=30) result=blue>orange?'蓝队获胜':blue===orange?'平局':'橙队获胜';
    } else {
      for(const o of objects) {
        o.y+=dt*(flight?135:145+time*6);
        const hit = Math.hypot(x-o.x,y-o.y)<o.r+9;
        if(hit && !flight) result='撞上陨石';
        if(hit && flight) score++;
        if(o.y>h+20 || hit) {o.y=-25; o.x=rand(16,w-16);}
        dot(o.x,o.y,o.r,flight?'#b8ffff66':'#bc6866');
        dot(o.x-2,o.y-2,o.r*.56,flight?'#fffbd9':'#ffb67e');
      }
      c.fillStyle='#c9ffff'; c.beginPath();c.moveTo(x,y-20);c.lineTo(x+14,y+14);c.lineTo(x,y+8);c.lineTo(x-14,y+14);c.fill();
      if(flight && score>=20) result='灵气集齐';
      if(!flight && !result && time>=30) result='穿越成功';
    }
    c.fillStyle='#071128df'; c.fillRect(0,0,w,48);
    text(`轻量版  ·  ${flight?`灵气 ${score} / 20`:ink?score:'星际穿越'}  ·  ${Math.max(0,Math.ceil(30-time))} s`,30);
    if(time>=30 && !result) result='时间到';
    if(!running || result) {
      c.fillStyle='#050920b8';c.fillRect(0,h/2-60,w,120);
      text(result || hint,h/2,21);text(result?'点击顶部「重开」再试一次':'点击开始 · 触屏、鼠标或方向键控制',h/2+32);
    }
    if(!result) frame=requestAnimationFrame(loop);
  }
  signal.addEventListener('abort',()=>cancelAnimationFrame(frame));
  frame=requestAnimationFrame(loop);
};
