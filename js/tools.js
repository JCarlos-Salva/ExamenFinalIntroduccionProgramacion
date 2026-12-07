/* tools.js — Utilidades y herramientas: alarmas, cronómetro, temporizador y cuenta regresiva.
   Usa `state` (ajustes) que se define en app.js. */

// ---------- Utilidades compartidas ----------
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const pad = n => String(n).padStart(2, '0');

// Notificación visual. sticky=true se queda hasta que el usuario la cierre.
function toast(msg, type = 'info', sticky = false) {
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  const text = document.createElement('span');
  text.textContent = msg;                      // textContent evita inyectar HTML
  const close = document.createElement('button');
  close.textContent = '×';
  close.setAttribute('aria-label', 'Cerrar');
  close.onclick = () => t.remove();
  t.append(text, close);
  $('#toasts').append(t);
  if (!sticky) setTimeout(() => t.remove(), 4500);
}

// Sonido generado con Web Audio (no necesita archivos). Respeta el ajuste de sonido.
let audioCtx;
function beep(times = 3) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < times; i++) {
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.15;
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + i * 0.4);
      osc.stop(audioCtx.currentTime + i * 0.4 + 0.2);
    }
  } catch (e) { /* el navegador bloqueó el audio */ }
}

// mm:ss.cc (o h:mm:ss.cc) para el cronómetro
function fmtMs(ms) {
  const cs = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000) % 60, m = Math.floor(ms / 60000) % 60, h = Math.floor(ms / 3600000);
  return (h ? h + ':' : '') + pad(m) + ':' + pad(s) + '.' + pad(cs);
}

// ---------- ALARMAS ----------
const Alarms = {
  list: Store.get('alarms', []),

  init() {
    CITIES.forEach(c => $('#al-city').add(new Option(`${c.flag} ${c.name}`, c.id)));
    $('#al-city').value = (CITIES.find(c => c.tz === Clock.myTz) || { id: 'lima' }).id;   // por defecto, tu ciudad
    $('#al-form').addEventListener('submit', e => {
      e.preventDefault();
      const time = $('#al-time').value;
      if (!/^\d{2}:\d{2}$/.test(time)) return toast('Elige una hora válida para la alarma.', 'error');
      this.list.push({ id: Date.now(), time, cityId: $('#al-city').value, label: $('#al-label').value.trim(), active: true, lastKey: '' });
      this.save(); $('#al-label').value = ''; this.render();
      Achievements.unlock('alarm'); Stats.bump('alarms'); Progress.event('alarm', { why: 'Alarma creada' });
      toast('Alarma creada.', 'ok');
    });
    this.render();
  },

  save() { Store.set('alarms', this.list); },

  render() {
    const box = $('#al-list');
    box.innerHTML = '';
    if (!this.list.length) { box.innerHTML = '<p class="empty">Aún no tienes alarmas. Crea la primera arriba.</p>'; return; }
    this.list.forEach(a => {
      const c = getCity(a.cityId);
      const row = document.createElement('div');
      row.className = 'item' + (a.active ? '' : ' off');
      row.innerHTML = '<div class="xwrap xtime"><pre class="xm"></pre></div><div class="grow"><strong></strong><small></small></div>';
      XM.set($('.xm', row), a.time);
      $('strong', row).textContent = a.label || 'Alarma';
      $('small', row).textContent = `${c.flag} ${c.name} · ${Clock.utcLabel(c.tz)}`;
      const sw = document.createElement('button');
      sw.className = 'btn'; sw.textContent = a.active ? 'Activa' : 'Apagada';
      sw.onclick = () => { a.active = !a.active; this.save(); this.render(); };
      const del = document.createElement('button');
      del.className = 'btn'; del.textContent = 'Eliminar';
      del.onclick = () => { this.list = this.list.filter(x => x.id !== a.id); this.save(); this.render(); };
      row.append(sw, del);
      box.append(row);
    });
  },

  // Se llama cada segundo: compara la hora de cada alarma con la hora de su ciudad.
  tick() {
    this.list.forEach(a => {
      if (!a.active) return;
      const c = getCity(a.cityId), p = Clock.parts(c.tz);
      const key = `${p.y}-${p.mo}-${p.d} ${a.time}`;
      if (`${pad(p.h)}:${pad(p.mi)}` === a.time && a.lastKey !== key) {
        a.lastKey = key; this.save();
        Ring.start('🔔', a.label || 'Alarma', `${a.time} en ${c.name}`);
      }
    });
  }
};

// ---------- CRONÓMETRO ----------
const Stopwatch = {
  running: false, base: 0, startAt: 0, laps: [], timer: null,

  elapsed() { return this.base + (this.running ? performance.now() - this.startAt : 0); },

  init() {
    $('#sw-toggle').onclick = () => this.toggle();
    $('#sw-lap').onclick = () => this.lap();
    $('#sw-reset').onclick = () => this.reset();
    this.render();
  },

  toggle() {
    if (this.running) { this.base = this.elapsed(); this.running = false; clearInterval(this.timer); }
    else { this.startAt = performance.now(); this.running = true; this.timer = setInterval(() => this.render(), 40); }
    this.render();
  },

  lap() {
    const total = this.elapsed(), prev = this.laps.length ? this.laps[0].total : 0;
    this.laps.unshift({ total, split: total - prev });   // la vuelta más reciente va primero
    Achievements.unlock('lap'); Stats.bump('laps');
    this.render();
  },

  reset() { clearInterval(this.timer); this.running = false; this.base = 0; this.laps = []; this.render(); },

  render() {
    XM.set($('#sw-display'), fmtMs(this.elapsed()));
    $('#sw-toggle').textContent = this.running ? 'Pausar' : (this.base ? 'Continuar' : 'Iniciar');
    $('#sw-lap').disabled = !this.running;
    const ol = $('#sw-laps');
    ol.innerHTML = '';
    this.laps.forEach((l, i) => {
      const li = document.createElement('li');
      li.textContent = `Vuelta ${this.laps.length - i} · ${fmtMs(l.split)} · total ${fmtMs(l.total)}`;
      ol.append(li);
    });
  }
};

// ---------- TEMPORIZADOR ----------
const Timer = {
  mode: 'idle',            // idle | running | paused
  remaining: 0, endAt: 0, interval: null,

  init() {
    $('#t-toggle').onclick = () => this.toggle();
    $('#t-reset').onclick = () => this.reset();
    ['#t-h', '#t-m', '#t-s'].forEach(id => $(id).addEventListener('input', () => { if (this.mode === 'idle') this.render(); }));
    this.render();
  },

  // Lee y corrige (clamp) lo que escribió el usuario
  inputMs() {
    const read = (id, max) => Math.min(max, Math.max(0, parseInt($(id).value, 10) || 0));
    return ((read('#t-h', 99) * 60 + read('#t-m', 59)) * 60 + read('#t-s', 59)) * 1000;
  },

  toggle() {
    if (this.mode === 'running') {
      this.remaining = this.endAt - Date.now(); this.mode = 'paused'; clearInterval(this.interval);
    } else {
      if (this.mode === 'idle') {
        this.remaining = this.inputMs();
        if (this.remaining <= 0) return toast('Configura al menos 1 segundo.', 'error');
      }
      this.endAt = Date.now() + this.remaining; this.mode = 'running';
      this.interval = setInterval(() => this.step(), 200);
    }
    this.render();
  },

  step() {
    this.remaining = this.endAt - Date.now();
    if (this.remaining <= 0) {
      clearInterval(this.interval); this.mode = 'idle'; this.remaining = 0;
      Ring.start('⏳', '¡Temporizador finalizado!', 'Se acabó el tiempo');
    }
    this.render();
  },

  reset() { clearInterval(this.interval); this.mode = 'idle'; this.remaining = 0; this.render(); },

  render() {
    const ms = this.mode === 'idle' ? this.inputMs() : Math.max(0, this.remaining);
    const s = Math.ceil(ms / 1000);
    XM.set($('#t-display'), `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`);
    $('#t-toggle').textContent = this.mode === 'running' ? 'Pausar' : (this.mode === 'paused' ? 'Continuar' : 'Iniciar');
    ['#t-h', '#t-m', '#t-s'].forEach(id => { $(id).disabled = this.mode !== 'idle'; });
  }
};

// ---------- CUENTA REGRESIVA ----------
const Countdown = {
  list: Store.get('countdowns', []),
  notified: {},

  init() {
    $('#cd-form').addEventListener('submit', e => { e.preventDefault(); this.add($('#cd-name').value.trim(), $('#cd-date').value); });
    $('#cd-ny').onclick = () => {
      const y = new Date().getFullYear() + 1;
      this.add('Año Nuevo ' + y, `${y}-01-01T00:00`);
    };
    this.render();
  },

  add(name, dateStr) {
    const ts = new Date(dateStr).getTime();
    if (!name) return toast('Escribe el nombre del evento.', 'error');
    if (isNaN(ts)) return toast('Elige una fecha y hora válidas.', 'error');
    if (ts <= Date.now()) return toast('La fecha debe estar en el futuro.', 'error');
    this.list.push({ id: Date.now(), name, ts });
    this.list.sort((a, b) => a.ts - b.ts);
    Store.set('countdowns', this.list);
    $('#cd-name').value = '';
    this.render();
  },

  render() {
    const box = $('#cd-list');
    box.innerHTML = '';
    if (!this.list.length) { box.innerHTML = '<p class="empty">No hay eventos. Añade uno o usa “Próximo Año Nuevo”.</p>'; return; }
    this.list.forEach(ev => {
      const row = document.createElement('div');
      row.className = 'item'; row.dataset.id = ev.id;
      row.innerHTML = '<div class="grow"><strong></strong><small></small></div><div class="units"></div>';
      $('strong', row).textContent = ev.name;
      $('small', row).textContent = new Date(ev.ts).toLocaleString('es', { dateStyle: 'full', timeStyle: 'short' });
      const del = document.createElement('button');
      del.className = 'btn'; del.textContent = 'Eliminar';
      del.onclick = () => { this.list = this.list.filter(x => x.id !== ev.id); Store.set('countdowns', this.list); this.render(); };
      row.append(del);
      box.append(row);
    });
    this.tick();
  },

  tick() {
    this.list.forEach(ev => {
      const row = $(`.item[data-id="${ev.id}"]`);
      if (!row) return;
      const left = ev.ts - Date.now();
      if (left <= 0) {
        $('.units', row).textContent = '¡Llegó el momento!';
        if (!this.notified[ev.id]) { this.notified[ev.id] = true; Ring.start('🎉', ev.name, '¡Llegó el momento!'); Confetti.burst(); }
        return;
      }
      const s = Math.floor(left / 1000);
      const parts = [[Math.floor(s / 86400), 'días'], [Math.floor(s / 3600) % 24, 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 's']];
      $('.units', row).innerHTML = parts.map(([n, u]) => `<span><div class="xwrap"><pre class="xm" style="--n:${XM.draw(pad(n)).width}">${XM.draw(pad(n)).html}</pre></div>${u}</span>`).join('');
    });
  }
};
