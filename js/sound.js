/* sound.js — Música de cada ciudad y alarma con sonido + animación.
   Archivos opcionales: assets/sounds/music/<id>.mp3 (uno por ciudad) y assets/sounds/alarm.mp3.
   Si no existe el sonido de alarma, se usa un pitido generado por el navegador. */

// ---------- MÚSICA POR CIUDAD ----------
const Music = {
  el: null, enabled: false, vol: 0.5, fadeTimer: null, wasPlaying: false,

  init() {
    this.vol = Store.get('music-vol', 0.5);
    this.el = $('#music');
    this.el.muted = !state.sound;                         // el botón 🔊/🔇 de arriba silencia también la música
    this.el.volume = this.vol;
    $('#mu-vol').value = this.vol;
    $('#mu-toggle').onclick = () => this.toggle();
    $('#mu-vol').oninput = e => { this.vol = +e.target.value; this.el.volume = this.vol; Store.set('music-vol', this.vol); };
    this.el.onplay = this.el.onpause = () => this.render();
    this.render();
  },

  render() {
    const playing = !this.el.paused;
    $('#mu-toggle').textContent = playing ? '♫ Música: sí' : '♫ Música: no';
    $('#mu-toggle').classList.toggle('primary', playing);
  },

  // El navegador solo deja sonar música después de un clic, por eso empieza apagada.
  toggle() {
    if (this.el.paused && !this.el.getAttribute('src')) { toast('Este país no tiene música propia todavía.', 'info'); return; }
    if (this.el.paused) { this.enabled = true; this.play(); Achievements.unlock('music'); }
    else { this.enabled = false; this.el.pause(); }
  },

  play() {
    if (!this.el.src) return;
    this.el.volume = 0;
    const p = this.el.play();
    if (!p) return;
    p.then(() => this.fadeTo(this.vol, 500)).catch(() => {
      this.el.volume = this.vol; this.enabled = false; this.render();
      const c = getCity(state.cityId);
      toast(`No hay música para ${c.name}. Guarda el archivo assets/sounds/music/${c.id}.mp3`, 'error');
    });
  },

  // Se llama al cambiar de ciudad: baja el volumen, cambia la canción y vuelve a subir.
  load(city) {
    if (city.music === false) {                              // países sin música propia: se detiene en silencio
      const stop = () => { this.el.pause(); this.el.removeAttribute('src'); this.el.load(); };
      if (this.enabled && !this.el.paused) this.fadeTo(0, 250, stop); else stop();
      return;
    }
    const change = () => { this.el.src = `assets/sounds/music/${city.id}.mp3`; if (this.enabled) this.play(); };
    if (this.enabled && !this.el.paused) this.fadeTo(0, 250, change); else change();
  },

  fadeTo(target, ms, done) {
    clearInterval(this.fadeTimer);
    const start = this.el.volume; let i = 0;
    this.fadeTimer = setInterval(() => {
      i++;
      this.el.volume = Math.min(1, Math.max(0, start + (target - start) * i / 10));
      if (i >= 10) { clearInterval(this.fadeTimer); if (done) done(); }
    }, ms / 10);
  },

  // Pausa la música mientras suena una alarma y la reanuda al detenerla.
  duck(on) {
    if (on) { this.wasPlaying = !this.el.paused; this.el.pause(); }
    else if (this.wasPlaying) { this.el.play().catch(() => {}); }
  }
};

// ---------- ALARMA: pantalla animada + sonido ----------
const Ring = {
  audio: null, beepTimer: null, titleTimer: null, oldTitle: '', active: false,

  init() {
    $('#ring-stop').onclick = () => this.stop();
    $('#al-test').onclick = () => this.start('🔔', 'Prueba de alarma', 'Así se verá y sonará tu alarma');
  },

  start(icon, title, sub) {
    this.cleanup();
    if (!this.active) Music.duck(true);
    this.active = true;
    $('#ring-icon').textContent = icon;
    $('#ring-title').textContent = title;
    $('#ring-sub').textContent = sub;
    $('#ring').hidden = false;
    $('#ring-stop').focus();
    if (state.sound) {
      this.audio = new Audio('assets/sounds/alarm.mp3');   // tu sonido (opcional)
      this.audio.loop = true;
      this.audio.onerror = () => this.useBeep();
      this.audio.play().catch(() => this.useBeep());       // si no existe, pitido del navegador
    }
    // El título de la pestaña parpadea para avisar aunque estés en otra pestaña
    this.oldTitle = document.title; let on = false;
    this.titleTimer = setInterval(() => { on = !on; document.title = on ? '⏰ ' + title : this.oldTitle; }, 800);
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  },

  useBeep() {
    if (this.beepTimer) return;
    beep(3);
    this.beepTimer = setInterval(() => beep(3), 2500);
  },

  cleanup() {
    if (this.audio) { this.audio.onerror = null; this.audio.pause(); this.audio = null; }
    clearInterval(this.beepTimer); this.beepTimer = null;
    clearInterval(this.titleTimer); this.titleTimer = null;
    if (this.oldTitle) document.title = this.oldTitle;
  },

  stop() {
    this.cleanup();
    $('#ring').hidden = true;
    this.active = false;
    Music.duck(false);
  }
};
