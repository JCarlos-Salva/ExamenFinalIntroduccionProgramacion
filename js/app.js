/* app.js — Archivo principal: ajustes, navegación, fondo de video, tarjetas, favoritas, comparador y mapa. */

// Las 11 ciudades de WORLD TIME o, para los demás países, la capital (Countries.city, ids "c-xx")
const getCity = id => CITIES.find(c => c.id === id) || Countries.city(id);
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // busca sin importar tildes

// Ajustes guardados (se mezclan con los valores por defecto)
const state = Object.assign({ cityId: 'lima', h12: false, video: true, sound: true, theme: 'dark', tempUnit: 'C' }, Store.get('settings', {}));
let favs = Store.get('favs', []);
// Primera visita: si tu zona horaria coincide con una ciudad, empieza en ella
if (!Store.get('settings', null)) { const mine = CITIES.find(c => c.tz === Clock.myTz); if (mine) state.cityId = mine.id; }
let cmpIds = ['lima', 'tokyo', 'new-york'];
const TIPS = { london: ['top', [0, -8]], paris: ['right', [10, 0]], madrid: ['left', [-10, 0]], rome: ['bottom', [0, 8]], 'new-york': ['left', [-10, 0]] };
let map = null, markers = {}, activeVideo = 0;

function saveSettings() { Store.set('settings', state); }

// ---------- Navegación ----------
function showView(v) {
  $$('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
  Menu.close(); Menu.refresh(v);
  document.body.dataset.view = v;
  history.replaceState(null, '', '#' + v);
  if (v === 'map') initMap();
  if (v === 'compare') { renderCompare(); Planner.render(cmpIds); }
  if (v === 'quiz') Auth.loadRanking();
  if (v === 'finder') Finder.update();
  if (v === 'passport') Passport.render();
  if (v === 'trip') Trip.update();
  if (v === 'weather') Weather.open();
  if (v === 'focus') Focus.render();
  if (v === 'quests') Progress.render();
  if (v === 'profile') { Stats.render(); Auth.loadRanking().then(() => Stats.render()); }
  window.scrollTo(0, 0);
}

// ---------- Ajustes (tema, 12/24 h, video, sonido) ----------
function applySettings() {
  document.documentElement.dataset.theme = state.theme;
  $('#set-h12').textContent = state.h12 ? '12h' : '24h';
  // ❚❚ = el fondo se está moviendo (púlsalo para pausar) · ▶ = está en pausa (púlsalo para reanudar)
  $('#set-video').classList.toggle('off', !state.video);
  $('#set-video').textContent = state.video ? '❚❚' : '▶';
  document.body.classList.toggle('still', !state.video);          // congela las animaciones de fotos y efectos
  Cine.paused = !state.video;
  // 🔊 / 🔇 = sonido general (música, alarmas y avisos)
  $('#set-sound').classList.toggle('off', !state.sound);
  $('#set-sound').textContent = state.sound ? '🔊' : '🔇';
  if (Music.el) Music.el.muted = !state.sound;
  if (typeof Ambient !== 'undefined') Ambient.setMuted(!state.sound);          // el sonido ambiental del modo concentración también se silencia
  if (window.L) setMapTiles();
}

// ---------- Fondo de video con fundido ----------
function setBackground() {
  const c = getCity(state.cityId), vids = $$('.sv');
  $('#bg-fallback').style.background = c.gradient;
  $('#stage-fb').style.background = c.gradient;
  Cine.play(c);   // las fotos de la ciudad (assets/images/<id>.jpg, <id>-2.jpg…) se mueven como un video
  const next = vids[1 - activeVideo], prev = vids[activeVideo];
  if (!c.video) { prev.classList.remove('active'); setTimeout(() => prev.pause(), 900); return; }   // países sin video propio
  next.onloadeddata = () => {
    next.classList.add('active');
    if (state.video) next.play().catch(() => {}); else next.pause();      // en pausa, el video queda quieto
    prev.classList.remove('active'); activeVideo = 1 - activeVideo;
    setTimeout(() => prev.pause(), 900);
  };
  next.onerror = () => { prev.classList.remove('active'); console.warn('No se pudo cargar el video:', c.video); };   // sin video: se ve la imagen o el gradiente
  next.src = c.video; next.load();
}

// ---------- Reloj principal ----------
function selectCity(id) {
  state.cityId = id; saveSettings();
  Achievements.visit(id); Stats.visit(id); Passport.visit(id); Progress.event('city', { key: id }); Weather.show(getCity(id));
  const hero = $('#hero');
  hero.classList.remove('in'); void hero.offsetWidth; hero.classList.add('in');   // reinicia la animación
  renderHome(); setBackground(); renderCards(); renderStrip(); Music.load(getCity(id)); Walker.enter(getCity(id)); tick();
}

// Franja inferior: las demás ciudades, pequeñas y con su hora. Al hacer clic se cambia a esa zona horaria.
function renderStrip() {
  const box = $('#strip');
  box.innerHTML = '';
  CITIES.filter(c => c.id !== state.cityId).forEach(c => {
    const b = document.createElement('button');
    b.className = 'scity';
    b.innerHTML = `<strong>${c.flag} ${c.name}</strong><div class="xwrap"><pre class="xm" data-sec="0" data-clock="${c.tz}"></pre></div><small data-clock="${c.tz}" data-fmt="utc"></small>`;
    b.onclick = () => selectCity(c.id);
    box.append(b);
  });
}

function renderHome() {
  const c = getCity(state.cityId);
  $('#h-flag').textContent = c.flag;
  $('#h-city').textContent = c.name;
  $('#h-country').textContent = c.country;
  $('#h-info').textContent = c.info;
  $('#h-fav').textContent = favs.includes(c.id) ? '★ Quitar de favoritas' : '☆ Añadir a favoritas';
  renderFavs();
}

// Se ejecuta cada segundo
function tick() {
  const c = getCity(state.cityId), now = new Date(), hero = Sky.now(), ph = Clock.phase(c.tz, hero);   // hero = hora del reloj principal (puede estar simulada con el sol)
  const ht = Clock.hms(c.tz, state.h12, true, hero);
  XM.set($('#h-time'), ht.text, ht.suffix);
  if (!Ring.active) document.title = Focus.title() || `${ht.text.slice(0, 5)}${ht.suffix ? ' ' + ht.suffix : ''} · ${c.name} — WORLD TIME`;   // la hora se ve en la pestaña
  $('#h-date').textContent = Clock.date(c.tz, 'full', hero);
  $('#h-tz').textContent = `${c.tz.replace('_', ' ')} · ${Clock.utcLabel(c.tz, hero)}`;
  $('#h-diff').textContent = Clock.diffLabel(c.tz, hero);
  $('#h-dn').textContent = `${ph.icon} ${ph.name}`;
  // Barra del día: el sol/luna se mueve según la hora local (0:00 a la izquierda, 24:00 a la derecha)
  const lp = Clock.parts(c.tz, hero);
  $('#sun').style.left = ((lp.h * 60 + lp.mi) / 1440 * 100) + '%';
  $('#sun').textContent = ph.day ? '☀️' : '🌙';
  updateAnalog(lp);
  Sky.render(lp, ph);
  // Comparación con TU hora (la del dispositivo)
  const dme = (Clock.offsetMin(c.tz, hero) - Clock.offsetMin(Clock.myTz, hero)) / 60, mt = Clock.hms(Clock.myTz, state.h12, false, hero);
  $('#h-me').textContent = `📍 Tú: ${mt.text}${mt.suffix ? ' ' + mt.suffix : ''} · ` + (dme === 0 ? 'misma hora que tú' : `${c.name} ${dme > 0 ? '+' : '−'}${Math.abs(dme)} h de tu hora`);
  document.body.dataset.dn = ph.day ? 'day' : 'night';     // cambia el color de acento
  // Cualquier elemento con data-clock="zona" se actualiza solo (tarjetas, favoritas, popups)
  $$('[data-clock]').forEach(el => {
    const tz = el.dataset.clock, f = el.dataset.fmt;
    if (f === 'date') el.textContent = Clock.date(tz, 'short', now);
    else if (f === 'dn') { const p = Clock.phase(tz, now); el.textContent = `${p.icon} ${p.name}`; }
    else if (f === 'utc') el.textContent = Clock.utcLabel(tz, now);
    else { const t = Clock.hms(tz, state.h12, el.dataset.sec !== '0', now); XM.set(el, t.text, t.suffix); }
  });
  Alarms.tick(); Countdown.tick();
  if (document.body.dataset.view === 'compare' && !$('#cmp-time').value) renderCompare();
  if (document.body.dataset.view === 'finder') Finder.update();
  if (document.body.dataset.view === 'quests') Progress.tickTimers();
  if (document.body.dataset.view === 'map') updateMap();
}

// ---------- Favoritas ----------
function toggleFav(id) {
  favs = favs.includes(id) ? favs.filter(f => f !== id) : [...favs, id];
  Store.set('favs', favs);
  renderHome(); renderCards(); tick();
  if (favs.includes(id)) Achievements.unlock('fav');
}

function renderFavs() {
  const box = $('#fav-list');
  box.innerHTML = '';
  if (!favs.length) { box.innerHTML = '<p class="empty">Marca una ciudad con ☆ y aparecerá aquí con su hora.</p>'; return; }
  favs.forEach(id => {
    const c = getCity(id), row = document.createElement('div');
    row.className = 'fav';
    row.innerHTML = `<button class="fav-go">${c.flag} ${c.name}</button><div class="xwrap xtime"><pre class="xm" data-clock="${c.tz}"></pre></div><button class="x" aria-label="Quitar ${c.name}">×</button>`;
    $('.fav-go', row).onclick = () => selectCity(id);
    $('.x', row).onclick = () => toggleFav(id);
    box.append(row);
  });
}

// ---------- Explorar ciudades ----------
function renderCards() {
  const q = norm($('#search').value.trim()), grid = $('#city-grid');
  const list = CITIES.filter(c => norm(c.name + ' ' + c.country).includes(q));
  grid.innerHTML = '';
  if (!list.length) { grid.innerHTML = '<p class="empty">No encontramos “' + $('#search').value.replace(/[<>&]/g, '') + '”. Prueba con otro nombre.</p>'; return; }
  list.forEach(c => {
    const card = document.createElement('article');
    card.className = 'card' + (c.id === state.cityId ? ' current' : '');
    card.style.setProperty('--bgc', c.gradient);
    card.innerHTML = `
      <div class="card-top"><span class="flag">${c.flag}</span><button class="star" aria-label="Favorita">${favs.includes(c.id) ? '★' : '☆'}</button></div>
      <h3>${c.name}</h3><p class="sub">${c.country}</p>
      <div class="xwrap"><pre class="xm" data-clock="${c.tz}"></pre></div>
      <p class="sub" data-clock="${c.tz}" data-fmt="date"></p>
      <p class="sub" data-clock="${c.tz}" data-fmt="dn"></p>
      <button class="btn primary pick">Ver reloj</button>`;
    $('.pick', card).onclick = () => { selectCity(c.id); showView('home'); };
    $('.star', card).onclick = () => toggleFav(c.id);
    grid.append(card);
  });
}

// ---------- Comparar horarios ----------
function renderCompare() {
  const chips = $('#cmp-chips');
  if (!chips.children.length) {
    CITIES.forEach(c => {
      const b = document.createElement('button');
      b.className = 'chipbtn'; b.textContent = `${c.flag} ${c.name}`; b.dataset.id = c.id;
      b.onclick = () => { cmpIds = cmpIds.includes(c.id) ? cmpIds.filter(i => i !== c.id) : [...cmpIds, c.id]; renderCompare(); Planner.render(cmpIds); };
      chips.append(b);
    });
  }
  $$('.chipbtn', chips).forEach(b => b.classList.toggle('on', cmpIds.includes(b.dataset.id)));

  const hhmm = $('#cmp-time').value;
  const base = hhmm ? Clock.limaInstant(hhmm) : new Date();      // hora elegida en Lima, o "ahora"
  const out = $('#cmp-result');
  if (cmpIds.length < 2) { out.innerHTML = '<p class="empty">Selecciona al menos dos ciudades para compararlas.</p>'; return; }
  out.innerHTML = '';
  cmpIds.forEach(id => {
    const c = getCity(id), shift = Clock.dayShift(c.tz, base), ph = Clock.phase(c.tz, base);
    const row = document.createElement('div');
    row.className = 'item';
    row.innerHTML = `<div class="grow"><strong>${c.flag} ${c.name}</strong><small>${Clock.date(c.tz, 'short', base)}${shift ? ' (' + (shift > 0 ? '+1 día' : '−1 día') + ')' : ''} · ${Clock.utcLabel(c.tz, base)}</small></div>
      <div class="xwrap xtime"><pre class="xm"></pre></div><small>${Clock.diffLabel(c.tz, base)} ${ph.icon}</small>`;
    const t = Clock.hms(c.tz, state.h12, false, base);
    XM.set($('.xm', row), t.text, t.suffix);
    out.append(row);
  });
}

// ---------- Mapa mundial (Leaflet + OpenStreetMap) ----------
// Fondo del mapa según el tema. Se usan los mapas de CARTO (datos de OpenStreetMap) porque
// openstreetmap.org bloquea las páginas abiertas como archivo (file://) con el error "403 Access blocked".
let tiles = null;
function setMapTiles() {
  if (!map) return;
  // Eliminar el mapa anterior si existe
  if (tiles) {
    map.removeLayer(tiles);
  }
  // Cargar mapa mundial OpenStreetMap
  tiles = L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }
  ).addTo(map);
}

function initMap() {
  if (!window.L) { $('#map').innerHTML = '<p class="empty">No se pudo cargar el mapa. Revisa tu conexión a internet.</p>'; return; }
  if (!map) {
    map = L.map('map', { worldCopyJump: true, minZoom: 2 }).setView([20, 10], 2);
    setMapTiles();
    nightLayer = L.polygon(Sun.terminator(), { stroke: false, fillColor: '#000', fillOpacity: 0.4, interactive: false }).addTo(map);   // sombra de la noche real
    lastNight = Date.now();
    CITIES.forEach(c => {
      const m = L.circleMarker([c.lat, c.lng], { radius: 9, weight: 2, color: '#fff', fillOpacity: 1 }).addTo(map);
      const tip = TIPS[c.id] || ['top', [0, -8]];   // dirección distinta en Europa para que no se encimen
      m.bindTooltip('', { permanent: true, direction: tip[0], offset: tip[1], className: 'maptip' });
      const pop = document.createElement('div');
      pop.className = 'pop';
      pop.innerHTML = `<strong>${c.flag} ${c.name}</strong><div class="xwrap"><pre class="xm" data-clock="${c.tz}"></pre></div><p>${c.info}</p>`;
      const go = document.createElement('button');
      go.className = 'btn primary'; go.textContent = 'Ver reloj';
      go.onclick = () => { selectCity(c.id); showView('home'); };
      pop.append(go);
      m.bindPopup(pop);
      markers[c.id] = m;
    });
  }
  setTimeout(() => map.invalidateSize(), 60);
  updateMap();
}

function updateMap() {
  if (!map) return;
  if (nightLayer && Date.now() - lastNight > 30000) { nightLayer.setLatLngs(Sun.terminator()); lastNight = Date.now(); }
  CITIES.forEach(c => {
    const ph = Clock.phase(c.tz), m = markers[c.id];
    m.setStyle({ fillColor: ph.day ? '#ffb347' : '#5b74e8' });
    const t = Clock.hms(c.tz, state.h12, false), d = XM.draw(t.text, t.suffix);
    m.setTooltipContent(`${c.name} ${ph.day ? '☀' : '☾'}<pre class="xm xt">${d.html}</pre>`);
  });
}

// ---------- Reloj analógico del escenario ----------
function buildAnalog() {
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = i * 30 * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
    ticks += `<line class="${i % 3 === 0 ? 'q' : ''}" x1="${50 + 39 * s}" y1="${50 - 39 * c}" x2="${50 + 44 * s}" y2="${50 - 44 * c}"/>`;
  }
  $('#a-ticks').innerHTML = ticks;
}

function updateAnalog(p) {                       // p = hora local de la ciudad (Clock.parts)
  const rot = (id, deg) => $(id).setAttribute('transform', `rotate(${deg} 50 50)`);
  rot('#a-h', (p.h % 12) * 30 + p.mi * 0.5);
  rot('#a-m', p.mi * 6 + p.s * 0.1);
  rot('#a-s', p.s * 6);
}

// ---------- Código secreto ----------
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
let konamiPos = 0;
function secretMode() {
  Confetti.burst();
  document.body.classList.add('rainbow');
  setTimeout(() => document.body.classList.remove('rainbow'), 8000);
  toast('🕹️ ¡Código secreto! Modo arcoíris por 8 segundos.', 'ok');
  Achievements.unlock('secret');
}

// ---------- Arranque ----------
function init() {
  Menu.init();
  $('#set-theme').onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applySettings(); };
  $('#set-h12').onclick   = () => { state.h12 = !state.h12; saveSettings(); applySettings(); tick(); };
  $('#set-video').onclick = () => {                                  // pausa o reanuda el movimiento del fondo
    state.video = !state.video; saveSettings(); applySettings();
    $$('.sv.active').forEach(v => { if (state.video) v.play().catch(() => {}); else v.pause(); });
    toast(state.video ? '▶ Fondo en movimiento' : '❚❚ Fondo en pausa', 'info');
  };
  $('#set-sound').onclick = () => {
    state.sound = !state.sound; saveSettings(); applySettings();
    if (state.sound) beep(1);
    toast(state.sound ? '🔊 Sonido activado' : '🔇 Sonido silenciado (música y alarmas)', 'info');
  };
  $('#h-fav').onclick = () => toggleFav(state.cityId);
  $('#search').addEventListener('input', renderCards);
  $('#cmp-time').addEventListener('input', renderCompare);
  $('#cmp-now').onclick = () => { $('#cmp-time').value = ''; renderCompare(); };

  if (!getCity(state.cityId)) state.cityId = 'lima';
  applySettings(); renderHome(); renderCards(); renderStrip(); setBackground();
  Music.init(); Music.load(getCity(state.cityId)); Ring.init();
  Walker.init(); Walker.enter(getCity(state.cityId));
  Auth.init(); Sky.init();
  Quiz.init(); Achievements.init(); Stats.init(); Finder.init(); Trip.init(); Weather.init(); Focus.init(); Achievements.visit(state.cityId); Passport.init(); Progress.init();
  buildAnalog();
  Weather.show(getCity(state.cityId));
  setInterval(() => Weather.show(getCity(state.cityId)), 600000);   // actualiza el clima cada 10 minutos
  $('#h-tour').onclick = () => Tour.toggle();
  $('#h-here').onclick = () => {
    const mine = CITIES.find(c => c.tz === Clock.myTz);
    if (mine) { selectCity(mine.id); toast(`📍 Estás en ${mine.flag} ${mine.name}`, 'ok'); }
    else toast(`📍 Tu zona horaria es ${Clock.myTz.replace('_', ' ')} (${Clock.utcLabel(Clock.myTz)}). No está entre las ciudades, pero la ves en el chip "Tú".`, 'info');
  };
  // Pantalla completa: iPhone/Safari móvil NO la permite, así que en esos dispositivos el botón se oculta
  const root = document.documentElement, goFull = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!goFull) $('#set-full').hidden = true;
  $('#set-full').onclick = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const p = goFull.call(root);
      if (p && p.catch) p.catch(() => toast('Tu navegador no permitió la pantalla completa.', 'error'));
    }
  };

  // El reloj se inclina en 3D siguiendo el mouse
  const stage = $('#stage'), clockBox = $('#stage .xbox');
  stage.addEventListener('mousemove', e => {
    const r = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    clockBox.style.transform = `perspective(900px) rotateY(${px * 10}deg) rotateX(${-py * 8}deg)`;
  });
  stage.addEventListener('mouseleave', () => { clockBox.style.transform = ''; });

  // Atajos de teclado en la pantalla principal
  document.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    // Código secreto (Konami): ↑ ↑ ↓ ↓ ← → ← → B A
    const k = e.key.toLowerCase();
    konamiPos = k === KONAMI[konamiPos] ? konamiPos + 1 : (k === KONAMI[0] ? 1 : 0);
    if (konamiPos === KONAMI.length) { konamiPos = 0; secretMode(); }
    if (document.body.dataset.view !== 'home') return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const i = CITIES.findIndex(c => c.id === state.cityId), n = CITIES.length;
      selectCity(CITIES[(i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n].id);
    }
    if (e.key === 'm' || e.key === 'M') Music.toggle();
  });
  Alarms.init(); Stopwatch.init(); Timer.init(); Countdown.init();

  const start = location.hash.slice(1);
  showView(Menu.has(start) ? start : 'home');
  $('#hero').classList.add('in');
  tick(); setInterval(tick, 1000);
}
document.addEventListener('DOMContentLoaded', init);
