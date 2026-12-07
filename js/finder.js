/* finder.js — Amanecer y atardecer: dónde está amaneciendo, atardeciendo, de día o de noche.
   Todo se calcula en el navegador con la posición real del Sol (sun.js), sin internet ni servidor. */
const Finder = {
  filter: 'all', offsetH: 0, sig: '', cache: {}, sumHtml: '',
  ORDER: ['dawn', 'dusk', 'day', 'night'],
  CATS: {
    dawn:  { icon: '🌅', label: 'Amaneciendo' },
    day:   { icon: '☀️', label: 'De día' },
    dusk:  { icon: '🌇', label: 'Atardeciendo' },
    night: { icon: '🌙', label: 'De noche' }
  },

  init() {
    $$('#fd-filters button').forEach(b => { b.onclick = () => { this.filter = b.dataset.f; this.update(); }; });
    $('#fd-offset').oninput = e => { this.offsetH = +e.target.value; if (this.offsetH >= 6) Progress.event('finder'); this.update(); };
    $('#fd-now').onclick = () => { this.offsetH = 0; $('#fd-offset').value = 0; this.update(); };
  },

  // Amaneciendo / atardeciendo = Sol entre 6° bajo y 6° sobre el horizonte (incluye crepúsculo y "hora dorada")
  phase(elev, rising) {
    if (elev >= 6) return 'day';
    if (elev >= -6) return rising ? 'dawn' : 'dusk';
    return 'night';
  },

  // Amanecer y atardecer de la fecha LOCAL de la ciudad (dayShift: 0 = hoy, 1 = mañana). Se guardan en caché por ciudad y día.
  eventsFor(c, base, dayShift = 0) {
    const p = Clock.parts(c.tz, base);
    const day = new Date(Date.UTC(p.y, p.mo - 1, p.d + dayShift));          // Date normaliza (31 + 1 = 1 del mes siguiente)
    const y = day.getUTCFullYear(), mo = day.getUTCMonth() + 1, d = day.getUTCDate(), key = `${c.id}|${y}-${mo}-${d}`;
    if (!this.cache[key]) this.cache[key] = Sun.events(c.lat, c.lng, Clock.fromLocal(c.tz, y, mo, d, 12, 0));
    return this.cache[key];
  },

  // Estado de todas las ciudades en un instante. No toca el DOM, así se puede probar aparte.
  states(base) {
    return CITIES.map(c => {
      const elev = Sun.elevation(c.lat, c.lng, base);
      const today = this.eventsFor(c, base), tomorrow = this.eventsFor(c, base, 1);
      const next = [['sunrise', today.sunrise], ['sunset', today.sunset], ['sunrise', tomorrow.sunrise], ['sunset', tomorrow.sunset]]
        .filter(([, at]) => at && at > base).map(([type, at]) => ({ type, at }))[0] || null;
      return { c, elev, cat: this.phase(elev, Sun.rising(c.lng, base)), today, next };
    });
  },

  dur(ms) {
    const m = Math.max(0, Math.round(ms / 60000));
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  },

  hm(tz, date) {
    const t = Clock.hms(tz, state.h12, false, date);
    return t.text + (t.suffix ? ' ' + t.suffix : '');
  },

  update() {
    const base = new Date(Date.now() + this.offsetH * 3600000), all = this.states(base);
    $('#fd-when').textContent = this.offsetH === 0 ? 'ahora mismo' : `dentro de ${this.offsetH} h`;
    $('#fd-utc').textContent = `(${Clock.hms('UTC', false, false, base).text} UTC)`;

    const sum = this.ORDER.map(k => `<div class="fd-stat ${k}"><span>${this.CATS[k].icon}</span><strong>${all.filter(s => s.cat === k).length}</strong><small>${this.CATS[k].label}</small></div>`).join('');
    if (sum !== this.sumHtml) { $('#fd-sum').innerHTML = sum; this.sumHtml = sum; }

    const sp = Sun.position(base), top = all.reduce((a, b) => (b.elev > a.elev ? b : a));
    $('#fd-sunpos').textContent = `☀️ En este instante el Sol está justo sobre ${Math.abs(sp.lat).toFixed(1)}° ${sp.lat >= 0 ? 'N' : 'S'}, ${Math.abs(sp.lon).toFixed(1)}° ${sp.lon >= 0 ? 'E' : 'O'}. ` +
      `La ciudad de la lista con el Sol más alto es ${top.c.flag} ${top.c.name} (${top.elev.toFixed(0)}°).`;

    $$('#fd-filters button').forEach(b => b.classList.toggle('on', b.dataset.f === this.filter));
    const list = all.filter(s => this.filter === 'all' || s.cat === this.filter)
      .sort((a, b) => this.ORDER.indexOf(a.cat) - this.ORDER.indexOf(b.cat) || a.c.name.localeCompare(b.c.name, 'es'));
    const sig = this.filter + '|' + list.map(s => s.c.id + s.cat).join(',');
    if (sig !== this.sig) { this.sig = sig; this.build(list); }          // solo se reconstruye si cambió la lista
    this.fill(list, base);
  },

  build(list) {
    const grid = $('#fd-grid');
    grid.innerHTML = '';
    if (!list.length) { grid.innerHTML = '<p class="empty">Ninguna ciudad está así en este instante. Mueve el control de horas para ver el mundo más adelante.</p>'; return; }
    list.forEach(s => {
      const card = document.createElement('article');
      card.className = 'fd-card'; card.dataset.id = s.c.id;
      card.innerHTML = `<div class="fd-top"><strong>${s.c.flag} ${s.c.name}</strong><span class="fd-badge ${s.cat}">${this.CATS[s.cat].icon} ${this.CATS[s.cat].label}</span></div>
        <div class="xwrap"><pre class="xm"></pre></div>
        <p class="fd-date"></p><p class="fd-elev"></p><p class="fd-rs"></p><p class="fd-next"></p>`;
      const btn = document.createElement('button');
      btn.className = 'btn'; btn.textContent = 'Ver reloj';
      btn.onclick = () => { selectCity(s.c.id); showView('home'); };
      card.append(btn);
      grid.append(card);
    });
  },

  fill(list, base) {
    list.forEach(s => {
      const card = $(`.fd-card[data-id="${s.c.id}"]`);
      if (!card) return;
      const c = s.c, t = Clock.hms(c.tz, state.h12, true, base), ev = s.today;
      XM.set($('.xm', card), t.text, t.suffix);
      $('.fd-date', card).textContent = Clock.date(c.tz, 'short', base);
      $('.fd-elev', card).textContent = `Sol a ${Math.abs(s.elev).toFixed(1)}° ${s.elev >= 0 ? 'sobre' : 'bajo'} el horizonte`;
      $('.fd-rs', card).textContent = ev.polar
        ? (ev.polar === 'day' ? '☀️ Sol de medianoche: hoy no se pone' : '🌑 Noche polar: hoy no sale')
        : `🌅 ${this.hm(c.tz, ev.sunrise)} · 🌇 ${this.hm(c.tz, ev.sunset)} · día de ${this.dur(ev.sunset - ev.sunrise)}`;
      $('.fd-next', card).textContent = s.next
        ? `${s.next.type === 'sunrise' ? '🌅 Amanece' : '🌇 Atardece'} en ${this.dur(s.next.at - base)} (${this.hm(c.tz, s.next.at)})`
        : '';
    });
  }
};
