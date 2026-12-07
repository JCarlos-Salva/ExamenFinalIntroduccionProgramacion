/* clock.js — Todo el cálculo de horas. Usa Intl.DateTimeFormat con la zona horaria IANA,
   así el horario de verano se resuelve solo (sin sumar horas a mano). */
const Clock = {
  // Zona horaria del dispositivo, detectada por el navegador (por ejemplo "America/Lima")
  myTz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } })(),

  // Crear un Intl.DateTimeFormat es caro. Se crea una sola vez por zona y tipo, y se reutiliza (caché).
  _formatters: {},
  _fmt(key, tz, create) {
    const k = key + '|' + tz;
    return this._formatters[k] || (this._formatters[k] = create());
  },

  // Devuelve año, mes, día, hora, minuto y segundo de una zona horaria.
  parts(tz, date = new Date()) {
    const f = this._fmt('parts', tz, () => new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    const o = {};
    f.formatToParts(date).forEach(p => { o[p.type] = p.value; });
    return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
  },

  // Hora como texto "HH:MM:SS" + sufijo AM/PM (para dibujarla con X). Respeta 12/24 h.
  hms(tz, h12, withSeconds = true, date = new Date()) {
    const p = this.parts(tz, date), two = n => String(n).padStart(2, '0');
    let h = p.h, suffix = '';
    if (h12) { suffix = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; }
    return { text: two(h) + ':' + two(p.mi) + (withSeconds ? ':' + two(p.s) : ''), suffix };
  },

  time(tz, h12, withSeconds = true, date = new Date()) {
    return this._fmt(`time${h12 ? 1 : 0}${withSeconds ? 1 : 0}`, tz, () => new Intl.DateTimeFormat('es', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: withSeconds ? '2-digit' : undefined, hour12: h12 })).format(date);
  },

  date(tz, style = 'full', date = new Date()) {
    const opts = style === 'full'
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : { weekday: 'short', day: 'numeric', month: 'short' };
    return this._fmt('date-' + style, tz, () => new Intl.DateTimeFormat('es', { timeZone: tz, ...opts })).format(date);
  },

  // Desfase de la zona respecto a UTC, en minutos (incluye horario de verano).
  offsetMin(tz, date = new Date()) {
    const p = this.parts(tz, date);
    const asUtc = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
    return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  },

  utcLabel(tz, date = new Date()) {
    const m = this.offsetMin(tz, date), sign = m < 0 ? '−' : '+', a = Math.abs(m);
    const mm = a % 60 ? ':' + String(a % 60).padStart(2, '0') : '';
    return `UTC${sign}${Math.floor(a / 60)}${mm}`;
  },

  // Diferencia con Lima, por ejemplo "+14 h" o "−2 h".
  diffLabel(tz, date = new Date()) {
    const d = (this.offsetMin(tz, date) - this.offsetMin('America/Lima', date)) / 60;
    if (d === 0) return 'Misma hora que Lima';
    return `${d > 0 ? '+' : '−'}${Math.abs(d)} h vs Lima`;
  },

  // Fase del día según la hora local.
  phase(tz, date = new Date()) {
    const h = this.parts(tz, date).h;
    if (h >= 5 && h < 8)   return { name: 'Amanecer',  icon: '🌅', day: true };
    if (h >= 8 && h < 17)  return { name: 'Día',       icon: '☀️', day: true };
    if (h >= 17 && h < 20) return { name: 'Atardecer', icon: '🌇', day: true };
    return { name: 'Noche', icon: '🌙', day: false };
  },

  // Convierte una fecha y hora LOCALES de una zona (por ejemplo "15 de julio, 10:00 en Nueva York") al instante real.
  // Usa el desfase que tiene la zona EN ESA FECHA, así el horario de verano queda bien aunque la fecha sea de otra estación.
  // Devuelve también el estado: 'ok', 'gap' (esa hora no existe: el reloj salta adelante) o 'ambiguous' (ocurre dos veces).
  resolveLocal(tz, y, mo, d, h, mi = 0) {
    const guess = Date.UTC(y, mo - 1, d, h, mi);                         // la hora escrita, como si fuera UTC
    // Se prueban los desfases de un día antes y un día después (por si hay un cambio de horario ese día)
    const candidates = [-864e5, 864e5]
      .map(shift => guess - this.offsetMin(tz, new Date(guess + shift)) * 60000)
      .filter((t, i, arr) => arr.indexOf(t) === i);
    const matches = candidates.filter(t => {                             // ¿ese instante vuelve a dar la misma hora local?
      const p = this.parts(tz, new Date(t));
      return p.y === y && p.mo === mo && p.d === d && p.h === h && p.mi === mi;
    });
    if (matches.length) return { date: new Date(Math.min(...matches)), status: matches.length > 1 ? 'ambiguous' : 'ok' };   // si se repite, la primera
    return { date: new Date(Math.max(...candidates)), status: 'gap' };                                                       // no existe: se pasa a la siguiente
  },

  fromLocal(tz, y, mo, d, h, mi = 0) { return this.resolveLocal(tz, y, mo, d, h, mi).date; },

  // Instante en que en la zona tz son las HH:MM de hoy (hoy = la fecha actual de esa zona).
  instant(tz, hhmm) {
    const [h, m] = hhmm.split(':').map(Number), p = this.parts(tz);
    return this.fromLocal(tz, p.y, p.mo, p.d, h, m);
  },

  // Instante exacto en que en Lima son las HH:MM de hoy
  limaInstant(hhmm) { return this.instant('America/Lima', hhmm); },

  // Claves de fecha "AAAA-MM-DD" para agrupar cosas por día o por semana (misiones, estadísticas…)
  dayKey(tz, date = new Date()) {
    const p = this.parts(tz, date);
    return `${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
  },
  shiftKey(key, delta) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
  },
  // Lunes de la semana de esa fecha (las semanas empiezan el lunes) y días que quedan de la semana contando hoy
  weekStart(key) { const [y, m, d] = key.split('-').map(Number); return this.shiftKey(key, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7)); },
  daysLeftInWeek(key) { const [y, m, d] = key.split('-').map(Number); return 7 - ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7); },

  // Diferencia en días del calendario entre una zona y Lima en un mismo instante (-1, 0, +1).
  dayShift(tz, date) {
    const a = this.parts(tz, date), b = this.parts('America/Lima', date);
    return Math.round((Date.UTC(a.y, a.mo - 1, a.d) - Date.UTC(b.y, b.mo - 1, b.d)) / 864e5);
  }
};
