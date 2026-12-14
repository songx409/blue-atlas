(() => {
  'use strict';
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 801px)');
  const hero = document.getElementById('home');
  const art = hero.querySelector('.hero-art');
  const copy = hero.querySelector('.hero-copy');
  const easing = 'cubic-bezier(.2,.75,.25,1)';
  const animations = new Set();
  let frame = 0;
  let parallaxActive = false;

  const enter = (element, { distance = 15, duration = 480, delay = 0, opacity = 0 } = {}) => {
    if (preference.matches) return;
    const animation = element.animate([
      { transform: `translateY(${distance}px)`, opacity },
      { transform: 'translateY(0)', opacity: 1 }
    ], { duration, delay, easing, fill: 'backwards' });
    animations.add(animation);
    const cleanup = () => animations.delete(animation);
    animation.onfinish = cleanup;
    animation.oncancel = cleanup;
  };

  if (scrollY < 100 && (!location.hash || location.hash === '#home')) {
    [...copy.children].forEach((element, index) => {
      enter(element, { distance: 18, duration: 640, delay: index * 62 });
    });
    // Animate the planet layer independently of the scroll-driven hero position.
    enter(art.querySelector('.planet-system'), { distance: 12, duration: 900, delay: 90, opacity: .25 });
  }

  const seen = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    let stagger = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (seen.has(entry.target)) continue;
      seen.add(entry.target);
      if (entry.target.contains(document.activeElement)) continue;
      enter(entry.target, { delay: Math.min(stagger++, 3) * 44 });
    }
  }, { threshold: .06 });
  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));

  document.querySelectorAll('.content-section').forEach(section => {
    section.addEventListener('cards:filter', event => {
      event.detail.forEach((card, index) => {
        // First-time cards get their entrance from the observer.
        if (seen.has(card)) enter(card, { distance: 7, opacity: .68, duration: 300, delay: Math.min(index, 3) * 26 });
      });
    });
  });

  const updateParallax = () => {
    frame = 0;
    if (preference.matches || !desktop.matches || scrollY >= hero.offsetHeight) {
      if (parallaxActive) {
        art.style.removeProperty('translate');
        copy.style.removeProperty('translate');
        parallaxActive = false;
      }
      return;
    }
    const progress = Math.max(0, scrollY / hero.offsetHeight);
    copy.style.translate = `0 ${progress * 22}px`;
    art.style.translate = `0 ${progress * 48}px`;
    parallaxActive = true;
  };
  const scheduleParallax = () => {
    if (!frame) frame = requestAnimationFrame(updateParallax);
  };
  window.addEventListener('scroll', scheduleParallax, { passive: true });
  window.addEventListener('resize', scheduleParallax);
  preference.addEventListener('change', () => {
    if (preference.matches) animations.forEach(animation => animation.cancel());
    scheduleParallax();
  });
  desktop.addEventListener('change', scheduleParallax);
  scheduleParallax();
})();

