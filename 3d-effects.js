(() => {
  'use strict';

  // ========== 全局 3D 鼠标追踪系统 ==========
  const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let rafId = null;

  const updateMousePosition = (e) => {
    mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.targetY = -((e.clientY / window.innerHeight) * 2 - 1);
  };

  const smoothMouseUpdate = () => {
    mouse.x += (mouse.targetX - mouse.x) * 0.05;
    mouse.y += (mouse.targetY - mouse.y) * 0.05;
    rafId = requestAnimationFrame(smoothMouseUpdate);
  };

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.addEventListener('mousemove', updateMousePosition);
    smoothMouseUpdate();
  }

  // ========== Hero 3D 场景增强 ==========
  const enhanceHeroScene = () => {
    const heroArt = document.querySelector('.hero-art');
    if (!heroArt) return;

    // 添加 3D 透视容器
    heroArt.style.perspective = '1200px';
    heroArt.style.perspectiveOrigin = '50% 50%';
    heroArt.style.transformStyle = 'preserve-3d';

    const energyCore = heroArt.querySelector('.energy-core');
    if (energyCore) {
      energyCore.style.transformStyle = 'preserve-3d';
      
      const animate = () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        
        const rotateX = mouse.y * -15;
        const rotateY = mouse.x * 15;
        const translateZ = Math.abs(mouse.x) * 10 + Math.abs(mouse.y) * 10;
        
        energyCore.style.transform = `
          translate(-50%, -50%) 
          rotateX(${rotateX}deg) 
          rotateY(${rotateY}deg) 
          translateZ(${translateZ}px)
          scale(${1 + Math.abs(mouse.x) * 0.05})
        `;
        
        requestAnimationFrame(animate);
      };
      animate();
    }

    // 为浮动标签添加深度
    const floatTags = heroArt.querySelectorAll('.float-tag');
    floatTags.forEach((tag, index) => {
      tag.style.transformStyle = 'preserve-3d';
      
      const animate = () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        
        const depth = index === 0 ? 1.5 : 0.8;
        const translateX = mouse.x * depth * 25;
        const translateY = mouse.y * depth * 25;
        const translateZ = depth * 40;
        
        tag.style.transform = `
          translateX(${translateX}px) 
          translateY(${translateY}px) 
          translateZ(${translateZ}px)
        `;
        
        requestAnimationFrame(animate);
      };
      animate();
    });
  };

  // ========== 3D 倾斜卡片效果 ==========
  // 已停用：倾斜写入 inline transform，与 CSS :hover 位移冲突，卡片边缘会反复进出导致抖动。
  const init3DTiltCards = () => {
    return;
    const cards = document.querySelectorAll('.project-card, .leisure-card, .tool-card');
    
    cards.forEach(card => {
      card.style.transformStyle = 'preserve-3d';
      card.style.transition = 'transform 0.1s ease-out, box-shadow 0.3s ease';
      
      const handleMouseMove = (e) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        
        const rotateX = ((y - centerY) / centerY) * -12;
        const rotateY = ((x - centerX) / centerX) * 12;
        
        card.style.transform = `
          perspective(1000px) 
          rotateX(${rotateX}deg) 
          rotateY(${rotateY}deg) 
          translateZ(20px)
          scale3d(1.02, 1.02, 1.02)
        `;
        
        // 添加动态光泽效果
        const glowX = (x / rect.width) * 100;
        const glowY = (y / rect.height) * 100;
        card.style.background = `
          radial-gradient(
            circle at ${glowX}% ${glowY}%, 
            rgba(76, 125, 255, 0.15) 0%, 
            rgba(19, 24, 36, 0.94) 40%,
            rgba(12, 16, 25, 0.96) 100%
          )
        `;
      };
      
      const handleMouseLeave = () => {
        card.style.transform = '';
        card.style.background = '';
      };
      
      card.addEventListener('mousemove', handleMouseMove);
      card.addEventListener('mouseleave', handleMouseLeave);
    });
  };

  // ========== 3D 视差滚动 ==========
  const init3DParallax = () => {
    const sections = document.querySelectorAll('.content-section');
    
    const handleScroll = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      
      sections.forEach(section => {
        const rect = section.getBoundingClientRect();
        const scrollProgress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
        
        if (scrollProgress > 0 && scrollProgress < 1) {
          const heading = section.querySelector('.section-heading');
          if (heading) {
            const translateZ = scrollProgress * 50 - 25;
            heading.style.transform = `translateZ(${translateZ}px)`;
            heading.style.opacity = 0.5 + scrollProgress * 0.5;
          }
        }
      });
    };
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
  };

  // ========== 3D 按钮效果 ==========
  const enhance3DButtons = () => {
    const buttons = document.querySelectorAll('.primary-button, .contact-button, .round-link');
    
    buttons.forEach(button => {
      button.style.transformStyle = 'preserve-3d';
      button.style.position = 'relative';
      
      // 添加 3D 层次
      const createLayer = (depth, opacity) => {
        const layer = document.createElement('span');
        layer.style.cssText = `
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background: inherit;
          border: inherit;
          transform: translateZ(-${depth}px);
          opacity: ${opacity};
          pointer-events: none;
        `;
        return layer;
      };
      
      // 只为 primary-button 添加多层深度
      if (button.classList.contains('primary-button')) {
        for (let i = 1; i <= 3; i++) {
          button.appendChild(createLayer(i * 3, 0.3 - i * 0.08));
        }
      }
      
      button.addEventListener('mouseenter', () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        button.style.transform = 'translateZ(15px) scale(1.05)';
      });
      
      button.addEventListener('mouseleave', () => {
        button.style.transform = '';
      });
      
      button.addEventListener('mousedown', () => {
        button.style.transform = 'translateZ(5px) scale(0.98)';
      });
      
      button.addEventListener('mouseup', () => {
        button.style.transform = 'translateZ(15px) scale(1.05)';
      });
    });
  };

  // ========== 3D 浮动动画 ==========
  const init3DFloatingElements = () => {
    const floatingElements = [
      { selector: '.game-ball', amplitude: 25, speed: 0.0008, rotateSpeed: 0.0005 },
      { selector: '.game-cube', amplitude: 15, speed: 0.001, rotateSpeed: 0.0008 },
      { selector: '.sun', amplitude: 10, speed: 0.0006, rotateSpeed: 0 },
      { selector: '.vinyl', amplitude: 8, speed: 0.0007, rotateSpeed: 0.0003 }
    ];
    
    floatingElements.forEach(({ selector, amplitude, speed, rotateSpeed }) => {
      const element = document.querySelector(selector);
      if (!element) return;
      
      element.style.transformStyle = 'preserve-3d';
      const startTime = Date.now();
      
      const animate = () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        
        const elapsed = Date.now() - startTime;
        const y = Math.sin(elapsed * speed) * amplitude;
        const rotate = elapsed * rotateSpeed;
        const scale = 1 + Math.sin(elapsed * speed * 0.5) * 0.05;
        
        element.style.transform = `
          translateY(${y}px) 
          translateZ(${Math.abs(y) * 0.5}px)
          rotateZ(${rotate}deg)
          scale3d(${scale}, ${scale}, 1)
        `;
        
        requestAnimationFrame(animate);
      };
      animate();
    });
  };

  // ========== 品牌标识 3D 效果 ==========
  const enhance3DBrand = () => {
    const brandMark = document.querySelector('.brand-mark');
    if (!brandMark) return;
    
    brandMark.style.transformStyle = 'preserve-3d';
    
    brandMark.querySelectorAll('i').forEach((cube, index) => {
      cube.style.transformStyle = 'preserve-3d';
      const baseTransform = cube.style.transform || '';
      
      const animate = () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        
        const depth = (index + 1) * 8;
        const rotateX = mouse.y * (index + 1) * 5;
        const rotateY = mouse.x * (index + 1) * 5;
        
        cube.style.transform = `
          ${baseTransform}
          translateZ(${depth}px)
          rotateX(${rotateX}deg)
          rotateY(${rotateY}deg)
        `;
        
        requestAnimationFrame(animate);
      };
      animate();
    });
  };

  // ========== 光线追踪效果 ==========
  const addRayTracingEffect = () => {
    const cards = document.querySelectorAll('.project-card, .leisure-card');
    
    cards.forEach(card => {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = `
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.3s;
        mix-blend-mode: screen;
        z-index: 10;
      `;
      
      card.style.position = 'relative';
      card.style.overflow = 'hidden';
      card.appendChild(canvas);
      
      const ctx = canvas.getContext('2d');
      let animating = false;
      
      const resizeCanvas = () => {
        const rect = card.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
      };
      
      const drawRays = (mouseX, mouseY) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const gradient = ctx.createRadialGradient(
          mouseX, mouseY, 0,
          mouseX, mouseY, Math.max(canvas.width, canvas.height) * 0.6
        );
        
        gradient.addColorStop(0, 'rgba(125, 162, 255, 0.3)');
        gradient.addColorStop(0.3, 'rgba(76, 125, 255, 0.15)');
        gradient.addColorStop(0.6, 'rgba(58, 100, 200, 0.05)');
        gradient.addColorStop(1, 'rgba(30, 60, 150, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      };
      
      card.addEventListener('mouseenter', () => {
        resizeCanvas();
        canvas.style.opacity = '1';
        animating = true;
      });
      
      card.addEventListener('mousemove', (e) => {
        if (!animating) return;
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        drawRays(x, y);
      });
      
      card.addEventListener('mouseleave', () => {
        canvas.style.opacity = '0';
        animating = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      });
    });
  };

  // ========== 初始化所有 3D 效果 ==========
  const initAll = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => {
          enhanceHeroScene();
          init3DTiltCards();
          init3DParallax();
          enhance3DButtons();
          init3DFloatingElements();
          enhance3DBrand();
          addRayTracingEffect();
        }, 100);
      });
    } else {
      setTimeout(() => {
        enhanceHeroScene();
        init3DTiltCards();
        init3DParallax();
        enhance3DButtons();
        init3DFloatingElements();
        enhance3DBrand();
        addRayTracingEffect();
      }, 100);
    }
  };

  // 清理函数
  window.addEventListener('beforeunload', () => {
    if (rafId) cancelAnimationFrame(rafId);
  });

  initAll();
})();
