/* quests.js — Gamificación: XP, niveles, misiones diarias, retos semanales y recompensas.
   Se apoya en lo que ya existe: cada módulo avisa con Progress.event(tipo, datos) y aquí se decide cuánto XP da y qué misión avanza.
   Todo se calcula en el navegador (no hay ranking de XP, así que no hace falta validarlo en el servidor). */
const Progress = {
  data: Object.assign({ xp: 0, log: [], daily: null, weekly: null, caps: null, perfect: 0, skin: 'classic', avatar: 'initial', migrated: false }, Store.get('progress', {})),
  ready: false,

  // ---------- XP directo por acciones (con tope diario para que repetir no dé XP infinito) ----------
  RULES: {
    stamp: { xp: () => 20, desc: 'Sello nuevo en el pasaporte: +20 XP' },
    quiz:  { xp: o => Math.max(0, Math.round((o.points || 0) / 10)), cap: 5, desc: 'Desafío horario: tus puntos ÷ 10 (hasta 5 partidas al día)' },
    focus: { xp: () => 15, cap: 8, desc: 'Sesión de concentración completa: +15 XP (hasta 8 al día)' },
    trip:  { xp: () => 10, cap: 3, desc: 'Viaje guardado: +10 XP (hasta 3 al día)' },
    alarm: { xp: () => 5, cap: 3, desc: 'Alarma creada: +5 XP (hasta 3 al día)' }
  },
  ACHIEVEMENT_XP: 50, PERFECT_DAY_XP: 25,

  // ---------- Misiones diarias (3 por día) y retos semanales (2 por semana) ----------
  // type = evento que las hace avanzar · goal = meta · unique = cuenta solo elementos distintos (key) · sum = suma ese dato en vez de contar de 1 en 1
  DAILY: [
    { id: 'd-city3', type: 'city', unique: true, goal: 3, xp: 20, text: 'Abre 3 ciudades o países distintos' },
    { id: 'd-stamp', type: 'stamp', goal: 1, xp: 25, text: 'Consigue un sello nuevo en tu pasaporte' },
    { id: 'd-quiz', type: 'quiz', goal: 1, xp: 20, text: 'Completa el Desafío horario' },
    { id: 'd-quiz6', type: 'quiz', goal: 1, xp: 30, when: o => o.correct >= 6, text: 'Acierta 6 o más en el Desafío horario' },
    { id: 'd-focus2', type: 'focus', goal: 2, xp: 30, text: 'Completa 2 sesiones de concentración' },
    { id: 'd-trip', type: 'trip', goal: 1, xp: 20, text: 'Guarda un viaje en el Planificador' },
    { id: 'd-finder', type: 'finder', goal: 1, xp: 15, text: 'En Amanecer, mira el mundo 6 horas o más hacia adelante' },
    { id: 'd-sky', type: 'sky', goal: 1, xp: 10, text: 'Arrastra el sol para cambiar la hora' },
    { id: 'd-talk3', type: 'talk', goal: 3, xp: 15, text: 'Habla 3 veces con el personaje' },
    { id: 'd-alarm', type: 'alarm', goal: 1, xp: 10, text: 'Crea una alarma' }
  ],
  WEEKLY: [
    { id: 'w-stamp5', type: 'stamp', goal: 5, xp: 120, text: 'Consigue 5 sellos nuevos' },
    { id: 'w-focus10', type: 'focus', goal: 10, xp: 150, text: 'Completa 10 sesiones de concentración' },
    { id: 'w-quiz5', type: 'quiz', goal: 5, xp: 100, text: 'Juega 5 partidas del Desafío horario' },
    { id: 'w-quizpts', type: 'quiz', sum: 'points', goal: 2500, xp: 120, text: 'Suma 2500 puntos en el Desafío horario' },
    { id: 'w-city10', type: 'city', unique: true, goal: 10, xp: 100, text: 'Abre 10 ciudades o países distintos' },
    { id: 'w-trip3', type: 'trip', goal: 3, xp: 80, text: 'Guarda 3 viajes en el Planificador' },
    { id: 'w-talk15', type: 'talk', goal: 15, xp: 60, text: 'Habla 15 veces con el personaje' }
  ],

  // ---------- Recompensas por nivel ----------
  SKINS: [
    { id: 'classic', name: 'Clásico', color: null, level: 1 }, { id: 'cyan', name: 'Cian', color: '#4fd8ff', level: 2 },
    { id: 'pink', name: 'Rosa', color: '#ff6fb5', level: 4 }, { id: 'green', name: 'Verde', color: '#5de08a', level: 6 }, { id: 'gold', name: 'Dorado', color: '#ffd23f', level: 9 }
  ],
  AVATARS: [
    { id: 'initial', name: 'Tu inicial', emoji: null, level: 1 }, { id: 'compass', name: 'Brújula', emoji: '🧭', level: 3 },
    { id: 'rocket', name: 'Cohete', emoji: '🚀', level: 5 }, { id: 'owl', name: 'Búho', emoji: '🦉', level: 8 }, { id: 'crown', name: 'Corona', emoji: '👑', level: 12 }
  ],
  TITLES: [[1, 'Novato'], [3, 'Viajero'], [6, 'Navegante'], [10, 'Capitán'], [15, 'Maestro del tiempo'], [20, 'Leyenda']],

  // ---------- Niveles: el nivel L empieza en 50·L·(L−1) XP (nivel 2 = 100, nivel 3 = 300, nivel 5 = 1000, nivel 10 = 4500) ----------
  xpAt(level) { return 50 * level * (level - 1); },
  levelFor(xp) {
    let l = Math.max(1, Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2));
    while (this.xpAt(l + 1) <= xp) l++;
    while (l > 1 && this.xpAt(l) > xp) l--;
    return l;
  },
  level() { return this.levelFor(this.data.xp); },
  title(level = this.level()) { return [...this.TITLES].reverse().find(t => level >= t[0])[1]; },

  // ---------- Elegir misiones: mismo día = mismas misiones (se sortean con una semilla de la fecha, sin servidor) ----------
  hash(text) { let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; },
  rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  pick(pool, n, seedText) {
    const r = this.rng(this.hash(seedText)), a = [...pool];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n).map(m => m.id);
  },

  today() { return Clock.dayKey(Clock.myTz); },

  // Si cambió el día o la semana, se sortean misiones nuevas y se reinician los contadores
  rollover() {
    const day = this.today(), week = Clock.weekStart(day);
    if (!this.data.daily || this.data.daily.date !== day) this.data.daily = { date: day, ids: this.pick(this.DAILY, 3, 'd' + day), counts: {}, seen: {}, done: [], bonus: false };
    if (!this.data.weekly || this.data.weekly.week !== week) this.data.weekly = { week, ids: this.pick(this.WEEKLY, 2, 'w' + week), counts: {}, seen: {}, done: [] };
    if (!this.data.caps || this.data.caps.date !== day) this.data.caps = { date: day, counts: {} };
  },

  // ---------- Eventos: así avisan los demás módulos ----------
  event(type, o = {}) {
    this.rollover();
    let changed = false;
    const rule = this.RULES[type];
    if (rule) {                                                       // XP directo, con tope diario
      const used = this.data.caps.counts[type] || 0;
      if (used < (rule.cap || Infinity)) { this.data.caps.counts[type] = used + 1; changed = true; this.addXp(rule.xp(o), o.why || rule.desc.split(':')[0]); }
    }
    [['daily', this.DAILY], ['weekly', this.WEEKLY]].forEach(([scope, pool]) => {
      const st = this.data[scope];
      st.ids.forEach(id => {
        const m = pool.find(x => x.id === id);
        if (!m || m.type !== type || st.done.includes(id) || (m.when && !m.when(o))) return;
        if (m.unique) {                                               // cuenta solo elementos distintos (por ejemplo, ciudades)
          const seen = st.seen[id] = st.seen[id] || [];
          if (!o.key || seen.includes(o.key)) return;
          seen.push(o.key);
        }
        st.counts[id] = (st.counts[id] || 0) + (m.sum ? Number(o[m.sum]) || 0 : 1);
        changed = true;
        if (st.counts[id] >= m.goal) {
          st.done.push(id);
          toast(`${scope === 'daily' ? '🎯 Misión cumplida' : '🏆 Reto semanal cumplido'}: ${m.text} · +${m.xp} XP`, 'ok');
          this.addXp(m.xp, `${scope === 'daily' ? 'Misión' : 'Reto'}: ${m.text}`);
        }
      });
    });
    const d = this.data.daily;
    if (!d.bonus && d.done.length === d.ids.length) {                 // las 3 misiones del día
      d.bonus = true; this.data.perfect++; changed = true;
      toast(`🌟 ¡Día perfecto! Cumpliste las ${d.ids.length} misiones · +${this.PERFECT_DAY_XP} XP`, 'ok');
      this.addXp(this.PERFECT_DAY_XP, '¡Día perfecto!');
    }
    if (changed) { this.save(); this.renderIfOpen(); }
  },

  addXp(n, why) {
    if (!(n > 0)) return;
    const before = this.level();
    this.data.xp += n;
    this.data.log = [{ ts: Date.now(), xp: n, why }, ...this.data.log].slice(0, 30);
    this.save();
    const after = this.level();
    this.chip();
    if (after > before && this.ready) this.levelUp(before, after);
    this.renderIfOpen();
  },

  levelUp(before, after) {
    const won = [...this.SKINS, ...this.AVATARS].filter(r => r.level > before && r.level <= after);
    toast(`🎉 ¡Nivel ${after}! ${this.title(after)}` + (won.length ? ` · Recompensa: ${won.map(r => r.name).join(', ')}` : ''), 'ok');
    Confetti.burst(); Walker.cheer(`¡Nivel ${after}! 🎖️`);
    if (after >= 5) Achievements.unlock('lvl5');
    if (after >= 10) Achievements.unlock('lvl10');
  },

  save() { Store.set('progress', this.data); },

  // ---------- Recompensas ----------
  avatarEmoji() { const a = this.AVATARS.find(x => x.id === this.data.avatar); return a && a.level <= this.level() ? a.emoji : null; },
  applyCosmetics() {
    const s = this.SKINS.find(x => x.id === this.data.skin), w = $('#walker');
    if (!w) return;
    if (s && s.color && s.level <= this.level()) w.style.setProperty('--skin', s.color); else w.style.removeProperty('--skin');
  },
  choose(kind, id) {
    const r = (kind === 'skin' ? this.SKINS : this.AVATARS).find(x => x.id === id);
    if (!r) return;
    if (r.level > this.level()) { toast(`🔒 "${r.name}" se desbloquea en el nivel ${r.level}.`, 'info'); return; }
    this.data[kind === 'skin' ? 'skin' : 'avatar'] = id;
    this.save(); this.applyCosmetics(); this.render();
  },

  // ---------- Inicio ----------
  init() {
    if (!this.data.migrated) {                                         // XP por lo que ya habías hecho antes de existir el sistema
      const old = Passport.count() * 20 + Achievements.defs.filter(d => Achievements.has(d.id)).length * this.ACHIEVEMENT_XP;
      this.data.xp += old; this.data.migrated = true;
      if (old) this.data.log = [{ ts: Date.now(), xp: old, why: 'Tu progreso anterior (sellos y logros)' }, ...this.data.log];
      this.save();
    }
    this.rollover();
    this.ready = true;
    $('#lv-chip').onclick = () => showView('quests');
    this.chip(); this.applyCosmetics();
  },

  chip() { const b = $('#lv-chip'); if (b) b.textContent = `🎖️ ${this.level()}`; },
  renderIfOpen() { if (document.body.dataset.view === 'quests') this.render(); },

  // ---------- Pantalla ----------
  untilMidnight() {
    const p = Clock.parts(Clock.myTz), left = 86400 - (p.h * 3600 + p.mi * 60 + p.s);
    return `${Math.floor(left / 3600)} h ${Math.floor(left % 3600 / 60)} min`;
  },
  tickTimers() {
    $('#qs-reset').textContent = `Se renuevan en ${this.untilMidnight()}`;
    const n = Clock.daysLeftInWeek(this.today());
    $('#qs-wreset').textContent = `Terminan en ${n} ${n === 1 ? 'día' : 'días'} (el domingo)`;
  },

  card(m, st) {
    const done = st.done.includes(m.id), n = Math.min(m.goal, st.counts[m.id] || 0), pct = n / m.goal * 100;
    return `<div class="qs-card${done ? ' done' : ''}"><div class="qs-top"><span class="qs-text">${done ? '✅ ' : ''}${m.text}</span><span class="qs-xp">+${m.xp} XP</span></div>
      <div class="qbar"><i style="width:${pct}%"></i></div><small>${n.toLocaleString('es')} de ${m.goal.toLocaleString('es')}</small></div>`;
  },

  rewardsHtml(list, kind, current) {
    return list.map(r => {
      const open = r.level <= this.level();
      const face = kind === 'skin' ? `<span class="rw-dot" style="background:${r.color || 'var(--accent)'}"></span>` : `<span class="rw-emo">${r.emoji || 'A'}</span>`;
      return `<button type="button" class="rw${r.id === current ? ' on' : ''}${open ? '' : ' locked'}" data-kind="${kind}" data-id="${r.id}">${face}<strong>${r.name}</strong><small>${open ? (r.id === current ? 'En uso' : 'Usar') : '🔒 Nivel ' + r.level}</small></button>`;
    }).join('');
  },

  render() {
    this.rollover();
    const lvl = this.level(), from = this.xpAt(lvl), to = this.xpAt(lvl + 1), d = this.data;
    $('#qs-lvl-n').textContent = lvl;
    $('#qs-title').textContent = `${this.title(lvl)} · ${d.xp.toLocaleString('es')} XP en total`;
    $('#qs-xpbar').style.width = ((d.xp - from) / (to - from) * 100) + '%';
    $('#qs-xp').textContent = `${(d.xp - from).toLocaleString('es')} / ${(to - from).toLocaleString('es')} XP para el nivel ${lvl + 1} · Días perfectos: ${d.perfect}`;
    $('#qs-daily').innerHTML = d.daily.ids.map(id => this.card(this.DAILY.find(m => m.id === id), d.daily)).join('');
    $('#qs-weekly').innerHTML = d.weekly.ids.map(id => this.card(this.WEEKLY.find(m => m.id === id), d.weekly)).join('');
    $('#qs-skins').innerHTML = this.rewardsHtml(this.SKINS, 'skin', d.skin);
    $('#qs-avatars').innerHTML = this.rewardsHtml(this.AVATARS, 'avatar', d.avatar);
    $$('#view-quests .rw').forEach(b => { b.onclick = () => this.choose(b.dataset.kind, b.dataset.id); });
    $('#qs-how').innerHTML = [...Object.values(this.RULES).map(r => r.desc), `Logro desbloqueado: +${this.ACHIEVEMENT_XP} XP`, 'Misión o reto cumplido: el XP que indica cada uno', `Día perfecto (3 de 3 misiones): +${this.PERFECT_DAY_XP} XP`].map(t => `<li>${t}</li>`).join('');
    const log = $('#qs-log'); log.innerHTML = '';
    if (!d.log.length) { log.innerHTML = '<p class="empty">Aún no ganas XP. Explora un país nuevo o completa una misión.</p>'; }
    d.log.slice(0, 8).forEach(e => {
      const row = document.createElement('div');
      row.className = 'item'; row.innerHTML = '<div class="grow"><strong></strong><small></small></div><div class="qs-gain"></div>';
      $('strong', row).textContent = e.why;                            // textContent: nunca se interpreta como HTML
      $('small', row).textContent = new Date(e.ts).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
      $('.qs-gain', row).textContent = `+${e.xp} XP`;
      log.append(row);
    });
    this.tickTimers();
  }
};
