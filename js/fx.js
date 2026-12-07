/* fx.js — Efectos: confeti y "Vuelta al mundo" (modo automático ideal para exponer). */
const Confetti = {
  burst() {
    const cv = document.createElement('canvas');
    cv.className = 'confetti'; cv.width = innerWidth; cv.height = innerHeight;
    document.body.append(cv);
    const ctx = cv.getContext('2d'), colors = ['#ffb347', '#9db4ff', '#4cd08a', '#ff6b8a', '#ffffff'];
    const bits = Array.from({ length: 140 }, () => ({
      x: cv.width / 2, y: cv.height * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
      s: 4 + Math.random() * 6, c: colors[Math.floor(Math.random() * colors.length)], r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4
    }));
    let frames = 0;
    const step = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      bits.forEach(p => {
        p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.r += p.vr;   // gravedad y rozamiento
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
        ctx.restore();
      });
      if (++frames < 180) requestAnimationFrame(step); else cv.remove();
    };
    step();
  }
};

const Tour = {
  on: false, timer: null,

  toggle() { if (this.on) this.stop(); else this.start(); },

  start() {
    this.on = true;
    Achievements.unlock('tour');
    $('#h-tour').textContent = '⏹ Detener vuelta al mundo';
    $('#h-tour').classList.add('primary');
    this.timer = setInterval(() => this.next(), 9000);
    this.next();
    toast('🌍 Vuelta al mundo: cambia de ciudad cada 9 segundos.', 'ok');
  },

  next() {
    if (document.body.dataset.view !== 'home') return;      // solo avanza mientras estás en el inicio
    const i = CITIES.findIndex(c => c.id === state.cityId);
    selectCity(CITIES[(i + 1) % CITIES.length].id);
    setTimeout(() => { if (this.on) Walker.talk(); }, 2600);  // el personaje comenta la ciudad
  },

  stop() {
    this.on = false; clearInterval(this.timer);
    $('#h-tour').textContent = '🌍 Vuelta al mundo';
    $('#h-tour').classList.remove('primary');
  }
};
