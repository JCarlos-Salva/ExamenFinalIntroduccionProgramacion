/* sky.js — Sol (de día) y luna (de noche) que se pueden ARRASTRAR por un arco para cambiar la hora.
   El arco representa las 24 horas: 00:00 a la izquierda, 12:00 arriba y 24:00 a la derecha.
   Al mover el sol se guarda un "desfase" (shift) que se suma a la hora real: así el reloj sigue avanzando desde la hora elegida. */
const Sky = {
  shift: 0,            // milisegundos de diferencia con la hora real (0 = hora real)
  dragging: false,

  now() { return new Date(Date.now() + this.shift); },

  init() {
    this.stage = $('#stage'); this.orb = $('#orb'); this.box = $('#stage .xbox'); this.arc = $('#arc');
    $('#sky-reset').onclick = () => { this.shift = 0; tick(); };

    // Arrastrar con mouse o dedo (pointer events sirven para ambos)
    this.orb.addEventListener('pointerdown', e => {
      this.dragging = true; this.orb.setPointerCapture(e.pointerId); e.preventDefault();
    });
    this.orb.addEventListener('pointermove', e => { if (this.dragging) this.drag(e); });
    const end = () => { this.dragging = false; tick(); };
    this.orb.addEventListener('pointerup', end);
    this.orb.addEventListener('pointercancel', end);

    // Con teclado: flechas mueven 15 minutos (accesibilidad)
    this.orb.addEventListener('keydown', e => {
      const step = ['ArrowRight', 'ArrowUp'].includes(e.key) ? 15 : ['ArrowLeft', 'ArrowDown'].includes(e.key) ? -15 : 0;
      if (!step) return;
      e.preventDefault(); e.stopPropagation();           // evita que las flechas cambien de ciudad
      this.setMinutes(((this.heroMinutes() + step) % 1440 + 1440) % 1440);
    });
    window.addEventListener('resize', () => tick());
  },

  heroMinutes() {
    const p = Clock.parts(getCity(state.cityId).tz, this.now());
    return p.h * 60 + p.mi;
  },

  // Geometría del arco: centro, radios y la línea del horizonte (justo encima del reloj)
  geom() {
    const W = this.stage.clientWidth;
    const base = this.box.offsetTop - 22;
    return { cx: W / 2, Rx: Math.max(80, W * 0.4), base, Ry: Math.max(40, base - 64) };
  },

  // Minutos del día (0–1440) -> posición del sol en pantalla
  pos(minutes, g) {
    const th = minutes / 1440 * Math.PI;
    return { x: g.cx - g.Rx * Math.cos(th), y: g.base - g.Ry * Math.sin(th) };
  },

  // Posición del puntero -> minutos del día (inversa de pos)
  minutesAt(x, y, g) {
    const dx = (x - g.cx) / g.Rx, dy = (g.base - y) / g.Ry;
    let th = Math.atan2(dy, -dx);
    if (dy < 0) th = -dx >= 0 ? 0 : Math.PI;            // bajo el horizonte: se pega al extremo más cercano
    return Math.min(Math.PI, Math.max(0, th)) / Math.PI * 1440;
  },

  drag(e) {
    const r = this.stage.getBoundingClientRect();
    this.setMinutes(this.minutesAt(e.clientX - r.left, e.clientY - r.top, this.geom()));
  },

  // Hace que la hora local de la ciudad sea "min" (redondeada a 5 minutos)
  setMinutes(min) {
    min = Math.min(1435, Math.max(0, Math.round(min / 5) * 5));
    const p = Clock.parts(getCity(state.cityId).tz, new Date());
    const current = (p.h * 3600 + p.mi * 60 + p.s) * 1000;
    this.shift = min * 60000 - current;
    Achievements.unlock('sky'); Progress.event('sky');
    tick();
  },

  // Dibuja el arco, coloca el sol/luna y oscurece el escenario según la hora
  render(lp, ph) {
    const g = this.geom();
    if (!g.cx) return;                                   // el escenario está oculto (otra pestaña)
    const t = (lp.h * 60 + lp.mi + lp.s / 60) / 1440;
    const o = this.pos(t * 1440, g);
    this.orb.style.left = (o.x - 23) + 'px';
    this.orb.style.top = (o.y - 23) + 'px';
    this.orb.className = 'orb ' + (ph.day ? 'day' : 'night') + (this.dragging ? ' drag' : '');
    this.orb.textContent = ph.day ? '' : '🌙';
    this.orb.setAttribute('aria-valuenow', lp.h * 60 + lp.mi);
    this.orb.setAttribute('aria-valuetext', `${String(lp.h).padStart(2, '0')}:${String(lp.mi).padStart(2, '0')}`);

    let svg = `<path d="M ${g.cx - g.Rx} ${g.base} A ${g.Rx} ${g.Ry} 0 0 1 ${g.cx + g.Rx} ${g.base}"/>`;
    [[0, '00:00'], [0.25, '06:00'], [0.5, '12:00'], [0.75, '18:00'], [1, '24:00']].forEach(([f, label]) => {
      const p = this.pos(f * 1440, g);
      svg += `<text x="${p.x}" y="${p.y + 20}">${label}</text>`;
    });
    this.arc.innerHTML = svg;

    // Oscuridad (0 = mediodía, 1 = medianoche) y brillo naranja del amanecer/atardecer
    const night = (1 - Math.cos(2 * Math.PI * (t - 0.5))) / 2;
    const hr = t * 24, warm = Math.max(0, 1 - Math.abs(hr - 6) / 2.2, 1 - Math.abs(hr - 18) / 2.2);
    this.stage.style.setProperty('--night', night.toFixed(3));
    this.stage.style.setProperty('--warm', warm.toFixed(3));

    const sim = Math.abs(this.shift) > 30000;
    $('#sky-reset').hidden = !sim; $('#h-sim').hidden = !sim;
    if (sim) {
      const m = Math.round(this.shift / 60000), a = Math.abs(m);
      $('#h-sim').textContent = `⏱ Simulando ${m > 0 ? '+' : '−'}${Math.floor(a / 60)} h ${a % 60} min`;
    }
  }
};
