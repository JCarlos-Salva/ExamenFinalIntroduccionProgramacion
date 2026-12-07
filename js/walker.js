/* walker.js — Personaje de píxeles (hecho con X) que camina por el escenario de cada ciudad.
   - Camina de lado a lado y da media vuelta en los bordes (más lento de noche).
   - Cada ciudad tiene su propio objeto sobre la cabeza (campo "icon" en cities.js).
   - Al hacer clic salta y habla: saludo según la hora local, dato de la ciudad y cuánto falta para medianoche.
   Usa requestAnimationFrame: el navegador lo llama antes de cada cuadro de pantalla (~60 veces por segundo). */
const Walker = {
  // Dos cuadros de animación (7 filas x 5 columnas). Se alternan para dar la sensación de caminar.
  frames: [
    [' XXX ', ' XXX ', 'XXXXX', '  X  ', ' XXX ', ' X X ', 'X   X'],
    [' XXX ', ' XXX ', ' XXX ', '  X  ', ' XXX ', '  X  ', '  X  ']
  ],
  x: -40, dir: 1, idle: 0, clock: 0, frame: -1, last: 0, msgIndex: 0, hideTimer: null,

  init() {
    this.el = $('#walker');
    this.sprite = $('#wsprite');
    this.bubble = $('#bubble');
    this.stage = $('#stage');
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;   // respeta a quien no quiere animaciones
    this.el.addEventListener('click', () => this.talk());
    this.draw(0);
    // Cada ~28 s, si nadie le habla, comenta algo por su cuenta para que el escenario se sienta vivo
    setInterval(() => {
      if (this.idle <= 0 && this.bubble.hidden && !document.hidden && document.body.dataset.view === 'home') this.chatter();
    }, 28000);
    requestAnimationFrame(t => { this.last = t; this.loop(t); });
  },

  // Convierte un cuadro (texto) en casillas <b>, igual que el reloj de X.
  draw(f) {
    if (f === this.frame) return;
    this.frame = f;
    this.sprite.innerHTML = this.frames[f]
      .map(row => '<div class="xr">' + [...row].map(c => (c === 'X' ? '<b>X</b>' : '<b></b>')).join('') + '</div>')
      .join('');
  },

  // Al cambiar de ciudad el personaje entra caminando desde la izquierda con su objeto.
  enter(city) {
    $('#prop').textContent = city.icon;
    this.x = -40; this.dir = 1; this.idle = 0;
    this.say(`¡Bienvenido a ${city.name}! ${city.flag}`, 2500, false);
  },

  say(text, ms = 4500, stop = true) {
    this.bubble.textContent = text;
    this.bubble.hidden = false;
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => { this.bubble.hidden = true; }, ms);
    if (stop) this.idle = ms / 1000;          // se queda quieto mientras habla
  },

  // Frases espontáneas: la hora de otra ciudad o una sugerencia de la app
  chatter() {
    const o = CITIES[Math.floor(Math.random() * CITIES.length)];
    const tips = [
      `En ${o.flag} ${o.name} ahora son las ${Clock.hms(o.tz, state.h12, false).text}.`,
      '¿Ya probaste el Desafío horario? 🎮',
      'Pulsa 🌍 Vuelta al mundo y yo te cuento cada ciudad.',
      'Haz clic en mí, ¡me encanta hablar! 😄',
      'Mira el Mapa mundial: la sombra es la noche real. 🌙'
    ];
    this.say(tips[Math.floor(Math.random() * tips.length)], 4500, false);
  },

  // Celebración (la usan los logros): el personaje salta y muestra un mensaje
  cheer(text) {
    this.say(text, 3500, false);
    const body = $('#wbody');
    body.classList.remove('jump'); void body.offsetWidth; body.classList.add('jump');
  },

  talk() {
    Achievements.talk(); Progress.event('talk');
    const c = getCity(state.cityId), p = Clock.parts(c.tz);
    const greet = p.h < 12 ? 'Buenos días' : p.h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const left = 24 * 60 - (p.h * 60 + p.mi);
    const msgs = [
      `¡${greet} desde ${c.name}! ${c.icon} Allí son las ${pad(p.h)}:${pad(p.mi)}.`,
      c.info,
      `En ${c.name} faltan ${Math.floor(left / 60)} h ${left % 60} min para la medianoche.`
    ];
    this.say(msgs[this.msgIndex++ % msgs.length]);
    const body = $('#wbody');
    body.classList.remove('jump'); void body.offsetWidth; body.classList.add('jump');   // reinicia el salto
  },

  loop(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    const stageW = this.stage.clientWidth, maxX = Math.max(0, stageW - 44);
    const night = document.body.dataset.dn === 'night';

    if (this.idle > 0) { this.idle -= dt; this.draw(1); }
    else if (!this.reduced) {
      this.x += this.dir * (night ? 38 : 70) * dt;                 // píxeles por segundo
      if (this.x > maxX) { this.x = maxX; this.dir = -1; }
      else if (this.x < 0 && this.dir < 0) { this.x = 0; this.dir = 1; }
      this.clock += dt;
      this.draw(Math.floor(this.clock / 0.22) % 2);                // cambia de cuadro cada 0,22 s
    }

    this.el.style.transform = `translateX(${this.x}px)`;
    this.sprite.style.transform = this.dir < 0 ? 'scaleX(-1)' : '';
    if (!this.bubble.hidden) {                                     // evita que el globo se salga del escenario
      const center = this.x + 22, half = 115;
      const shift = Math.max(0, half - center) - Math.max(0, center + half - stageW);
      this.el.style.setProperty('--bshift', shift + 'px');
    }
    requestAnimationFrame(n => this.loop(n));
  }
};
