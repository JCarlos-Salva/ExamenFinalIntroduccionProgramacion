/* focus.js — Modo concentración: temporizador Pomodoro (concentración y descansos), sonido ambiental y estadísticas.
   El tiempo se calcula con la hora real de fin (endAt), así sigue exacto aunque la pestaña esté en segundo plano.
   Las sesiones se cuentan SOLO cuando el bloque de concentración se completa (saltar o reiniciar no suma). */
const FOCUS_DEFAULTS = { focus: 25, short: 5, long: 15, every: 4, goal: 4, sound: 'off', vol: 0.4, only: true, auto: false };

const Focus = {
  data: Object.assign({ cfg: {}, days: {}, log: [], best: 0, totalN: 0, totalMin: 0 }, Store.get('focus', {})),
  s: { phase: 'focus', running: false, endAt: 0, remaining: 0, total: 0, done: 0 },   // done = concentraciones completadas en el ciclo
  timer: null, preview: false,
  PHASES: { focus: { icon: '🍅', label: 'Concentración' }, short: { icon: '☕', label: 'Descanso corto' }, long: { icon: '🌴', label: 'Descanso largo' } },

  cfg() { return Object.assign({}, FOCUS_DEFAULTS, this.data.cfg); },
  clamp(v, lo, hi, def) { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== '' ? Math.min(hi, Math.max(lo, n)) : def; },
  minutes(phase = this.s.phase) { return this.cfg()[phase]; },

  // ---------- Reglas del ciclo ----------
  // Después de concentrarte toca descanso corto; tras la cuarta (configurable) sesión, descanso largo; después de un descanso, concentración
  nextPhase(phase, done, every) { return phase === 'focus' ? (done >= every ? 'long' : 'short') : 'focus'; },

  // ---------- Estadísticas ----------
  dayKey(d = new Date()) { return Clock.dayKey(Clock.myTz, d); },          // las claves de fecha viven en Clock (las comparte con Progress)
  shiftKey(key, delta) { return Clock.shiftKey(key, delta); },
  today() { return this.data.days[this.dayKey()] || { n: 0, min: 0 }; },

  // Días seguidos con al menos una sesión. Sigue vivo si la última fue hoy o ayer.
  streak(todayKey = this.dayKey()) {
    let key = this.data.days[todayKey] && this.data.days[todayKey].n ? todayKey : this.shiftKey(todayKey, -1), n = 0;
    while (this.data.days[key] && this.data.days[key].n) { n++; key = this.shiftKey(key, -1); }
    return n;
  },

  // Minutos de concentración de los últimos 7 días (el último es hoy)
  week(todayKey = this.dayKey()) {
    return Array.from({ length: 7 }, (_, i) => {
      const key = this.shiftKey(todayKey, i - 6), [y, m, d] = key.split('-').map(Number);
      return { key, label: new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('es', { weekday: 'short', timeZone: 'UTC' }), min: (this.data.days[key] || { min: 0 }).min };
    });
  },

  fmtMin(min) { return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`; },

  tiles() {
    const t = this.today(), goal = this.cfg().goal, wk = this.week().reduce((a, d) => a + d.min, 0);
    const bestDay = Math.max(0, ...Object.values(this.data.days).map(d => d.min));
    return [
      { icon: '🍅', value: `${t.n}/${goal}`, label: 'Sesiones de hoy' },
      { icon: '⏳', value: this.fmtMin(t.min), label: 'Concentrado hoy' },
      { icon: '🔥', value: `${this.streak()} ${this.streak() === 1 ? 'día' : 'días'}`, label: 'Racha actual' },
      { icon: '🏆', value: `${Math.max(this.data.best, this.streak())} ${Math.max(this.data.best, this.streak()) === 1 ? 'día' : 'días'}`, label: 'Mejor racha' },
      { icon: '📅', value: this.fmtMin(wk), label: 'Últimos 7 días' },
      { icon: '⭐', value: this.fmtMin(bestDay), label: 'Mejor día' },
      { icon: '📈', value: this.data.totalN, label: 'Sesiones en total' },
      { icon: '🕒', value: this.fmtMin(this.data.totalMin), label: 'Tiempo total' }
    ];
  },

  addSession(minutes, label, when = Date.now()) {
    const key = this.dayKey(new Date(when)), day = this.data.days[key] || (this.data.days[key] = { n: 0, min: 0 });
    day.n++; day.min += minutes;
    this.data.totalN++; this.data.totalMin += minutes;
    this.data.log = [{ ts: when, min: minutes, label: label || '' }, ...this.data.log].slice(0, 20);
    this.data.best = Math.max(this.data.best, this.streak(key));
    this.save();
    Progress.event('focus', { why: 'Sesión de concentración' });
    Achievements.unlock('focus1');
    if (this.data.totalN >= 10) Achievements.unlock('focus10');
  },

  save() {
    const keep = Object.keys(this.data.days).sort().slice(-90);                // solo se guardan los últimos 90 días
    Object.keys(this.data.days).forEach(k => { if (!keep.includes(k)) delete this.data.days[k]; });
    Store.set('focus', this.data);
  },
  saveRun() { Store.set('focus-run', { ...this.s, label: ($('#fo-label') || {}).value || '' }); },   // 'focus-run' NO se sincroniza con MySQL

  // ---------- Temporizador ----------
  setPhase(phase) {
    this.s.phase = phase; this.s.running = false;
    this.s.total = this.s.remaining = this.minutes(phase) * 60000;
    this.applyAmbient(); this.saveRun(); this.render();
  },

  start() {
    if (this.s.running) return;
    if (this.s.remaining <= 0) this.s.remaining = this.s.total = this.minutes() * 60000;
    this.s.endAt = Date.now() + this.s.remaining; this.s.running = true;
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 250);
    this.applyAmbient(); this.saveRun(); this.render();
  },

  pause() {
    if (!this.s.running) return;
    this.s.remaining = Math.max(0, this.s.endAt - Date.now()); this.s.running = false;
    clearInterval(this.timer);
    this.applyAmbient(); this.saveRun(); this.render();
  },

  toggle() { if (this.s.running) this.pause(); else this.start(); },
  reset() { clearInterval(this.timer); this.setPhase(this.s.phase); },

  // Saltar a la fase siguiente SIN contar la sesión
  skip() {
    clearInterval(this.timer);
    const next = this.nextPhase(this.s.phase, this.s.done, this.cfg().every);
    if (this.s.phase === 'long') this.s.done = 0;
    this.setPhase(next);
  },

  tick() {
    if (!this.s.running) return;
    this.s.remaining = this.s.endAt - Date.now();
    if (this.s.remaining <= 0) this.complete(); else this.render();
  },

  complete() {
    clearInterval(this.timer);
    const was = this.s.phase, label = ($('#fo-label') || {}).value || '';
    if (was === 'focus') { this.addSession(Math.round(this.s.total / 60000), label.trim().slice(0, 60)); this.s.done++; }
    const next = this.nextPhase(was, this.s.done, this.cfg().every);
    if (was === 'long') this.s.done = 0;
    this.notify(was === 'focus' ? '🍅 ¡Concentración completada!' : '⏰ ¡Fin del descanso!', next === 'focus' ? 'Es hora de concentrarte.' : `Toca ${this.PHASES[next].label.toLowerCase()}.`);
    this.setPhase(next);
    if (this.cfg().auto) this.start();
  },

  notify(title, body) {
    toast(`${title} ${body}`, 'ok'); beep(2);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') { try { new Notification(title, { body }); } catch (e) { /* algunos móviles no lo permiten */ } }
  },

  // Texto para la pestaña del navegador mientras corre el temporizador
  title() {
    if (!this.s.running) return null;
    const sec = Math.max(0, Math.ceil((this.s.endAt - Date.now()) / 1000));
    return `${this.PHASES[this.s.phase].icon} ${pad(Math.floor(sec / 60))}:${pad(sec % 60)} · ${this.PHASES[this.s.phase].label}`;
  },

  // ---------- Sonido ambiental ----------
  // Suena si el temporizador corre (y, si está activado, solo durante la concentración) o si se está probando
  applyAmbient() {
    const c = this.cfg(), timerWants = this.s.running && (!c.only || this.s.phase === 'focus');
    Ambient.setVolume(c.vol);
    if (c.sound !== 'off' && (timerWants || this.preview)) Ambient.start(c.sound); else Ambient.stop();
  },

  // ---------- Pantalla ----------
  init() {
    const c = this.cfg();
    Ambient.vol = c.vol; Ambient.muted = !state.sound;
    // Estado guardado: se retoma si el temporizador sigue vigente
    const run = Store.get('focus-run', null);
    this.s.done = run && Number.isInteger(run.done) ? Math.min(run.done, c.every) : 0;
    this.s.phase = run && this.PHASES[run.phase] ? run.phase : 'focus';
    this.s.total = this.minutes() * 60000; this.s.remaining = this.s.total;
    if (run && run.label) $('#fo-label').value = String(run.label).slice(0, 60);
    if (run && run.running && run.endAt > Date.now()) {
      this.s.total = run.total || this.s.total; this.s.endAt = run.endAt; this.s.remaining = run.endAt - Date.now(); this.s.running = true;
      this.timer = setInterval(() => this.tick(), 250);
    } else if (run && !run.running && run.remaining > 0 && run.total === this.s.total) this.s.remaining = run.remaining;   // estaba en pausa

    $('#fo-toggle').onclick = () => this.toggle();
    $('#fo-skip').onclick = () => this.skip();
    $('#fo-reset').onclick = () => this.reset();
    $('#fo-label').addEventListener('input', () => this.saveRun());
    $$('#fo-phases button').forEach(b => { b.onclick = () => { if (this.s.running) { toast('Pausa el temporizador para cambiar de fase.', 'info'); return; } this.setPhase(b.dataset.phase); }; });

    // Sonido ambiental
    Object.entries(Ambient.KINDS).forEach(([k, name]) => $('#fo-sound').add(new Option(name, k)));
    $('#fo-sound').value = c.sound; $('#fo-vol').value = c.vol; $('#fo-only').checked = c.only; $('#fo-auto').checked = c.auto;
    $('#fo-sound').onchange = e => { this.data.cfg.sound = e.target.value; this.save(); this.applyAmbient(); this.render(); };
    $('#fo-vol').oninput = e => { this.data.cfg.vol = Number(e.target.value); Ambient.setVolume(this.data.cfg.vol); this.save(); };
    $('#fo-only').onchange = e => { this.data.cfg.only = e.target.checked; this.save(); this.applyAmbient(); };
    $('#fo-auto').onchange = e => { this.data.cfg.auto = e.target.checked; this.save(); };
    $('#fo-preview').onclick = () => { this.preview = !this.preview; this.applyAmbient(); this.render(); };
    if (!Ambient.supported()) { $('#fo-sound').disabled = true; $('#fo-preview').hidden = true; }

    // Avisos del navegador (solo si el navegador los permite)
    if (typeof Notification === 'undefined') $('#fo-notif').hidden = true;
    else $('#fo-notif').onclick = () => Notification.requestPermission().then(() => this.render());

    // Ajustes de duración
    [['fo-c-focus', 'focus', 1, 120], ['fo-c-short', 'short', 1, 60], ['fo-c-long', 'long', 1, 90], ['fo-c-every', 'every', 2, 10], ['fo-c-goal', 'goal', 1, 20]].forEach(([id, key, lo, hi]) => {
      $('#' + id).value = c[key];
      $('#' + id).addEventListener('change', e => {
        const v = this.clamp(e.target.value, lo, hi, FOCUS_DEFAULTS[key]);
        e.target.value = v; this.data.cfg[key] = v; this.save();
        if (!this.s.running && key === this.s.phase) this.setPhase(this.s.phase); else this.render();
      });
    });
    this.applyAmbient();
    this.render();
  },

  render() {
    const c = this.cfg(), s = this.s, sec = Math.max(0, Math.ceil(s.remaining / 1000));
    XM.set($('#fo-clock'), `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`);
    $('#fo-ring').style.strokeDashoffset = 326.7 * (s.total ? 1 - Math.max(0, s.remaining) / s.total : 0);
    $('#view-focus').dataset.phase = s.phase;
    $$('#fo-phases button').forEach(b => { b.classList.toggle('on', b.dataset.phase === s.phase); b.textContent = `${this.PHASES[b.dataset.phase].icon} ${this.PHASES[b.dataset.phase].label}`; });
    $('#fo-toggle').textContent = s.running ? '⏸ Pausar' : (s.remaining < s.total ? '▶ Continuar' : '▶ Iniciar');
    $('#fo-cycle').textContent = `${'🍅'.repeat(Math.min(s.done, c.every))}${'⚪'.repeat(Math.max(0, c.every - s.done))} · ${s.done} de ${c.every} sesiones para el descanso largo`;
    const t = this.today(), pct = Math.min(100, t.n / c.goal * 100);
    $('#fo-goal-bar').style.width = pct + '%';
    $('#fo-goal-txt').textContent = t.n >= c.goal ? `🎉 ¡Meta de hoy cumplida! ${t.n} de ${c.goal} sesiones` : `Meta de hoy: ${t.n} de ${c.goal} sesiones`;
    $('#fo-preview').textContent = this.preview ? '⏹ Detener sonido' : '🎧 Escuchar sonido';
    if (typeof Notification !== 'undefined') $('#fo-notif').textContent = Notification.permission === 'granted' ? '🔔 Avisos activados' : (Notification.permission === 'denied' ? '🔕 Avisos bloqueados en el navegador' : '🔔 Activar avisos del navegador');
    $('#fo-tiles').innerHTML = this.tiles().map(x => `<div class="tile"><span class="ic">${x.icon}</span><strong>${x.value}</strong><small>${x.label}</small></div>`).join('');
    const wk = this.week(), max = Math.max(30, ...wk.map(d => d.min));
    $('#fo-chart').innerHTML = '<div class="bars">' + wk.map(d => `<div class="bcol"><span class="bval">${d.min}</span><div class="bar" style="height:${Math.max(3, d.min / max * 100)}%"></div><small>${d.label}</small></div>`).join('') + '</div><p class="hint">Minutos de concentración por día.</p>';
    const log = $('#fo-log'); log.innerHTML = '';
    if (!this.data.log.length) { log.innerHTML = '<p class="empty">Aún no completas ninguna sesión. Pulsa Iniciar y concéntrate un bloque.</p>'; return; }
    this.data.log.slice(0, 5).forEach(e => {
      const row = document.createElement('div');
      row.className = 'item'; row.innerHTML = '<div class="grow"><strong></strong><small></small></div>';
      $('strong', row).textContent = e.label || 'Sesión de concentración';                  // textContent: el texto escrito nunca se interpreta como HTML
      $('small', row).textContent = `${new Date(e.ts).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })} · ${e.min} min`;
      log.append(row);
    });
  }
};
