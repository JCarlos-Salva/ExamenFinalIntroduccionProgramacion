/* weather.js — Clima real y animado (API gratuita Open-Meteo: sin clave, uso no comercial).
   - Chip del escenario: temperatura y estado del cielo de la ciudad elegida, más lluvia/nieve/nubes/tormenta animadas sobre la foto.
   - Pantalla "Clima": escena animada, sensación térmica, humedad, viento, ráfagas, nubosidad, UV, próximas 24 horas y 7 días.
   - Si no hay internet se muestran los últimos datos guardados (marcados como "sin conexión"). */
const Weather = {
  cache: {}, view: null, token: 0,

  // Códigos WMO que usa Open-Meteo → [emoji de día, emoji de noche, descripción]
  CODES: {
    0: ['☀️', '🌙', 'Despejado'], 1: ['🌤️', '🌙', 'Mayormente despejado'], 2: ['⛅', '☁️', 'Parcialmente nublado'], 3: ['☁️', '☁️', 'Nublado'],
    45: ['🌫️', '🌫️', 'Niebla'], 48: ['🌫️', '🌫️', 'Niebla con escarcha'],
    51: ['🌦️', '🌧️', 'Llovizna ligera'], 53: ['🌦️', '🌧️', 'Llovizna'], 55: ['🌧️', '🌧️', 'Llovizna intensa'], 56: ['🌧️', '🌧️', 'Llovizna helada'], 57: ['🌧️', '🌧️', 'Llovizna helada intensa'],
    61: ['🌦️', '🌧️', 'Lluvia ligera'], 63: ['🌧️', '🌧️', 'Lluvia'], 65: ['🌧️', '🌧️', 'Lluvia fuerte'], 66: ['🌧️', '🌧️', 'Lluvia helada'], 67: ['🌧️', '🌧️', 'Lluvia helada fuerte'],
    71: ['🌨️', '🌨️', 'Nevada ligera'], 73: ['🌨️', '🌨️', 'Nevada'], 75: ['❄️', '❄️', 'Nevada fuerte'], 77: ['🌨️', '🌨️', 'Gránulos de nieve'],
    80: ['🌦️', '🌧️', 'Chubascos ligeros'], 81: ['🌧️', '🌧️', 'Chubascos'], 82: ['⛈️', '⛈️', 'Chubascos violentos'], 85: ['🌨️', '🌨️', 'Chubascos de nieve'], 86: ['❄️', '❄️', 'Chubascos de nieve fuertes'],
    95: ['⛈️', '⛈️', 'Tormenta'], 96: ['⛈️', '⛈️', 'Tormenta con granizo'], 99: ['⛈️', '⛈️', 'Tormenta con granizo fuerte']
  },

  describe(code, isDay = true) {
    const c = this.CODES[code];
    return c ? [isDay ? c[0] : c[1], c[2]] : ['🌡️', 'Variable'];
  },

  // Qué se debe dibujar en la escena: sol, luna, estrellas, nubes (0–3), lluvia/nieve (0–3), tormenta, niebla
  scene(code, isDay = true, cloud = null, wind = 0) {
    const rainy = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
    const snowy = (code >= 71 && code <= 77) || code === 85 || code === 86;
    const storm = code >= 95, fog = code === 45 || code === 48;
    const rain = !rainy ? 0 : [65, 67, 82, 95, 96, 99].includes(code) ? 3 : [53, 55, 57, 63, 66, 81].includes(code) ? 2 : 1;
    const snow = !snowy ? 0 : [75, 86].includes(code) ? 3 : code === 73 ? 2 : 1;
    let clouds = cloud != null ? (cloud < 20 ? 0 : cloud < 50 ? 1 : cloud < 80 ? 2 : 3) : ({ 0: 0, 1: 1, 2: 2, 3: 3 }[code] ?? 2);
    if (code === 0) clouds = Math.min(clouds, 1);
    if (rainy || snowy || fog) clouds = Math.max(clouds, 2);
    if (storm || code === 3) clouds = 3;
    const clear = !rainy && !snowy && !fog && code <= 2;
    return { sun: clear && isDay, moon: clear && !isDay, stars: !isDay && !rainy && !snowy && !fog && clouds <= 1, clouds, rain, snow, storm, fog, dark: storm || rain >= 2 || snow >= 3 || code === 3, drift: Math.max(14, Math.round(70 - (wind || 0) * 1.1)) };
  },

  // ---------- Utilidades de formato ----------
  fmtTemp(c) { return c == null ? '—' : (state.tempUnit === 'F' ? Math.round(c * 9 / 5 + 32) + '°F' : Math.round(c) + '°C'); },
  fmtHm(hm) { if (!hm) return '—'; if (!state.h12) return hm; const h = +hm.slice(0, 2); return `${h % 12 || 12}:${hm.slice(3, 5)} ${h >= 12 ? 'PM' : 'AM'}`; },
  cardinal(deg) { return deg == null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(deg / 45) % 8]; },
  // Escala de Beaufort simplificada (km/h)
  windLabel(kmh) { return kmh == null ? '' : kmh < 1 ? 'Calma' : kmh < 20 ? 'Flojo' : kmh < 39 ? 'Moderado' : kmh < 62 ? 'Fuerte' : kmh < 89 ? 'Temporal' : 'Tempestad'; },
  // Escala del índice UV de la OMS
  uvLabel(uv) { return uv == null ? '' : uv < 3 ? 'bajo' : uv < 6 ? 'moderado' : uv < 8 ? 'alto' : uv < 11 ? 'muy alto' : 'extremo'; },

  // ---------- Datos ----------
  url(city) {
    return `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}` +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m' +
      '&hourly=temperature_2m,precipitation_probability,weather_code' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset' +
      '&timezone=auto&forecast_days=7';
  },

  // Convierte la respuesta de la API en un objeto simple (los datos que falten quedan en null)
  parse(j) {
    if (!j || !j.current || !j.daily || !Array.isArray(j.daily.time)) throw new Error('Sin datos del clima');
    const c = j.current, d = j.daily, h = j.hourly || {};
    const num = v => (typeof v === 'number' && isFinite(v) ? v : null), at = (arr, i) => (Array.isArray(arr) ? arr[i] : undefined), hm = s => (typeof s === 'string' ? s.slice(11, 16) : null);
    const days = d.time.map((date, i) => ({ date, code: at(d.weather_code, i) ?? null, max: num(at(d.temperature_2m_max, i)), min: num(at(d.temperature_2m_min, i)), pop: num(at(d.precipitation_probability_max, i)), uv: num(at(d.uv_index_max, i)), sunrise: hm(at(d.sunrise, i)), sunset: hm(at(d.sunset, i)) }));
    const times = Array.isArray(h.time) ? h.time : [], now = String(c.time || '').slice(0, 13);
    let start = times.findIndex(x => x.slice(0, 13) >= now); if (start < 0) start = 0;
    const hours = times.slice(start, start + 24).map((time, k) => {
      const day = days.find(x => x.date === time.slice(0, 10)), clock = time.slice(11, 16);
      return { hm: clock, temp: num(at(h.temperature_2m, start + k)), pop: num(at(h.precipitation_probability, start + k)), code: at(h.weather_code, start + k) ?? null, isDay: day && day.sunrise ? clock >= day.sunrise && clock < day.sunset : true };
    });
    return { time: c.time || null, temp: num(c.temperature_2m), feels: num(c.apparent_temperature), humidity: num(c.relative_humidity_2m), isDay: c.is_day !== 0, code: c.weather_code ?? null,
      cloud: num(c.cloud_cover), wind: num(c.wind_speed_10m), gust: num(c.wind_gusts_10m), dir: num(c.wind_direction_10m), precip: num(c.precipitation),
      sunrise: days[0] ? days[0].sunrise : null, sunset: days[0] ? days[0].sunset : null, uv: days[0] ? days[0].uv : null, hours, days };
  },

  persisted(id) { return Store.get('wx-cache', {})[id] || null; },       // 'wx-cache' NO se sincroniza con MySQL
  persist(id, entry) {
    const all = Store.get('wx-cache', {}); delete all[id]; all[id] = entry;          // el lugar actualizado pasa al final (el más reciente)
    const keep = Object.entries(all).map((e, i) => [...e, i]).sort((a, b) => b[1].t - a[1].t || b[2] - a[2]).slice(0, 15);   // máximo 15; si hay empate, se conserva el más nuevo
    Store.set('wx-cache', Object.fromEntries(keep.reverse().map(([k, v]) => [k, v])));   // se guarda del más viejo al más nuevo
  },

  // Devuelve los datos (de memoria si tienen menos de 10 min). Si no hay internet, los últimos guardados con stale = true.
  async load(city, force = false) {
    const hit = this.cache[city.id] || this.persisted(city.id);
    if (hit && !force && Date.now() - hit.t < 600000) { this.cache[city.id] = hit; return { ...hit.data, fetchedAt: hit.t, stale: false }; }
    try {
      const res = await fetch(this.url(city));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const entry = { t: Date.now(), data: this.parse(await res.json()) };
      this.cache[city.id] = entry; this.persist(city.id, entry);
      return { ...entry.data, fetchedAt: entry.t, stale: false };
    } catch (e) {
      if (hit) return { ...hit.data, fetchedAt: hit.t, stale: true };
      throw e;
    }
  },

  // ---------- Chip del escenario ----------
  async show(city) {
    const w = $('#h-weather'), s = $('#h-sun');
    w.hidden = true; s.hidden = true; Cine.weather(null);
    try {
      const d = await this.load(city);
      if (state.cityId !== city.id) return;                           // el usuario ya cambió de ciudad
      const [icon, text] = this.describe(d.code, d.isDay);
      w.textContent = `${icon} ${this.fmtTemp(d.temp)} · ${text}`;
      w.title = 'Ver el pronóstico completo';
      s.textContent = `🌅 ${this.fmtHm(d.sunrise)} · 🌇 ${this.fmtHm(d.sunset)}`;
      w.hidden = false; s.hidden = false;
      Cine.weather(this.scene(d.code, d.isDay, d.cloud, d.wind));      // nubes, lluvia, nieve o tormenta animadas sobre la foto
    } catch (e) { /* sin internet y sin datos guardados: no se muestra */ }
  },

  // ---------- Pantalla "Clima" ----------
  init() {
    const sel = $('#wx-place');
    Trip.options().forEach(g => {                                      // la misma lista de lugares que el planificador
      const og = document.createElement('optgroup'); og.label = g.continent;
      g.items.forEach(i => og.append(new Option(i.label, i.id)));
      sel.append(og);
    });
    sel.addEventListener('change', () => { this.view = sel.value; this.refresh(); });
    $('#wx-unit').onclick = () => { state.tempUnit = state.tempUnit === 'F' ? 'C' : 'F'; saveSettings(); this.show(getCity(state.cityId)); this.refresh(); };
    $('#wx-refresh').onclick = () => this.refresh(true);
    $('#h-weather').onclick = () => { this.view = state.cityId; showView('weather'); };
  },

  open() { this.view = this.view || state.cityId; $('#wx-place').value = this.view; this.refresh(); },

  async refresh(force = false) {
    const city = getCity(this.view), mine = ++this.token;
    $('#wx-unit').textContent = state.tempUnit === 'F' ? '°F → °C' : '°C → °F';
    if (!city) return;
    $('#wx-status').textContent = 'Cargando el clima…';
    try {
      const d = await this.load(city, force);
      if (mine !== this.token) return;
      this.render(city, d);
    } catch (e) {
      if (mine !== this.token) return;
      $('#wx-main').hidden = true;
      $('#wx-status').textContent = 'No se pudo cargar el clima. Revisa tu conexión a internet e inténtalo otra vez.';
    }
  },

  // Avisos prácticos según los datos (solo hechos sobre los datos recibidos)
  notes(d) {
    const out = [], today = d.days[0] || {};
    if (d.code >= 95) out.push('⛈️ Hay tormenta en la zona: evita los espacios abiertos y los árboles aislados.');
    if ([56, 57, 66, 67].includes(d.code)) out.push('🧊 Lluvia o llovizna helada: cuidado con el suelo resbaladizo.');
    if ([65, 67, 82].includes(d.code)) out.push('🌧️ Lluvia fuerte en este momento.');
    if (d.wind != null && d.wind >= 50) out.push(`💨 Viento ${this.windLabel(d.wind).toLowerCase()} (${Math.round(d.wind)} km/h).`);
    if (d.uv != null && d.uv >= 8) out.push(`☀️ Índice UV ${this.uvLabel(d.uv)} hoy (${d.uv.toFixed(1)}): usa protección solar.`);
    if (today.max != null && today.max >= 35) out.push(`🥵 Calor intenso: máxima de ${this.fmtTemp(today.max)} hoy.`);
    if (today.min != null && today.min <= 0) out.push(`🥶 Temperaturas bajo cero: mínima de ${this.fmtTemp(today.min)} hoy.`);
    return out;
  },

  dayLabel(date, i) {
    if (i === 0) return 'Hoy'; if (i === 1) return 'Mañana';
    const [y, m, d] = date.split('-').map(Number), name = new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('es', { weekday: 'long', timeZone: 'UTC' });
    return name.charAt(0).toUpperCase() + name.slice(1);
  },

  render(city, d) {
    const [icon, text] = this.describe(d.code, d.isDay), sc = this.scene(d.code, d.isDay, d.cloud, d.wind), num = (v, f) => (v == null ? '—' : f(v));
    $('#wx-main').hidden = false;
    $('#wx-scene').className = 'wx-scene ' + [sc.sun && 'sun', sc.moon && 'moon', sc.stars && 'stars', !d.isDay && 'night', sc.dark && 'dark', sc.clouds && 'c' + sc.clouds, sc.rain && 'rain' + sc.rain, sc.snow && 'snow' + sc.snow, sc.storm && 'storm', sc.fog && 'fog'].filter(Boolean).join(' ');
    $('#wx-scene').style.setProperty('--drift', sc.drift + 's');
    $('#wx-temp').textContent = this.fmtTemp(d.temp);
    $('#wx-desc').textContent = `${icon} ${text}`;
    $('#wx-name').textContent = `${city.name}, ${city.country}` + (d.feels != null ? ` · Sensación ${this.fmtTemp(d.feels)}` : '');
    const tiles = [
      ['🌡️', this.fmtTemp(d.feels), 'Sensación térmica'], ['💧', num(d.humidity, v => v + ' %'), 'Humedad'],
      ['💨', num(d.wind, v => `${Math.round(v)} km/h ${this.cardinal(d.dir) ? 'del ' + this.cardinal(d.dir) : ''}`), `Viento · ${this.windLabel(d.wind)}`], ['🌬️', num(d.gust, v => Math.round(v) + ' km/h'), 'Ráfagas'],
      ['☁️', num(d.cloud, v => v + ' %'), 'Nubosidad'], ['🌧️', num(d.precip, v => v + ' mm'), 'Precipitación ahora'],
      ['🔆', num(d.uv, v => `${v.toFixed(1)} · ${this.uvLabel(v)}`), 'Índice UV máximo hoy'], ['🌅', this.fmtHm(d.sunrise), 'Amanecer'], ['🌇', this.fmtHm(d.sunset), 'Atardecer']
    ];
    $('#wx-tiles').innerHTML = tiles.map(([i, v, l]) => `<div class="tile"><span class="ic">${i}</span><strong>${v}</strong><small>${l}</small></div>`).join('');
    const notes = this.notes(d);
    $('#wx-notes').innerHTML = notes.map(n => `<li>${n}</li>`).join('');
    $('#wx-hours').innerHTML = d.hours.map(h => `<div class="wx-hour"><small>${this.fmtHm(h.hm)}</small><span>${this.describe(h.code, h.isDay)[0]}</span><strong>${this.fmtTemp(h.temp)}</strong><small>${num(h.pop, v => '💧 ' + v + ' %')}</small></div>`).join('');
    const lo = Math.min(...d.days.map(x => x.min).filter(v => v != null)), hi = Math.max(...d.days.map(x => x.max).filter(v => v != null)), span = hi - lo || 1;
    $('#wx-days').innerHTML = d.days.map((x, i) => `<div class="wx-day"><span class="wx-dn">${this.dayLabel(x.date, i)}</span><span>${this.describe(x.code, true)[0]}</span>
      <small class="wx-pop">${num(x.pop, v => '💧 ' + v + ' %')}</small><small>${this.fmtTemp(x.min)}</small>
      <div class="wx-range"><i style="left:${x.min == null ? 0 : (x.min - lo) / span * 100}%;width:${x.min == null || x.max == null ? 0 : Math.max(4, (x.max - x.min) / span * 100)}%"></i></div><strong>${this.fmtTemp(x.max)}</strong></div>`).join('');
    const mins = Math.max(0, Math.round((Date.now() - d.fetchedAt) / 60000));
    $('#wx-status').textContent = d.stale ? `⚠️ Sin conexión: se muestran datos guardados hace ${mins} min.` : `Actualizado a las ${new Date(d.fetchedAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}`;
    $('#wx-src').textContent = 'Datos: Open-Meteo.com (uso no comercial). Las animaciones son una representación del estado del cielo, no una imagen real.';
    Achievements.unlock('weather');
  }
};
