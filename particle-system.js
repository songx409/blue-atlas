// ========== 高级 3D 粒子系统 ==========
(() => {
  'use strict';

  class Particle3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.mouse = { x: 0, y: 0, z: 0 };
      this.rafId = null;
      this.time = 0;
      
      this.init();
    }

    init() {
      this.resize();
      this.createParticles();
      this.bindEvents();
      this.animate();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = rect.width * dpr;
      this.canvas.height = rect.height * dpr;
      this.ctx.scale(dpr, dpr);
      this.width = rect.width;
      this.height = rect.height;
      this.centerX = this.width / 2;
      this.centerY = this.height / 2;
    }

    createParticles() {
      this.particles = [];
      const count = Math.min(200, Math.floor(this.width * this.height / 8000));
      
      for (let i = 0; i < count; i++) {
        this.particles.push({
          // 3D 球形分布
          phi: Math.random() * Math.PI * 2,
          theta: Math.acos(Math.random() * 2 - 1),
          radius: 150 + Math.random() * 250,
          
          // 粒子属性
          size: 1 + Math.random() * 3,
          speed: 0.0005 + Math.random() * 0.002,
          phase: Math.random() * Math.PI * 2,
          
          // 颜色
          hue: 200 + Math.random() * 40,
          saturation: 70 + Math.random() * 30,
          lightness: 50 + Math.random() * 30,
          alpha: 0.3 + Math.random() * 0.7,
          
          // 脉冲
          pulseSpeed: 0.001 + Math.random() * 0.003,
          pulseOffset: Math.random() * Math.PI * 2,
          
          // 连接线
          connections: []
        });
      }
    }

    bindEvents() {
      this.canvas.addEventListener('mousemove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = (e.clientX - rect.left - this.centerX) / this.centerX;
        this.mouse.y = (e.clientY - rect.top - this.centerY) / this.centerY;
        this.mouse.z = Math.sqrt(this.mouse.x ** 2 + this.mouse.y ** 2);
      });

      this.canvas.addEventListener('mouseleave', () => {
        this.mouse.x = 0;
        this.mouse.y = 0;
        this.mouse.z = 0;
      });

      const resizeObserver = new ResizeObserver(() => {
        this.resize();
        this.createParticles();
      });
      resizeObserver.observe(this.canvas);
    }

    project3D(x, y, z) {
      // 简单透视投影
      const perspective = 600;
      const scale = perspective / (perspective + z);
      return {
        x: this.centerX + x * scale,
        y: this.centerY + y * scale,
        scale: scale,
        z: z
      };
    }

    updateParticle(particle) {
      // 更新角度
      particle.phi += particle.speed;
      particle.theta += particle.speed * 0.3;
      
      // 球形坐标转笛卡尔坐标
      const baseRadius = particle.radius + Math.sin(this.time * 0.0005 + particle.phase) * 30;
      
      // 鼠标影响
      const mouseInfluence = Math.max(0, 1 - this.mouse.z * 0.5);
      const radiusInfluence = baseRadius * (1 + mouseInfluence * 0.3);
      
      const x = radiusInfluence * Math.sin(particle.theta) * Math.cos(particle.phi);
      const y = radiusInfluence * Math.sin(particle.theta) * Math.sin(particle.phi);
      const z = radiusInfluence * Math.cos(particle.theta);
      
      // 鼠标吸引/排斥效果
      const dx = x - this.mouse.x * 200;
      const dy = y - this.mouse.y * 200;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist < 150 && mouseInfluence > 0.5) {
        const force = (150 - dist) / 150;
        particle.theta += Math.atan2(dy, dx) * 0.01 * force;
      }
      
      particle.position = this.project3D(x, y, z);
      
      // 更新脉冲
      particle.pulse = 0.5 + Math.sin(this.time * particle.pulseSpeed + particle.pulseOffset) * 0.5;
    }

    findConnections(particle, index) {
      particle.connections = [];
      const maxDist = 120;
      const maxConnections = 3;
      
      for (let i = index + 1; i < this.particles.length && particle.connections.length < maxConnections; i++) {
        const other = this.particles[i];
        const dx = particle.position.x - other.position.x;
        const dy = particle.position.y - other.position.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < maxDist) {
          particle.connections.push({
            particle: other,
            distance: dist,
            maxDist: maxDist
          });
        }
      }
    }

    drawParticle(particle) {
      const pos = particle.position;
      const size = particle.size * pos.scale * (0.5 + particle.pulse * 0.5);
      const alpha = particle.alpha * pos.scale * particle.pulse;
      
      // 绘制光晕
      const gradient = this.ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, size * 3);
      gradient.addColorStop(0, `hsla(${particle.hue}, ${particle.saturation}%, ${particle.lightness}%, ${alpha * 0.8})`);
      gradient.addColorStop(0.5, `hsla(${particle.hue}, ${particle.saturation}%, ${particle.lightness}%, ${alpha * 0.3})`);
      gradient.addColorStop(1, `hsla(${particle.hue}, ${particle.saturation}%, ${particle.lightness}%, 0)`);
      
      this.ctx.fillStyle = gradient;
      this.ctx.fillRect(pos.x - size * 3, pos.y - size * 3, size * 6, size * 6);
      
      // 绘制核心
      this.ctx.fillStyle = `hsla(${particle.hue}, 100%, ${70 + particle.pulse * 20}%, ${alpha})`;
      this.ctx.beginPath();
      this.ctx.arc(pos.x, pos.y, size, 0, Math.PI * 2);
      this.ctx.fill();
    }

    drawConnections(particle) {
      particle.connections.forEach(conn => {
        const opacity = (1 - conn.distance / conn.maxDist) * 0.3;
        const avgZ = (particle.position.z + conn.particle.position.z) / 2;
        const depthOpacity = Math.max(0, 1 - Math.abs(avgZ) / 500);
        
        this.ctx.strokeStyle = `rgba(125, 162, 255, ${opacity * depthOpacity})`;
        this.ctx.lineWidth = 0.5;
        this.ctx.beginPath();
        this.ctx.moveTo(particle.position.x, particle.position.y);
        this.ctx.lineTo(conn.particle.position.x, conn.particle.position.y);
        this.ctx.stroke();
      });
    }

    animate() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      
      this.time++;
      this.ctx.clearRect(0, 0, this.width, this.height);
      
      // 更新所有粒子
      // 先统一更新所有位置，再计算连线，避免读到尚未更新的 position
      this.particles.forEach(particle => this.updateParticle(particle));
      this.particles.forEach((particle, index) => this.findConnections(particle, index));
      
      // 按深度排序（远的先绘制）
      const sorted = [...this.particles].sort((a, b) => a.position.z - b.position.z);
      
      // 绘制连接线
      this.ctx.globalCompositeOperation = 'lighter';
      sorted.forEach(particle => this.drawConnections(particle));
      
      // 绘制粒子
      sorted.forEach(particle => this.drawParticle(particle));
      
      this.rafId = requestAnimationFrame(() => this.animate());
    }

    destroy() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
      }
    }
  }

  // 初始化
  const initParticleSystem = () => {
    const canvas = document.getElementById('energyCanvas');
    if (!canvas) return;

    // 如果是移动设备或性能较低，降低粒子数量
    const isMobile = window.innerWidth < 800;
    const isLowPerf = navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4;
    
    if (isMobile || isLowPerf) {
      // 移动端使用简化版本
      return;
    }

    const particleSystem = new Particle3D(canvas);

    // 清理
    window.addEventListener('beforeunload', () => {
      particleSystem.destroy();
    });
  };

  // 延迟初始化，避免阻塞主线程
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(initParticleSystem, 500);
    });
  } else {
    setTimeout(initParticleSystem, 500);
  }
})();
