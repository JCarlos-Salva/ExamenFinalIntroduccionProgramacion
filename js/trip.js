/* trip.js — Planificador de viaje: dado un origen, un destino, la salida y la duración, calcula la hora local de llegada
   con las zonas horarias y el horario de verano de cada fecha. La duración la escribe la persona: la app no la inventa. */
const Trip = {
  data: Store.get('trips', []),                 // viajes guardados: { from, to, date, time, hours, minutes }
  last: null,                                   // último cálculo válido (para copiar o guardar)

  // Un lugar: "me" (la zona de tu dispositivo), una de las 11 ciudades o la capital de cualquier otro país
  place(id) {
    if (id === 'me') return { id: 'me', name: 'Mi ubicación', country: Clock.myTz.replace('_', ' '), tz: Clock.myTz, lat: null, lng: null };
    return getCity(id) || null;
  },

  // Lugares agrupados por continente para los selectores
  options() {
    const cities = CITIES.map(c => c), extras = Countries.list.filter(c => !CITIES.some(x => x.code === c.code)).map(c => Countries.city(Countries.cityIdFor(c.code)));
    const groups = CONTINENTS.map(k => ({ continent: k, items: [] }));
    [...cities, ...extras].forEach(c => groups.find(g => g.continent === Countries.byCode(c.code).continent).items.push({ id: c.id, label: `${c.name} (${c.country})` }));
    groups.forEach(g => g.items.sort((a, b) => a.label.localeCompare(b.label, 'es')));
    return groups;
  },

  // Cálculo puro (sin DOM): devuelve el resultado o { error, soft } si faltan datos (soft) o son inválidos
  compute(inp) {
    const from = this.place(inp.from), to = this.place(inp.to);
    if (!from || !to) return { error: 'Elige el origen y el destino.', soft: true };
    if (from.id === to.id) return { error: 'El origen y el destino son el mismo lugar. Elige uno distinto.', soft: true };
    const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inp.date || ''), tm = /^(\d{2}):(\d{2})$/.exec(inp.time || '');
    if (!dm || !tm) return { error: 'Elige la fecha y la hora de salida.', soft: true };
    const y = +dm[1], mo = +dm[2], d = +dm[3], h = +tm[1], mi = +tm[2], check = new Date(Date.UTC(y, mo - 1, d));
    if (y < 2000 || y > 2100 || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return { error: 'La fecha no es válida.' };
    if (inp.hours === '' && inp.minutes === '' || inp.hours == null && inp.minutes == null) return { error: 'Escribe cuánto dura el viaje (horas y minutos).', soft: true };
    const hours = Number(inp.hours || 0), mins = Number(inp.minutes || 0);
    if (!Number.isInteger(hours) || !Number.isInteger(mins) || hours < 0 || hours > 99 || mins < 0 || mins > 59) return { error: 'La duración debe ser de 0 a 99 horas y de 0 a 59 minutos.' };
    const durMin = hours * 60 + mins;
    if (durMin <= 0) return { error: 'La duración debe ser mayor que cero.' };

    const res = Clock.resolveLocal(from.tz, y, mo, d, h, mi), dep = res.date, arr = new Date(dep.getTime() + durMin * 60000);
    const off = (tz, date) => Clock.offsetMin(tz, date) / 60;
    const dayShift = Math.round((Date.UTC(...(p => [p.y, p.mo - 1, p.d])(Clock.parts(to.tz, arr))) - Date.UTC(y, mo - 1, d)) / 864e5);
    return {
      from, to, dep, arr, durMin, status: res.status, dayShift,
      diff: off(to.tz, dep) - off(from.tz, dep),                                    // horas que adelanta (+) o atrasa (−) el destino respecto al origen
      dstFrom: off(from.tz, dep) !== off(from.tz, arr), dstTo: off(to.tz, dep) !== off(to.tz, arr),
      phase: to.lat == null ? null : Finder.phase(Sun.elevation(to.lat, to.lng, arr), Sun.rising(to.lng, arr)),
      elev: to.lat == null ? null : Sun.elevation(to.lat, to.lng, arr)
    };
  },

  fmtDur(min) { return `${Math.floor(min / 60)} h` + (min % 60 ? ` ${min % 60} min` : ''); },
  hm(tz, date) { const t = Clock.hms(tz, state.h12, false, date); return t.text + (t.suffix ? ' ' + t.suffix : ''); },
  dayText(n) { return n === 0 ? '' : ` (${n > 0 ? '+' : '−'}${Math.abs(n)} ${Math.abs(n) === 1 ? 'día' : 'días'})`; },

  summary(r) {
    return `${r.from.name} → ${r.to.name} · Salida: ${Clock.date(r.from.tz, 'short', r.dep)} ${this.hm(r.from.tz, r.dep)} (hora de ${r.from.name}) · ` +
      `Duración: ${this.fmtDur(r.durMin)} · Llegada: ${Clock.date(r.to.tz, 'short', r.arr)} ${this.hm(r.to.tz, r.arr)} (hora de ${r.to.name})`;
  },

  init() {
    const opts = this.options();
    ['#tr-from', '#tr-to'].forEach(sel => {
      const select = $(sel);
      select.add(new Option(`📍 Mi ubicación (${Clock.myTz.replace('_', ' ')})`, 'me'));
      opts.forEach(g => {
        const og = document.createElement('optgroup'); og.label = g.continent;
        g.items.forEach(i => og.append(new Option(i.label, i.id)));
        select.append(og);
      });
    });
    const mine = CITIES.find(c => c.tz === Clock.myTz);
    $('#tr-from').value = mine ? mine.id : 'me';
    $('#tr-to').value = (mine && mine.id === 'tokyo') ? 'london' : 'tokyo';
    const p = Clock.parts($('#tr-from').value === 'me' ? Clock.myTz : getCity($('#tr-from').value).tz);
    $('#tr-date').value = `${p.y}-${pad(p.mo)}-${pad(p.d)}`;                // hoy, en el origen
    $('#tr-time').value = `${pad((p.h + 1) % 24)}:00`;                        // la próxima hora en punto
    ['#tr-from', '#tr-to', '#tr-date', '#tr-time', '#tr-h', '#tr-m'].forEach(sel => { $(sel).addEventListener('input', () => this.update()); $(sel).addEventListener('change', () => this.update()); });
    $('#tr-swap').onclick = () => { const a = $('#tr-from').value; $('#tr-from').value = $('#tr-to').value; $('#tr-to').value = a; this.update(); };
    $('#tr-save').onclick = () => this.save();
    $('#tr-copy').onclick = () => this.copy();
    $('#tr-go').onclick = () => { if (this.last && this.last.to.id !== 'me') { selectCity(this.last.to.id); showView('home'); } };
    this.renderList();
    this.update();
  },

  read() {
    return { from: $('#tr-from').value, to: $('#tr-to').value, date: $('#tr-date').value, time: $('#tr-time').value, hours: $('#tr-h').value, minutes: $('#tr-m').value };
  },

  update() {
    const r = this.compute(this.read()), out = $('#tr-out'), show = !r.error;
    this.last = show ? r : null;
    ['#tr-save', '#tr-copy'].forEach(sel => { $(sel).hidden = !show; });
    $('#tr-go').hidden = !show || r.to.id === 'me';
    if (!show) { out.innerHTML = `<p class="${r.soft ? 'hint' : 'tr-err'}">${r.error}</p>`; return; }

    const notes = [];
    if (r.status === 'gap') notes.push(`⚠️ Esa hora no existe en ${r.from.name} ese día (cambio de horario): se usó ${this.hm(r.from.tz, r.dep)}.`);
    if (r.status === 'ambiguous') notes.push(`⚠️ Esa hora ocurre dos veces en ${r.from.name} ese día (cambio de horario): se usó la primera.`);
    if (r.dstFrom) notes.push(`ℹ️ El horario de verano cambia en ${r.from.name} durante el viaje.`);
    if (r.dstTo) notes.push(`ℹ️ El horario de verano cambia en ${r.to.name} durante el viaje.`);
    notes.push(r.diff === 0 ? `🕒 ${r.to.name} tiene la misma hora que ${r.from.name}.`
      : `🕒 ${r.to.name} va ${Math.abs(r.diff)} h ${r.diff > 0 ? 'adelantada' : 'atrasada'} respecto a ${r.from.name}: viajas hacia el ${r.diff > 0 ? 'este y adelantas' : 'oeste y atrasas'} tu reloj ${Math.abs(r.diff)} h.`);
    if (r.dayShift !== 0) notes.push(`📅 Llegas ${r.dayShift > 0 ? `${r.dayShift} ${r.dayShift === 1 ? 'día' : 'días'} después` : 'un día antes'} según el calendario de ${r.to.name}.`);

    const phaseText = r.phase ? `${Finder.CATS[r.phase].icon} Llegas ${{ day: 'de día', dawn: 'al amanecer', dusk: 'al atardecer', night: 'de noche' }[r.phase]} (Sol a ${Math.abs(r.elev).toFixed(0)}° ${r.elev >= 0 ? 'sobre' : 'bajo'} el horizonte)`
      : (p => `${p.icon} Llegas ${p.name.toLowerCase()}`)(Clock.phase(r.to.tz, r.arr));
    const cell = (tz, date) => `${this.hm(tz, date)} · ${Clock.date(tz, 'short', date)}`;
    out.innerHTML = `<div class="tr-head"><strong>✈️ ${r.from.name} → ${r.to.name}</strong><span>${this.fmtDur(r.durMin)} de viaje</span></div>
      <p class="tr-lbl">Llegas a ${r.to.name} · hora local (${Clock.utcLabel(r.to.tz, r.arr)})</p>
      <div class="xbox xwrap tr-clock"><pre class="xm" id="tr-clock"></pre></div>
      <p class="tr-date">${Clock.date(r.to.tz, 'full', r.arr)}${this.dayText(r.dayShift)}</p>
      <p class="tr-phase">${phaseText}</p>
      <div class="tr-tablewrap"><table class="tr-table"><tr><th></th><th>Salida</th><th>Llegada</th></tr>
        <tr><th>${r.from.name}</th><td>${cell(r.from.tz, r.dep)}</td><td>${cell(r.from.tz, r.arr)}</td></tr>
        <tr><th>${r.to.name}</th><td>${cell(r.to.tz, r.dep)}</td><td>${cell(r.to.tz, r.arr)}</td></tr></table></div>
      <ul class="tr-notes">${notes.map(n => `<li>${n}</li>`).join('')}</ul>`;
    const t = Clock.hms(r.to.tz, state.h12, false, r.arr);
    XM.set($('#tr-clock'), t.text, t.suffix);
  },

  copy() {
    if (!this.last) return;
    const text = this.summary(this.last);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast('📋 Resumen copiado', 'ok'), () => toast(text, 'info'));
    else toast(text, 'info');
  },

  // ---- Viajes guardados ----
  save() {
    if (!this.last) return;
    this.data = [{ ...this.read(), id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }, ...this.data].slice(0, 10);   // id único aunque se guarde dos veces en el mismo milisegundo          // máximo 10, el más nuevo primero
    Store.set('trips', this.data);
    this.renderList();
    toast('💾 Viaje guardado', 'ok');
    Progress.event('trip', { why: 'Viaje guardado' });
    Achievements.unlock('trip');
  },

  renderList() {
    const box = $('#tr-list');
    box.innerHTML = '';
    if (!this.data.length) { box.innerHTML = '<p class="empty">Aún no has guardado viajes. Calcula uno y pulsa “Guardar viaje”.</p>'; return; }
    this.data.forEach(v => {
      const f = this.place(v.from), t = this.place(v.to), row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = '<div class="grow"><strong></strong><small></small></div>';
      $('strong', row).textContent = `${f ? f.name : '?'} → ${t ? t.name : '?'}`;
      $('small', row).textContent = `${v.date} · ${v.time} · ${Number(v.hours || 0)} h ${Number(v.minutes || 0)} min`;
      const load = document.createElement('button'); load.className = 'btn'; load.textContent = 'Cargar';
      load.onclick = () => { ['from', 'to', 'date', 'time'].forEach(k => { $('#tr-' + k).value = v[k]; }); $('#tr-h').value = v.hours; $('#tr-m').value = v.minutes; this.update(); };
      const del = document.createElement('button'); del.className = 'btn'; del.textContent = 'Eliminar';
      del.onclick = () => { this.data = this.data.filter(x => x.id !== v.id); Store.set('trips', this.data); this.renderList(); };
      row.append(load, del);
      box.append(row);
    });
  }
};
