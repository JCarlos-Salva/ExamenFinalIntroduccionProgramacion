/* passport.js — Pasaporte mundial: un sello por cada país explorado, estadísticas y % de exploración del planeta.
   "Explorar" un país = abrir su reloj (una de las 11 ciudades de WORLD TIME o la capital de cualquiera de los 195 países).
   Se apoya en Countries (catálogo), Achievements (ciudades visitadas) y Store (se guarda y sincroniza con MySQL). */
const Passport = {
  data: Object.assign({ stamps: {} }, Store.get('passport', {})),   // stamps: { PE: { first, last, visits, city, est } }
  filters: { q: '', status: 'all', cont: 'all' },
  // Títulos según la cantidad de países explorados
  TITLES: [[0, 'Turista'], [5, 'Viajero'], [15, 'Aventurero'], [30, 'Explorador'], [60, 'Trotamundos'], [120, 'Embajador'], [195, 'Ciudadano del mundo']],

  init() {
    // Migración: las ciudades que ya habías visitado antes del pasaporte reciben su sello (sin fecha exacta)
    let changed = false;
    (Achievements.data.visited || []).forEach(id => {
      const code = Countries.codeFor(id);
      if (code && !this.data.stamps[code]) { this.data.stamps[code] = { first: null, visits: 1, city: id, est: true }; changed = true; }
    });
    if (changed) this.save();
    $('#pp-search').addEventListener('input', e => { this.filters.q = e.target.value; this.renderGrid(); });
    $('#pp-status').onchange = e => { this.filters.status = e.target.value; this.renderGrid(); };
    $('#pp-cont-filter').onchange = e => { this.filters.cont = e.target.value; this.renderGrid(); };
    CONTINENTS.forEach(c => $('#pp-cont-filter').add(new Option(c, c)));
  },

  save() { Store.set('passport', this.data); },
  total() { return Countries.list.length; },
  count() { return Object.keys(this.data.stamps).length; },
  pct() { return this.count() / this.total() * 100; },
  fmtPct(p) { return p.toFixed(1).replace('.', ',') + ' %'; },
  title(n = this.count()) { return [...this.TITLES].reverse().find(t => n >= t[0])[1]; },
  nextTitle(n = this.count()) { return this.TITLES.find(t => t[0] > n) || null; },

  // Continentes con al menos un sello: { continente: [exploradas, total] }
  byContinent() {
    const out = {};
    CONTINENTS.forEach(k => { out[k] = [0, Countries.list.filter(c => c.continent === k).length]; });
    Object.keys(this.data.stamps).forEach(code => { const c = Countries.byCode(code); if (c) out[c.continent][0]++; });
    return out;
  },

  // Se llama cada vez que se abre una ciudad. Crea el sello la primera vez y cuenta las visitas siguientes.
  visit(cityId) {
    const code = Countries.codeFor(cityId);
    if (!code) return;
    let s = this.data.stamps[code];
    const isNew = !s;
    if (isNew) s = this.data.stamps[code] = { first: Date.now(), visits: 0, city: cityId };
    s.visits++; s.last = Date.now(); s.city = cityId;
    this.save();
    const n = this.count();
    if (isNew) { toast(`🛂 ¡Nuevo sello! ${Countries.byCode(code).name} · ${n} de ${this.total()} países`, 'ok'); Progress.event('stamp', { why: `Nuevo sello: ${Countries.byCode(code).name}` }); }
    if (n >= 10) Achievements.unlock('pp10');
    if (n >= 50) Achievements.unlock('pp50');
    if (document.body.dataset.view === 'passport') this.render();
  },

  hash(text) { let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; },
  fmtDate(ts) { return ts ? new Date(ts).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() : 'ANTERIOR'; },

  // Qué ciudad se muestra en la tarjeta de un país (la de WORLD TIME si existe; si no, su capital)
  placeOf(c) {
    const id = Countries.cityIdFor(c.code);
    return (typeof getCity === 'function' && getCity(id)) ? getCity(id).name : c.capital;
  },

  // Datos de las tarjetas de estadísticas (sin DOM, fácil de probar)
  tiles() {
    const n = this.count(), conts = this.byContinent(), seen = Object.values(conts).filter(v => v[0] > 0).length;
    const entries = Object.entries(this.data.stamps), last = entries.filter(([, s]) => s.last).sort((a, b) => b[1].last - a[1].last)[0];
    const most = entries.sort((a, b) => b[1].visits - a[1].visits)[0], nt = this.nextTitle(n);
    return [
      { icon: '🛂', value: `${n}/${this.total()}`, label: 'Países explorados' },
      { icon: '🌍', value: this.fmtPct(this.pct()), label: 'Exploración mundial' },
      { icon: '🧭', value: `${seen}/${CONTINENTS.length}`, label: 'Continentes visitados' },
      { icon: '🏁', value: last ? Countries.byCode(last[0]).name : '—', label: 'Último sello' },
      { icon: '🔁', value: most ? Countries.byCode(most[0]).name : '—', label: 'País más visitado' },
      { icon: '🎯', value: nt ? `${nt[0] - n} más` : '¡Todos!', label: nt ? `para ser ${nt[1]}` : 'Ciudadano del mundo' }
    ];
  },

  render() {
    const n = this.count(), holder = Auth.user ? Auth.user.name : 'Invitado';
    $('#pp-holder').textContent = holder;                                          // textContent: nunca se interpreta como HTML
    $('#pp-title').textContent = `${this.title(n)} · ${n} de ${this.total()} países`;
    $('#pp-pct').textContent = this.fmtPct(this.pct());
    $('#pp-count').textContent = `${n}/${this.total()}`;
    $('#pp-ring').style.strokeDashoffset = 326.7 * (1 - this.pct() / 100);
    $('#pp-tiles').innerHTML = this.tiles().map(t => `<div class="tile"><span class="ic">${t.icon}</span><strong>${t.value}</strong><small>${t.label}</small></div>`).join('');
    const conts = this.byContinent();
    $('#pp-cont').innerHTML = CONTINENTS.map(k => {
      const [a, b] = conts[k];
      return `<div class="pp-bar"><span>${k}</span><div><i style="width:${a / b * 100}%;background:${Countries.colors[k]}"></i></div><small>${a}/${b}</small></div>`;
    }).join('');
    this.renderGrid();
  },

  renderGrid() {
    const f = this.filters, q = norm(f.q.trim()), grid = $('#pp-grid');
    let list = Countries.list.filter(c => (f.cont === 'all' || c.continent === f.cont) &&
      (f.status === 'all' || (f.status === 'done') === !!this.data.stamps[c.code]) && norm(c.name + ' ' + c.capital).includes(q));
    // primero los explorados (el más reciente arriba) y luego el resto por orden alfabético
    list.sort((a, b) => {
      const sa = this.data.stamps[a.code], sb = this.data.stamps[b.code];
      if (!!sa !== !!sb) return sa ? -1 : 1;
      if (sa && sb) return (sb.last || 0) - (sa.last || 0);
      return a.name.localeCompare(b.name, 'es');
    });
    grid.innerHTML = '';
    if (!list.length) { grid.innerHTML = '<p class="empty">No hay países con ese filtro.</p>'; return; }
    list.forEach(c => {
      const s = this.data.stamps[c.code], card = document.createElement('article');
      card.className = 'pp-card' + (s ? ' done' : '');
      card.dataset.code = c.code;
      const rot = (this.hash(c.code) % 29) - 14;
      card.innerHTML = `<img class="pp-flag" src="${Countries.flagUrl(c.code)}" alt="Bandera de ${c.name}" loading="lazy" width="56" height="42">
        <h3>${c.name}</h3><p class="sub">${this.placeOf(c)} · ${c.continent}</p>` + (s
        ? `<div class="stamp" style="--rot:${rot}deg;--c:${Countries.colors[c.continent]}"><span>${c.code}</span><b>${this.fmtDate(s.first)}</b><i>${s.visits} ${s.visits === 1 ? 'visita' : 'visitas'}</i></div>`
        : '<p class="sub locked">Sin explorar</p>');
      const img = card.querySelector('img');
      img.addEventListener('error', () => { const e = document.createElement('span'); e.className = 'pp-flag-emoji'; e.textContent = Countries.flag(c.code); img.replaceWith(e); });
      const btn = document.createElement('button');
      btn.className = 'btn' + (s ? '' : ' primary'); btn.textContent = s ? 'Ver reloj' : 'Explorar';
      btn.onclick = () => { selectCity(Countries.cityIdFor(c.code)); showView('home'); };
      card.append(btn);
      grid.append(card);
    });
  }
};
