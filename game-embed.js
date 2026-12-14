(() => {
  const modal=document.getElementById('gameModal');
  const canvas=document.getElementById('arcadeCanvas');
  const hint=document.getElementById('arcadeHint');
  const stage=document.getElementById('arcadeStage');
  const play=document.getElementById('arcadePlay');
  if(!modal||!canvas)return;
  const ctx=canvas.getContext('2d');
  const W=canvas.width,H=canvas.height,cell=18;
  const directions={ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1},ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0}};
  const touch=matchMedia('(any-pointer: coarse)');
  let game='snake',running=false,finished=false,raf=0,last=0,elapsed=0,score=0,keys={},snake,food,dir,nextDir,paddle,ball,bricks;
  const resetSnake=()=>{snake=[{x:9,y:8},{x:8,y:8},{x:7,y:8}];food={x:25,y:10};dir={x:1,y:0};nextDir=dir;score=0;};
  const resetBreakout=()=>{paddle={x:270,y:326,w:100,h:10};ball={x:320,y:245,vx:3.2,vy:-3.4,r:6};score=0;bricks=[];for(let row=0;row<4;row++)for(let col=0;col<10;col++)bricks.push({x:58+col*54,y:55+row*25,w:44,h:14,alive:true,color:['#6ee7ff','#82a7ff','#a78bfa','#f0a5c8'][row]});};
  const start=()=>{
    if(finished)select(game);
    running=true;play.textContent='暂停';hint.textContent='游戏进行中';
    last=0;elapsed=0;raf=requestAnimationFrame(loop);
  };
  const stop=()=>{running=false;keys={};cancelAnimationFrame(raf);};
  const pause=()=>{stop();play.textContent='继续';hint.textContent='已暂停';};
  const finish=(status)=>{stop();finished=true;play.textContent='重玩';hint.textContent=`${status} · 得分 ${score}`;};
  const drawFrame=()=>{ctx.fillStyle='#07101f';ctx.fillRect(0,0,W,H);ctx.strokeStyle='rgba(113,161,255,.13)';for(let x=0;x<W;x+=cell){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<H;y+=cell){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()};ctx.fillStyle='#bed7ff';ctx.font='14px monospace';ctx.fillText(`SCORE ${String(score).padStart(4,'0')}`,20,28);};
  const drawSnake=()=>{drawFrame();ctx.fillStyle='#ffcf65';ctx.fillRect(food.x*cell,food.y*cell,cell-2,cell-2);snake.forEach((part,i)=>{ctx.fillStyle=i?'#4e9aff':'#a9f5ff';ctx.fillRect(part.x*cell,part.y*cell,cell-2,cell-2)});};
  const stepSnake=()=>{dir=nextDir;const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};if(head.x<0||head.y<1||head.x>=Math.floor(W/cell)||head.y>=Math.floor(H/cell)||snake.some(part=>part.x===head.x&&part.y===head.y)){stop();hint.textContent=`游戏结束 · 得分 ${score} · 按 Enter 重来`;return;}snake.unshift(head);if(head.x===food.x&&head.y===food.y){score+=10;do{food={x:Math.floor(Math.random()*34),y:Math.floor(Math.random()*18)+2}}while(snake.some(part=>part.x===food.x&&part.y===food.y));}else snake.pop();};
  const drawBreakout=()=>{drawFrame();bricks.forEach(b=>{if(b.alive){ctx.fillStyle=b.color;ctx.fillRect(b.x,b.y,b.w,b.h)}});ctx.fillStyle='#9fe9ff';ctx.fillRect(paddle.x,paddle.y,paddle.w,paddle.h);ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r,0,Math.PI*2);ctx.fillStyle='#ffcf65';ctx.fill();};
  const stepBreakout=()=>{if(keys.ArrowLeft)paddle.x-=7;if(keys.ArrowRight)paddle.x+=7;paddle.x=Math.max(12,Math.min(W-paddle.w-12,paddle.x));ball.x+=ball.vx;ball.y+=ball.vy;if(ball.x<ball.r||ball.x>W-ball.r)ball.vx*=-1;if(ball.y<40)ball.vy=Math.abs(ball.vy);if(ball.y+ball.r>paddle.y&&ball.x>paddle.x&&ball.x<paddle.x+paddle.w&&ball.vy>0){ball.vy=-Math.abs(ball.vy);ball.vx+=(ball.x-(paddle.x+paddle.w/2))/30}for(const b of bricks){if(b.alive&&ball.x>b.x&&ball.x<b.x+b.w&&ball.y>b.y&&ball.y<b.y+b.h){b.alive=false;ball.vy*=-1;score+=10;break}}if(ball.y>H+20){stop();hint.textContent=`游戏结束 · 得分 ${score} · 按 Enter 重来`}if(bricks.every(b=>!b.alive)){stop();hint.textContent=`通关 · 得分 ${score} · 按 Enter 再玩`}};
  const loop=(time)=>{
    if(!running)return;
    if(last)elapsed+=Math.min(time-last,50);
    last=time;
    const interval=game==='snake'?125:1000/60;
    while(elapsed>=interval&&running){
      elapsed-=interval;
      game==='snake'?stepSnake():stepBreakout();
      if(!running&&!finished)finish(game==='breakout'&&bricks.every(b=>!b.alive)?'通关':'游戏结束');
    }
    game==='snake'?drawSnake():drawBreakout();
    if(running)raf=requestAnimationFrame(loop);
  };
  const select=(name)=>{
    stop();game=name;finished=false;stage.dataset.game=name;
    name==='snake'?resetSnake():resetBreakout();play.textContent='开始';hint.textContent='准备就绪';
    gameTabs.forEach(button=>{
      const active=button.dataset.arcadeGame===name;
      button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    });
    name==='snake'?drawSnake():drawBreakout();
  };
  const gameTabs=[...document.querySelectorAll('[data-arcade-game]')];gameTabs.forEach(btn=>btn.addEventListener('click',()=>select(btn.dataset.arcadeGame)));
  const move=(key)=>{
    if(!running)return;
    keys[key]=true;
    const proposed=directions[key];
    if(game==='snake'&&(proposed.x!==-dir.x||proposed.y!==-dir.y))nextDir=proposed;
  };
  const togglePlay=()=>{if(running)pause();else start();};
  play.addEventListener('click',()=>{togglePlay();if(running&&!touch.matches)canvas.focus({preventScroll:true});});
  canvas.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.repeat){event.preventDefault();togglePlay();}
    if(running&&Object.hasOwn(directions,event.key)){event.preventDefault();move(event.key);}
  });
  canvas.addEventListener('blur',()=>{keys={};});
  document.addEventListener('keyup',event=>{delete keys[event.key];});
  stage.querySelectorAll('[data-direction]').forEach(button=>{
    const key=button.dataset.direction;
    button.addEventListener('pointerdown',event=>{button.setPointerCapture(event.pointerId);move(key);});
    ['pointerup','pointercancel','lostpointercapture'].forEach(type=>button.addEventListener(type,()=>{delete keys[key];}));
    button.addEventListener('click',event=>{
      if(event.detail!==0||!running)return;
      move(key);
      if(game==='breakout')stepBreakout();
      delete keys[key];
    });
  });
  modal.addEventListener('site:dialog-open',()=>select(game));
  modal.addEventListener('close',stop);
  modal.addEventListener('cancel',event=>{if(running){event.preventDefault();pause();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause();});
})();
