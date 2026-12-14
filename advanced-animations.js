// 高级UI动效增强脚本
// 为首页和音乐播放器添加顶级动效和粒子系统

(() => {
  'use strict';

  // ========== 首页Hero区域增强 ==========
  
  // 跟踪光标并添加动态光效
  const heroSection = document.querySelector('.hero');
  if (heroSection) {
    let heroMouseX = 0;
    let heroMouseY = 0;
    
    document.addEventListener('mousemove', (e) => {
      if (!heroSection.getBoundingClientRect().top + window.innerHeight > 0) return;
      
      heroMouseX = e.clientX / window.innerWidth;
      heroMouseY = e.clientY / window.innerHeight;
      
      // 动态背景光源
      const bgGradient = `radial-gradient(
        circle at ${heroMouseX * 100}% ${heroMouseY * 100}%,
        rgba(75, 124, 245, 0.08),
        transparent 50%
      )`;
      heroSection.style.backgroundImage = bgGradient;
    });
  }

  // ========== 按钮点击涟漪效果 ==========
  
  const createRipple = (event) => {
    const button = event.target instanceof Element ? event.target.closest('.nav-link, .primary-button') : null;
    if (!button) return;
    if (button.classList.contains('nav-link') || button.classList.contains('primary-button')) {
      const rect = button.getBoundingClientRect();
      const ripple = document.createElement('span');
      
      const size = Math.max(rect.width, rect.height);
      const x = event.clientX - rect.left - size / 2;
      const y = event.clientY - rect.top - size / 2;
      
      ripple.style.cssText = `
        position: absolute;
        width: ${size}px;
        height: ${size}px;
        background: radial-gradient(circle, rgba(255,255,255,0.8), transparent);
        border-radius: 50%;
        left: ${x}px;
        top: ${y}px;
        pointer-events: none;
        animation: rippleEffect 0.6s ease-out forwards;
      `;
      
      // 插入样式和动画
      if (!document.getElementById('ripple-styles')) {
        const style = document.createElement('style');
        style.id = 'ripple-styles';
        style.textContent = `
          @keyframes rippleEffect {
            from {
              transform: scale(0);
              opacity: 1;
            }
            to {
              transform: scale(1);
              opacity: 0;
            }
          }
          .primary-button, .nav-link {
            position: relative;
            overflow: hidden;
          }
        `;
        document.head.appendChild(style);
      }
      
      button.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    }
  };
  
  document.addEventListener('click', createRipple);

  // ========== 导航下拉菜单动画 ==========
  
  const setupDropdownAnimations = () => {
    const dropdowns = document.querySelectorAll('.dropdown');
    
    dropdowns.forEach(dropdown => {
      const trigger = dropdown.previousElementSibling;
      if (!trigger) return;
      
      trigger.addEventListener('click', function() {
        const isOpen = this.getAttribute('aria-expanded') === 'true';
        
        if (!isOpen) {
          // 打开
          dropdown.style.cssText = `
            animation: dropdownFadeIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
          `;
        } else {
          // 关闭
          dropdown.style.cssText = `
            animation: dropdownFadeOut 0.2s ease-out forwards;
          `;
        }
      });
    });

    // 添加下拉菜单动画样式
    if (!document.getElementById('dropdown-anim')) {
      const style = document.createElement('style');
      style.id = 'dropdown-anim';
      style.textContent = `
        @keyframes dropdownFadeIn {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes dropdownFadeOut {
          from {
            opacity: 1;
            transform: translateY(0);
          }
          to {
            opacity: 0;
            transform: translateY(-8px);
          }
        }
      `;
      document.head.appendChild(style);
    }
  };
  
  setupDropdownAnimations();

  // Music motion is owned by music-player.css.

  // ========== 搜索框动画 ==========
  
  const enhanceSearchBox = () => {
    const searchOpen = document.querySelector('.search-open');
    const searchModal = document.getElementById('searchModal');
    
    if (!searchOpen || !searchModal) return;

    searchOpen.addEventListener('click', () => {
      searchModal.style.animation = 'searchBoxFadeIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)';
    });

    if (!document.getElementById('search-anim')) {
      const style = document.createElement('style');
      style.id = 'search-anim';
      style.textContent = `
        @keyframes searchBoxFadeIn {
          from {
            opacity: 0;
            backdrop-filter: blur(0);
          }
          to {
            opacity: 1;
            backdrop-filter: blur(8px);
          }
        }
      `;
      document.head.appendChild(style);
    }
  };
  
  enhanceSearchBox();

  // ========== 滚动视差效果 ==========
  
  const setupParallax = () => {
    const parallaxElements = document.querySelectorAll('[data-parallax]');
    if (parallaxElements.length === 0) return;

    const handleScroll = () => {
      parallaxElements.forEach(el => {
        const speed = el.getAttribute('data-parallax') || 0.5;
        const yOffset = window.scrollY * speed;
        el.style.transform = `translateY(${yOffset}px)`;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
  };
  
  setupParallax();

  // ========== 元素进入视口时的动画 ==========
  
  const setupIntersectionAnimations = () => {
    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          // 只观察一次
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    // 观察所有项目卡片
    document.querySelectorAll('.project-card, .leisure-card, .tool-card').forEach(card => {
      observer.observe(card);
    });

    // 添加入视动画样式
    if (!document.getElementById('intersection-anim')) {
      const style = document.createElement('style');
      style.id = 'intersection-anim';
      style.textContent = `
        .project-card, .leisure-card, .tool-card {
          opacity: 0;
          transform: translateY(20px);
          transition: opacity 0.6s ease-out, transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        
        .project-card.in-view, .leisure-card.in-view, .tool-card.in-view {
          opacity: 1;
          transform: translateY(0);
        }
      `;
      document.head.appendChild(style);
    }
  };
  
  setupIntersectionAnimations();

  // ========== 加载完成通知 ==========
  
  console.log('✨ 高级UI动效已启用 - 顶级美术体验就绪');
})();
