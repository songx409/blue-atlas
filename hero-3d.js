(() => {
  'use strict';
  const canvas = document.getElementById('atlasGlobe');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const stage = canvas.parentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, radius = 0, dpr = 1;
  let frame = 0, lastPaint = -Infinity, visible = true;
  let rotation = 0, previousTime = 0, pointerX = 0, pointerY = 0;
  let smoothX = 0, smoothY = 0;
  
  // 粒子系统 - 高级光晕效果
  const particles = [];
  class Particle {
    constructor() {
      this.angle = Math.random() * Math.PI * 2;
      this.radius = Math.random() * 0.8 + 0.2;
      this.speed = Math.random() * 0.015 + 0.005;
      this.opacity = Math.random() * 0.6 + 0.2;
      this.size = Math.random() * 2 + 0.5;
      this.rotationSpeed = (Math.random() - 0.5) * 0.02;
    }
    
    update() {
      this.angle += this.speed;
      this.opacity = Math.max(0, this.opacity - 0.001);
      if (this.opacity <= 0) return true; // 标记删除
      return false;
    }
  }
  
  // 初始化粒子
  const initParticles = () => {
    for (let i = 0; i < 8; i++) {
      particles.push(new Particle());
    }
  };
  initParticles();
  
  const tiles = [];
  const random = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const point = (latitude, longitude) => [Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude), Math.cos(latitude) * Math.cos(longitude)];
  const rows = 72, columns = 144; // 增加细节
  
  for (let row = 1; row < rows - 1; row++) {
    const lat = (row / rows - .5) * Math.PI;
    for (let col = 0; col < columns; col++) {
      const lon = col / columns * Math.PI * 2;
      const halfLat = Math.PI / rows * .5;
      const halfLon = Math.PI * 2 / columns * .5;
      tiles.push({
        center: point(lat, lon),
        corners: [point(lat - halfLat, lon - halfLon), point(lat - halfLat, lon + halfLon), point(lat + halfLat, lon + halfLon), point(lat + halfLat, lon - halfLon)],
        tone: random(row * 213 + col),
        light: random(row * 919 + col * 17),
        cluster: Math.sin(lon * 5 + lat * 8) * Math.cos(lat * 10 - lon * 3),
        glow: Math.sin(lon * 3 + lat * 5) * 0.5 + 0.5
      });
    }
  }
  
  const resize = () => {
    width = Math.max(1, stage.clientWidth); 
    height = Math.max(1, stage.clientHeight);
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr); 
    canvas.height = Math.round(height * dpr);
    radius = Math.min(width * .38, height * .43);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastPaint = -Infinity;
    if (motion.matches || !visible || document.hidden) paint(performance.now());
  };
  
  const drawGlowEffect = (cx, cy, time) => {
    // 多层渐进式光晕
    const glowLayers = [
      { scale: 1.8, alpha: 0.08, blur: 40 },
      { scale: 1.5, alpha: 0.12, blur: 25 },
      { scale: 1.25, alpha: 0.15, blur: 12 }
    ];
    
    glowLayers.forEach(layer => {
      const gradient = ctx.createRadialGradient(cx, cy, radius * 0.5, cx, cy, radius * layer.scale);
      const baseColor = 60 + Math.sin(time * 0.001) * 15;
      gradient.addColorStop(0, `rgba(${baseColor},150,220,${layer.alpha})`);
      gradient.addColorStop(0.5, `rgba(40,100,200,${layer.alpha * 0.5})`);
      gradient.addColorStop(1, `rgba(20,50,120,0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * layer.scale, 0, Math.PI * 2);
      ctx.fill();
    });
  };
  
  const drawParticles = (cx, cy) => {
    particles.forEach((p, idx) => {
      const x = cx + Math.cos(p.angle) * radius * p.radius * 1.3;
      const y = cy + Math.sin(p.angle) * radius * p.radius * 1.3;
      
      ctx.save();
      ctx.globalAlpha = p.opacity * 0.7;
      ctx.shadowColor = '#6fb8ff';
      ctx.shadowBlur = p.size * 3;
      ctx.fillStyle = '#8fd4ff';
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    
    // 更新粒子
    particles.forEach((p, idx) => {
      if (p.update()) {
        particles.splice(idx, 1);
      }
    });
    
    // 随机生成新粒子，保持恒定数量
    if (particles.length < 6 && Math.random() > 0.7) {
      particles.push(new Particle());
    }
  };
  
  const paint = time => {
    const delta = previousTime ? Math.min((time - previousTime) / 1000, .1) : 0;
    previousTime = time;
    if (!motion.matches) rotation += delta * .045;
    smoothX += (pointerX - smoothX) * .045;
    smoothY += (pointerY - smoothY) * .045;
    const scroll = motion.matches ? 0 : Math.min(scrollY / Math.max(innerHeight, 1), 1.5);
    const angle = rotation + .38 + smoothX * .07 + scroll * .32;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const tilt = -.24 + smoothY * .04;
    const st = Math.sin(tilt), ct = Math.cos(tilt);
    const cx = width * .51, cy = height * .49;
    const project = p => {
      const x = p[0] * cos + p[2] * sin;
      const z = p[2] * cos - p[0] * sin;
      return [x * ct - p[1] * st, x * st + p[1] * ct, z];
    };
    
    ctx.clearRect(0, 0, width, height);
    
    // 背景环境光晕 - 超级蓝色氛围
    const bgGradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height));
    bgGradient.addColorStop(0, 'rgba(15,35,80,0.15)');
    bgGradient.addColorStop(0.3, 'rgba(10,25,60,0.08)');
    bgGradient.addColorStop(1, 'rgba(5,10,25,0)');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);
    
    // 主光晕效果
    drawGlowEffect(cx, cy, time);
    
    // 背景星光
    for (let n = 0; n < 64; n++) {
      const x = random(n + 600) * width, y = random(n + 800) * height;
      if (Math.hypot(x - cx, y - cy) < radius * 1.05) continue;
      const brightness = random(n + 100);
      ctx.fillStyle = brightness > 0.7 ? `rgba(200,230,255,${brightness * 0.6})` : `rgba(120,180,255,${brightness * 0.3})`;
      ctx.beginPath();
      ctx.arc(x, y, brightness * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Draw the rear and foreground of a luminous dust belt separately for depth.
    const orbit = front => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-.35);
      ctx.globalCompositeOperation = 'screen';
      const begin = front ? 0 : Math.PI;
      const end = begin + Math.PI;
      const light = ctx.createLinearGradient(-radius * 1.25, 0, radius * 1.25, 0);
      light.addColorStop(0, 'rgba(72,132,255,0)');
      light.addColorStop(.16, 'rgba(94,159,255,.18)');
      light.addColorStop(.42, 'rgba(157,225,255,.7)');
      light.addColorStop(.66, 'rgba(123,159,255,.38)');
      light.addColorStop(1, 'rgba(84,116,255,0)');
      for (const [lineWidth, opacity] of [[28,.06],[15,.12],[7,.24],[2.4,.65]]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.23, radius * .36, 0, begin, end);
        ctx.strokeStyle = light;
        ctx.lineWidth = lineWidth;
        ctx.globalAlpha = opacity * (front ? 1 : .65);
        ctx.stroke();
      }
      // Fine dust glints share the same orbital plane rather than a hard outline.
      for (let n = 0; n < 180; n++) {
        const phase = random(n + 1500) * Math.PI * 2 + rotation * .12;
        if ((Math.sin(phase) >= 0) !== front) continue;
        const spread = (random(n + 1800) - .5) * .032;
        const x = Math.cos(phase) * radius * (1.23 + spread);
        const y = Math.sin(phase) * radius * (.36 + spread);
        ctx.globalAlpha = (.12 + random(n + 2100) * .38) * (front ? 1 : .6);
        ctx.fillStyle = '#b5ddff';
        ctx.fillRect(x, y, .5 + random(n + 2400), .7);
      }
      ctx.restore();
    };

    orbit(false);
    
    // 球体渐变 - 增强立体感
    const sphere = ctx.createRadialGradient(cx - radius * .38, cy - radius * .44, radius * .02, cx, cy, radius);
    sphere.addColorStop(0, '#2a4a75');
    sphere.addColorStop(.4, '#1a3050');
    sphere.addColorStop(.7, '#0f1f35');
    sphere.addColorStop(.95, '#050a12');
    sphere.addColorStop(1, '#020508');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = sphere;
    ctx.fill();
    
    // 渲染地表瓦片 - 增强色彩和发光
    for (const tile of tiles) {
      const p = project(tile.center);
      if (p[2] < .025) continue;
      
      const lighting = Math.max(0, p[0] * -.48 + p[1] * -.57 + p[2] * .68);
      const value = (.2 + lighting * .82) * (.84 + tile.tone * .16);
      
      let red = 20 + value * 74, green = 48 + value * 108, blue = 96 + value * 150;
      
      // 少量冷暖信号点保留“数字星球”的生命感，但不再形成马赛克式跳色。
      if (tile.light > .996 && tile.cluster > -.3) {
        const glowIntensity = Math.sin(time * 0.002 + tile.tone * 10) * 0.3 + 0.7;
        red = 120 + value * 90 * glowIntensity;
        green = 188 + value * 76 * glowIntensity;
        blue = 214 + value * 64 * glowIntensity;
      } else if (tile.light < .004 && tile.cluster > .25) {
        red = 176 + value * 70;
        green = 132 + value * 50;
        blue = 92 + value * 40;
      }
      
      const edge = Math.min(1, p[2] * 6);
      ctx.fillStyle = 'rgba(' + Math.round(red) + ',' + Math.round(green) + ',' + Math.round(blue) + ',' + edge.toFixed(2) + ')';
      ctx.beginPath();
      tile.corners.forEach((corner, i) => {
        const v = project(corner);
        const x = cx + v[0] * radius, y = cy + v[1] * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      
      // 超亮点 - 创建闪烁效果
      if (tile.light > .996 && p[2] > .4 && lighting > .4) {
        const twinkle = Math.sin(time * 0.003 + tile.tone * 15) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(220,245,255,${0.6 + twinkle * 0.4})`;
        ctx.fillRect(cx + p[0] * radius - 1.2, cy + p[1] * radius - 1.2, 2.4, 2.4);
      }
    }
    
    // 绘制粒子光晕
    drawParticles(cx, cy);
    
    // Soft key-light sheen gives the continuous surface a glass-like volume.
    const sheen = ctx.createRadialGradient(cx - radius * .42, cy - radius * .46, 0, cx - radius * .3, cy - radius * .34, radius * .78);
    sheen.addColorStop(0, 'rgba(214,232,255,.2)');
    sheen.addColorStop(.3, 'rgba(130,176,255,.08)');
    sheen.addColorStop(1, 'rgba(80,120,220,0)');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = sheen;
    ctx.fill();

    // 阴影和终止线 - 增强深度感
    const shade = ctx.createRadialGradient(cx - radius * .3, cy - radius * .35, radius * .3, cx + radius * .16, cy + radius * .12, radius * 1.15);
    shade.addColorStop(0, 'rgba(1,5,13,0)');
    shade.addColorStop(.65, 'rgba(1,5,13,.06)');
    shade.addColorStop(.9, 'rgba(1,5,13,.5)');
    shade.addColorStop(1, 'rgba(1,5,13,.9)');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();
    
    // Atmospheric scattering wraps the limb with a gradual falloff.
    const atmosphere = ctx.createRadialGradient(cx, cy, radius * .94, cx, cy, radius * 1.12);
    atmosphere.addColorStop(0, 'rgba(75,143,255,0)');
    atmosphere.addColorStop(.29, 'rgba(125,201,255,.17)');
    atmosphere.addColorStop(.4, 'rgba(99,171,255,.26)');
    atmosphere.addColorStop(.6, 'rgba(68,125,255,.07)');
    atmosphere.addColorStop(1, 'rgba(60,100,230,0)');
    ctx.fillStyle = atmosphere;
    ctx.beginPath();ctx.arc(cx,cy,radius*1.12,0,Math.PI*2);ctx.fill();

    orbit(true);
    stage.classList.add('canvas-ready');
  };
  
  const tick = time => {
    frame = 0;
    if (!visible || document.hidden || motion.matches) return;
    if (time - lastPaint >= 1000 / 60) {
      paint(time);
      lastPaint = time;
    }
    frame = requestAnimationFrame(tick);
  };
  
  const start = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
    else if (motion.matches) paint(performance.now());
  };
  
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    start();
  }, {rootMargin:'80px'}).observe(stage);
  
  stage.addEventListener('pointermove', event => {
    if (motion.matches) return;
    const rect = stage.getBoundingClientRect();
    pointerX = (event.clientX - rect.left) / rect.width - .5;
    pointerY = (event.clientY - rect.top) / rect.height - .5;
  });
  
  stage.addEventListener('pointerleave', () => {
    pointerX = 0;
    pointerY = 0;
  });
  
  document.addEventListener('visibilitychange', start);
  motion.addEventListener('change', start);
  
  resize();
  paint(performance.now());
  start();
})();
