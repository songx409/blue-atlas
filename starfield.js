(() => {
  // 全站星空：画在整个文档高度上，首页最密，越往下越稀疏。
  const canvas = document.getElementById('starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let stars = [];
  let frame;

  // 固定种子的伪随机，保证每次刷新星点位置一致。
  const seeded = (seed) => {
    let s = seed;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  };

  const build = () => {
    const rand = seeded(20260512);
    width = document.documentElement.clientWidth;
    height = Math.max(document.documentElement.scrollHeight, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.height = height + 'px';
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(1400, Math.floor((width * height) / 1800));
    stars = Array.from({ length: count }, () => {
      // 指数分布让星点集中在顶部（首页），向下逐渐变稀。
      const depth = Math.pow(rand(), 1.9);
      return {
        x: rand() * width,
        y: depth * height,
        depth,
        size: 0.35 + rand() * rand() * 1.5,
        base: 0.25 + rand() * 0.6,
        phase: rand() * Math.PI * 2,
        speed: 0.4 + rand() * 1.2
      };
    });
  };

  const draw = (now) => {
    const time = reducedMotion ? 0 : now / 1000;
    ctx.clearRect(0, 0, width, height);
    for (const star of stars) {
      const fade = 1 - star.depth * 0.7;
      const twinkle = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
      ctx.globalAlpha = Math.max(0, star.base * fade * twinkle);
      ctx.fillStyle = star.size > 1.1 ? '#b9d2ff' : '#7da2ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!reducedMotion) frame = requestAnimationFrame(draw);
  };

  let resizeTimer;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      cancelAnimationFrame(frame);
      build();
      requestAnimationFrame(draw);
    }, 150);
  };

  build();
  requestAnimationFrame(draw);
  window.addEventListener('resize', onResize);
  window.addEventListener('load', onResize);
})();
