// Cartoon Animations: Confetti Burst, Comic Action Banners, Floating Emojis & Screen Shake
window.MD_ANIM = (function () {
  let canvas = null;
  let ctx = null;
  let particles = [];
  let animId = null;

  function ensureCanvas() {
    if (!canvas) {
      canvas = document.getElementById('fx-canvas');
      if (!canvas) return false;
      ctx = canvas.getContext('2d');
      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      };
      resize();
      window.addEventListener('resize', resize);
    }
    return true;
  }

  function loop() {
    if (!ctx || particles.length === 0) {
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
      animId = null;
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.g;
      p.rot += p.vrot;
      p.life -= 1;
      if (p.life <= 0 || p.y > canvas.height + 40) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 25);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      }
      ctx.restore();
    }
    animId = requestAnimationFrame(loop);
  }

  function confetti(count = 75) {
    if (!ensureCanvas()) return;
    const colors = ['#FF4D6D', '#FFB703', '#06D6A0', '#4CC9F0', '#8338EC', '#FB8500', '#FFD166'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: window.innerWidth * (0.15 + Math.random() * 0.7),
        y: window.innerHeight * 0.35 + (Math.random() - 0.5) * 120,
        vx: (Math.random() - 0.5) * 14,
        vy: -5 - Math.random() * 11,
        g: 0.34,
        size: 8 + Math.random() * 10,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() < 0.4 ? 'circle' : 'rect',
        life: 80 + Math.random() * 50,
      });
    }
    if (!animId) animId = requestAnimationFrame(loop);
  }

  function showBanner(text, emoji = '✨', theme = 'yellow') {
    const layer = document.getElementById('banner-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = `comic-banner comic-banner--${theme}`;
    el.innerHTML = `<span class="comic-banner__emoji">${emoji}</span><span>${text}</span>`;
    layer.innerHTML = '';
    layer.appendChild(el);
    setTimeout(() => {
      el.classList.add('comic-banner--out');
      setTimeout(() => el.remove(), 350);
    }, 1850);
  }

  function shakeTable() {
    const app = document.getElementById('game-screen');
    if (!app) return;
    app.classList.remove('anim-shake');
    void app.offsetWidth;
    app.classList.add('anim-shake');
  }

  function floatEmoji(emoji, senderName = '', avatar = '') {
    const layer = document.getElementById('emoji-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'floating-emoji';
    const left = 12 + Math.random() * 76;
    el.style.left = `${left}%`;
    el.innerHTML = `
      <div class="floating-emoji__icon">${emoji}</div>
      ${senderName ? `<div class="floating-emoji__tag">${avatar} ${senderName}</div>` : ''}
    `;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function floatToast(msg) {
    const layer = document.getElementById('toast-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'cartoon-toast';
    el.textContent = msg;
    layer.appendChild(el);
    setTimeout(() => {
      el.classList.add('cartoon-toast--out');
      setTimeout(() => el.remove(), 300);
    }, 2400);
  }

  return {
    confetti,
    showBanner,
    shakeTable,
    floatEmoji,
    floatToast,
  };
})();
