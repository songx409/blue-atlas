// Project a cylindrical storm map onto a tilted hemisphere. The camera is fixed,
// so only the longitude offset of each cloud band changes from frame to frame.
(() => {
  const hero = document.querySelector('.hero');
  const art = hero.querySelector('.hero-art');
  const system = hero.querySelector('.planet-system');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = hero.querySelector('.motion-toggle');
  const index = hero.querySelector('.world-index');
  const worlds = [
    {name:'ATLAS', label:'蓝屿星', angle:-23, tilt:.205, period:29},
    {name:'EMBER', label:'余烬星', angle:18, tilt:.38, period:25},
    {name:'TIDE', label:'潮汐星', angle:23, tilt:.27, period:33}
  ];
  const planets = [hero.querySelector('.planet'), ...document.querySelector('#otherWorlds').content.children];
  const tau = Math.PI*2;
  let selected = 0, current = 0, visible = false, paused = reduced.matches;
  let frame, last = 0, time = 0, renderer, loading;
  let x = 0, y = 0, tx = 0, ty = 0, startX = null, drag = 0, offset = 0;

  function project(map, canvas, world, size) {
    const width = map.naturalWidth, height = map.naturalHeight;
    // Duplicate each row to avoid a wrap/branch at the moving seam per pixel.
    const source = document.createElement('canvas');
    source.width = width*2; source.height = height;
    const input = source.getContext('2d');
    input.drawImage(map,0,0); input.drawImage(map,width,0);
    const texels = new Uint32Array(input.getImageData(0,0,width*2,height).data.buffer);
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d', {alpha:false});
    const pixels = context.createImageData(size,size);
    const colors = new Uint32Array(pixels.data.buffer);
    const longitude = new Uint16Array(colors.length);
    const latitude = new Uint16Array(colors.length);
    const rows = new Uint32Array(height);
    const angle = world.angle*tau/360, cos = Math.cos(angle), sin = Math.sin(angle);
    const pitch = Math.sqrt(1-world.tilt**2);
    for (let row=0, i=0; row<size; row++) {
      const v = (row+.5)*2/size-1;
      for (let column=0; column<size; column++, i++) {
        const u = (column+.5)*2/size-1;
        const z = Math.sqrt(Math.max(0,1-u*u-v*v));
        const a = u*cos + v*sin, b = v*cos - u*sin;
        const lat = b*pitch - z*world.tilt;
        const lon = Math.atan2(a, z*pitch + b*world.tilt);
        latitude[i] = Math.min(height-1,Math.max(0, Math.floor((lat+1)*height/2)));
        longitude[i] = Math.floor(width*(.5+lon/tau)) % width;
      }
    }
    return (seconds, turns) => {
      for (let row=0; row<height; row++) {
        const band = row/height;
        const wind = .009*Math.sin(band*20 + seconds*.53) + .003*Math.sin(band*59 - seconds*.74);
        const phase = wind - seconds/world.period - turns;
        rows[row] = row*width*2 + Math.floor(width*(phase-Math.floor(phase)));
      }
      for (let i=0; i<colors.length; i++) colors[i] = texels[rows[latitude[i]] + longitude[i]];
      context.putImageData(pixels,0,0);
    };
  }

  // Keep the still poster in place until the texture and its separate lighting
  // layer have decoded. Reuse the last frame during a transition, not its buffers.
  // Some embedded browsers reject decode() even when the image loaded.
  async function decodeImage(image) {
    if (!image.complete) await new Promise((resolve, reject) => {
      image.addEventListener('load', resolve, {once:true});
      image.addEventListener('error', reject, {once:true});
    });
    if (!image.naturalWidth) throw new Error('Missing planet image');
    await image.decode?.().catch(() => {});
  }

  async function loadSurface() {
    if (!visible || paused || document.hidden || renderer || loading === current) return;
    const id = current;
    loading = id;
    const planet = planets[id], surface = planet.querySelector('.surface');
    try {
      const map = new Image();
      map.src = planet.querySelector('template').content.firstElementChild.getAttribute('src');
      await Promise.all([decodeImage(map),decodeImage(surface.querySelector('img'))]);
      if (id !== current || paused || !visible) return;
      const canvas = surface.querySelector('canvas') || document.createElement('canvas');
      const size = Math.min(736, Math.ceil(art.clientWidth*Math.max(1.3, devicePixelRatio)));
      renderer = project(map,canvas,worlds[id],size);
      renderer(time,offset);
      surface.prepend(canvas);
      surface.classList.add('ready');
    } catch {
      surface.classList.remove('ready');
    } finally {
      if (loading === id) loading = null;
    }
  }

  let rotationTimer;
  function scheduleRotation() {
    clearTimeout(rotationTimer);
    if (!visible || paused || document.hidden) return;
    rotationTimer = setTimeout(() => {
      if (startX !== null || document.querySelector('dialog[open]')) scheduleRotation();
      else switchWorld(1);
    }, 10000);
  }

  async function switchWorld(direction) {
    scheduleRotation();
    selected = (selected + direction + worlds.length) % worlds.length;
    const next = planets[selected];
    if (!next.isConnected) hero.querySelector('.planet-layer').prepend(next);
    const poster = next.querySelector('.poster');
    try { await decodeImage(poster); } catch {
      if (next === planets[selected]) selected = current;
      return;
    }
    if (next !== planets[selected] || selected === current) return;
    current = selected;
    renderer = null;
    offset = 0;
    planets.forEach(planet => planet.classList.toggle('current', planet === next));
    hero.dataset.world = current;
    hero.querySelector('.map-label span').textContent = worlds[current].name;
    index.querySelector('strong').textContent = `0${current + 1}`;
    index.querySelector('.sr-only').textContent = worlds[current].label;
    index.style.setProperty('--step', `${current * 100}%`);
    dust.clearRect(0,0,dustCanvas.width,dustCanvas.height);
    loadSurface();
  }
  hero.querySelectorAll('.world-switch button:not(.motion-toggle)').forEach((button, i) => {
    button.addEventListener('click', () => switchWorld(i ? 1 : -1));
    button.addEventListener('keydown', event => {
      if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      switchWorld(event.key === 'ArrowRight' ? 1 : -1);
    });
  });
  art.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    startX = event.clientX;
    art.setPointerCapture(event.pointerId);
  });
  art.addEventListener('pointermove', event => {
    if (startX !== null && event.isPrimary) drag = (event.clientX-startX)/(art.clientWidth*Math.PI);
  });
  art.addEventListener('pointerup', event => {
    if (!event.isPrimary || startX === null) return;
    const dx = event.clientX - startX;
    if (Math.abs(dx) > 36) switchWorld(dx < 0 ? 1 : -1);
    startX = null;
    drag = 0;
  });
  art.addEventListener('pointercancel', () => { startX = null; drag = 0; });
  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    tx = (event.clientX / innerWidth - .5) * 35;
    ty = (event.clientY / innerHeight - .5) * 28;
  });
  hero.addEventListener('pointerleave', () => {tx = ty = 0;});

  const stars = hero.querySelector('.starlight');
  const ctx = stars.getContext('2d');
  const dustCanvas = hero.querySelector('.ring-dust');
  const dust = dustCanvas.getContext('2d');
  const moons = [system.querySelector('.near'),system.querySelector('.far')];
  const sparks = Array.from({length:60}, () => ({x:Math.random(),y:Math.random(),size:Math.random()**3 * 1.8+.5,phase:Math.random()*tau}));
  const particles = Array.from({length:640}, (_,i) => ({
    orbit: i<5 ? 1.38+i*.109 : 1.14+Math.random()*.66,
    phase:i<5 ? i*1.26+.6 : Math.random()*tau,
    size:i<5 ? 2.5 : .5+Math.random()*1.4
  }));
  // Reuse one glow sprite instead of applying a blur for every orbiting speck.
  const spark = document.createElement('canvas');
  spark.width = spark.height = 64;
  const pen = spark.getContext('2d');
  const glow = pen.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'white');glow.addColorStop(.08,'#e7ffff');
  glow.addColorStop(.20,'#8ecbffac');glow.addColorStop(1,'#4c82ff00');
  pen.fillStyle = glow;pen.fillRect(0,0,64,64);
  let w, h, diameter;
  const resize = new ResizeObserver(() => {
    w = stars.clientWidth; h = stars.clientHeight;
    const dpr = Math.min(1.5,devicePixelRatio);
    stars.width = w*dpr; stars.height = h*dpr;
    ctx.scale(dpr,dpr);
    if (diameter === art.clientWidth) return;
    diameter = art.clientWidth;
    dustCanvas.width = diameter*2.25*dpr; dustCanvas.height = diameter*1.21*dpr;
    renderer = null;
    loadSurface();
  });
  resize.observe(hero);
  resize.observe(art);

  // The player shares its analyser bins with the visible orbit. No separate
  // animation loop or fabricated beat when playback is paused.
  let bands = null;
  hero.addEventListener('music:meter', event => { bands = event.detail; });
  function drawCorona(radius) {
    if(!bands) return;
    dust.lineWidth = Math.max(1,radius*.0055);
    dust.strokeStyle = ['#a0d9ff','#ffd7b1','#95ffed'][current];
    dust.lineCap = 'round';
    dust.globalAlpha = .65;
    dust.beginPath();
    for(let i=0; i<180; i++) {
      const angle=i*tau/180;
      const bin=Math.round(2 * Math.pow(135, Math.abs(Math.sin(angle+.45))));
      const intensity=(bands[bin]/255)**2;
      const start=radius*1.035, end=start+radius*(.003+intensity*.092);
      const x=Math.cos(angle), y=Math.sin(angle);
      dust.moveTo(x*start, y*start);dust.lineTo(x*end, y*end);
    }
    dust.stroke();
  }
  function paintOrbits(t) {
    const world = worlds[current];
    const r = dustCanvas.width/4.5;
    dust.clearRect(0,0,dustCanvas.width,dustCanvas.height);
    dust.save();
    dust.translate(dustCanvas.width/2, dustCanvas.height/2);
    dust.rotate(world.angle*tau/360);
    dust.fillStyle = '#e4f6ff';
    for (let i=0; i<particles.length; i++) {
      const {orbit, phase, size} = particles[i];
      const a = phase+t*.86/(orbit**1.5);
      const u = Math.cos(a)*orbit, v = Math.sin(a)*orbit*world.tilt;
      // Occult the rear half of the orbit where it passes behind the globe.
      if (v<0 && u*u+v*v<1) continue;
      const k = current === 1 ? .48 : 1;
      dust.globalAlpha = k*(v<0 ? .38 : .86);
      if (i<5) {
        const radius = Math.max(10,r*.075);
        dust.drawImage(spark,u*r-radius,v*r-radius,radius*2,radius*2);
        dust.beginPath();
        dust.ellipse(0,0,r*orbit,r*orbit*world.tilt,0,a-.085,a);
        dust.strokeStyle = '#b3eaff9e';dust.lineWidth = 1.5;dust.stroke();
      } else {
        dust.fillRect(u*r,v*r,size,size);
      }
    }
    drawCorona(r);
    dust.restore();
    // Two independent inclined orbits, with depth-dependent scale.
    moons.forEach((moon,i) => {
      const a = i ? 2.35 - t*.155 : -.91+t*.19;
      const dx = Math.cos(a)*(i ? .58 : .66), dy = Math.sin(a)*(i ? .60 : .59);
      const left = dx + (i ? .46 : -.49);
      const top = dy + (i ? -.485 : .46);
      moon.style.transform = `translate3d(${left*diameter}px,${top*diameter}px,0) scale(${.92+.22*Math.sin(a)})`;
    });
  }

  function paintSky(t) {
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = '#e1eeff';
    for (const s of sparks) {
      ctx.globalAlpha = .5 + .45*Math.sin(t*.0016+s.phase);
      const px = w*s.x+x*.3, py = h*s.y+y*.3, r = s.size;
      ctx.fillRect(px-r/2,py-r/2,r,r);
      if (r>1.7) {
        ctx.globalAlpha *= .47;
        ctx.fillRect(px-.45,py-r*2,.9,r*4);
        ctx.fillRect(px-r*2,py-.45,r*4,.9);
      }
    }
    const k = (t % 8600) / 1550;
    if (k < 1) {
      const px = w*(.6-k*.24), py = h*(.05+k*.25);
      ctx.globalAlpha = Math.sin(k*Math.PI)*.72;
      const tail = ctx.createLinearGradient(px,py,px+130,py-68);
      tail.addColorStop(0,'#e9f4ff');tail.addColorStop(1,'#81aaff00');
      ctx.strokeStyle=tail;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+130,py-68);ctx.stroke();
    }
  }
  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (!w || now-last < 16) return;
    time += Math.min(.075,(now-last)*.001);
    last = now;
    if (Math.abs(tx-x)+Math.abs(ty-y) > .05) {
      x += (tx-x)*.08; y += (ty-y)*.08;
      system.style.setProperty('--px', `${x}px`);
      system.style.setProperty('--py', `${y}px`);
    }
    offset += (drag-offset)*.18;
    renderer?.(time,offset);
    paintOrbits(time);
    paintSky(time*1000);
  }
  function sync() {
    cancelAnimationFrame(frame);
    scheduleRotation();
    const active = visible && !document.hidden && !paused;
    hero.classList.toggle('motion-paused', !active);
    toggle.title = paused ? '播放星球动画' : '暂停星球动画';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.querySelector('path').setAttribute('d',paused ? 'M7 5 18 12 7 19Z' : 'M8 5v14M16 5v14');
    if (active) {
      last = performance.now();
      loadSurface();
      frame = requestAnimationFrame(paint);
    }
  }
  toggle.addEventListener('click', () => {paused = !paused; sync();});
  new IntersectionObserver(([entry]) => {visible = entry.isIntersecting;sync();}).observe(hero);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',() => {paused = reduced.matches;sync();});
  window.addEventListener('online', loadSurface);
  window.addEventListener('pageshow', sync);
  sync();
})();
