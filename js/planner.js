/* planner.js — "Mejor hora para reunirse": línea de 24 horas por ciudad (horario laboral 9–18 h)
   y marca en verde las horas en que TODAS las ciudades elegidas están en horario laboral. */
const Planner = {
  // Cálculo puro (sin DOM): para cada hora de Lima, qué hora y tipo de momento es en cada ciudad.
  compute(ids) {
    const rows = ids.map(id => ({ city: getCity(id), cells: [] }));
    const all = [];
    for (let h = 0; h < 24; h++) {
      const inst = Clock.limaInstant(String(h).padStart(2, '0') + ':00');
      let everyone = true;
      rows.forEach(r => {
        const lh = Clock.parts(r.city.tz, inst).h;
        const kind = lh >= 9 && lh < 18 ? 'w' : (lh >= 22 || lh < 6 ? 'n' : 'e');   // laboral / noche / otro
        r.cells.push({ h: lh, kind });
        if (kind !== 'w') everyone = false;
      });
      all.push(everyone);
    }
    const ranges = [];                                  // tramos seguidos en que todos pueden
    all.forEach((ok, h) => {
      if (!ok) return;
      const last = ranges[ranges.length - 1];
      if (last && last.to === h - 1) last.to = h; else ranges.push({ from: h, to: h });
    });
    return { rows, all, ranges, nowH: Clock.parts('America/Lima').h };
  },

  render(ids) {
    const box = $('#cmp-plan'), two = n => String(n).padStart(2, '0');
    if (ids.length < 2) { box.innerHTML = '<p class="empty">Selecciona al menos dos ciudades para buscar una hora en común.</p>'; return; }
    const d = this.compute(ids);
    let html = '<div class="planwrap"><div class="plan"><span></span>';
    for (let h = 0; h < 24; h++) html += `<small class="${h === d.nowH ? 'now' : ''}">${h % 3 === 0 ? h : ''}</small>`;
    d.rows.forEach(r => {
      html += `<span class="pl">${r.city.flag} ${r.city.name}</span>`;
      html += r.cells.map((c, h) => `<i class="${c.kind}${h === d.nowH ? ' now' : ''}" title="${two(c.h)}:00 en ${r.city.name}"></i>`).join('');
    });
    html += '<span class="pl"><b>Todos</b></span>';
    html += d.all.map((ok, h) => `<i class="${ok ? 'w all' : 'e'}${h === d.nowH ? ' now' : ''}"></i>`).join('');
    html += '</div></div>';
    html += d.ranges.length
      ? `<p class="best">✅ Mejor momento (hora de Lima): ${d.ranges.map(r => `${two(r.from)}:00–${two((r.to + 1) % 24)}:00`).join(' · ')}</p>`
      : '<p class="best">⚠️ Hoy no hay horario laboral común. Prueba con menos ciudades.</p>';
    box.innerHTML = html;
  }
};
