/* menu.js — Menú de navegación por secciones: una tira corta arriba y, al pulsar una sección, se despliega
   un panel con sus páginas. Es la ÚNICA lista de páginas del menú: para añadir una página, se agrega aquí. */
const Menu = {
  // Una sección con "items" se despliega; una con "view" abre su página directamente
  groups: [
    { id: 'home', view: 'home', icon: '🕒', label: 'Reloj mundial' },
    { id: 'explore', icon: '🌍', label: 'Explorar', items: [
      { view: 'explore', icon: '🏙️', label: 'Explorar ciudades', desc: 'Tarjetas con la hora en vivo de cada ciudad' },
      { view: 'map', icon: '🗺️', label: 'Mapa mundial', desc: 'Marcadores y la sombra de la noche real' },
      { view: 'weather', icon: '🌦️', label: 'Clima', desc: 'Pronóstico, viento, humedad y escena animada' },
      { view: 'finder', icon: '🌅', label: 'Amanecer y atardecer', desc: 'Dónde amanece, atardece o es de noche' }
    ] },
    { id: 'tools', icon: '🧰', label: 'Herramientas', items: [
      { view: 'compare', icon: '🔀', label: 'Comparar horarios', desc: 'Varias ciudades y la mejor hora para reunirse' },
      { view: 'trip', icon: '✈️', label: 'Planificador de viaje', desc: 'Hora de llegada con zonas horarias y horario de verano' },
      { view: 'focus', icon: '🎯', label: 'Modo concentración', desc: 'Pomodoro con sonido ambiental y estadísticas' },
      { view: 'alarms', icon: '⏰', label: 'Alarmas', desc: 'Por ciudad, con sonido y animación' },
      { view: 'stopwatch', icon: '⏱️', label: 'Cronómetro', desc: 'Con vueltas' },
      { view: 'timer', icon: '⏳', label: 'Temporizador', desc: 'Cuenta atrás con aviso' },
      { view: 'countdown', icon: '📅', label: 'Cuenta regresiva', desc: 'Días, horas y minutos hasta tus eventos' }
    ] },
    { id: 'play', icon: '🎮', label: 'Retos', items: [
      { view: 'quiz', icon: '🧠', label: 'Desafío horario', desc: 'Quiz de husos horarios con ranking' },
      { view: 'quests', icon: '🎖️', label: 'Misiones y nivel', desc: 'XP, misiones diarias, retos semanales y recompensas' },
      { view: 'passport', icon: '🛂', label: 'Pasaporte mundial', desc: 'Un sello por cada país que exploras' },
      { view: 'achievements', icon: '🏅', label: 'Logros', desc: 'Insignias que vas desbloqueando' }
    ] },
    { id: 'profile', view: 'profile', icon: '👤', label: 'Perfil' }
  ],
  badges: {}, openId: null, current: 'home',

  views() { return this.groups.flatMap(g => (g.items ? g.items.map(i => i.view) : [g.view])); },
  has(view) { return this.views().includes(view); },
  groupOf(view) { return this.groups.find(g => g.view === view || (g.items && g.items.some(i => i.view === view))); },

  init() {
    const nav = $('#nav');
    nav.innerHTML = '';
    this.groups.forEach(g => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.group = g.id;
      b.innerHTML = `<span class="n-ic">${g.icon}</span><span class="n-lb">${g.label}</span>` + (g.items ? '<span class="caret" aria-hidden="true">▾</span>' : '');
      if (g.items) { b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-expanded', 'false'); }
      b.onclick = () => (g.items ? this.toggle(g.id) : (this.close(), showView(g.view)));
      nav.append(b);
    });
    // Se cierra al pulsar fuera del menú o con Escape
    document.addEventListener('click', e => { if (this.openId && !e.target.closest('#nav, #menu-panel')) this.close(); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !this.openId) return;
      const id = this.openId; this.close();
      const b = $(`#nav button[data-group="${id}"]`); if (b) b.focus();
    });
    this.refresh(this.current);
  },

  toggle(id) { if (this.openId === id) this.close(); else this.open(id); },

  open(id) {
    const g = this.groups.find(x => x.id === id);
    if (!g || !g.items) return;
    this.openId = id;
    const panel = $('#menu-panel'), grid = document.createElement('div');
    panel.innerHTML = ''; grid.className = 'menu-grid';
    g.items.forEach(it => {
      const b = document.createElement('button'), badge = this.badges[it.view];
      b.type = 'button'; b.className = 'menu-item' + (it.view === this.current ? ' on' : ''); b.dataset.view = it.view;
      b.setAttribute('role', 'menuitem');
      b.innerHTML = `<span class="mi-ic">${it.icon}</span><strong>${it.label}${badge ? ` <em>${badge}</em>` : ''}</strong><small>${it.desc}</small>`;
      b.onclick = () => { this.close(); showView(it.view); };
      grid.append(b);
    });
    panel.append(grid);
    panel.hidden = false;
    this.refresh(this.current);
  },

  close() { this.openId = null; $('#menu-panel').hidden = true; this.refresh(this.current); },

  // Marca la sección de la página actual y el estado abierto/cerrado de los botones
  refresh(view) {
    this.current = view;
    const gid = (this.groupOf(view) || {}).id;
    $$('#nav button').forEach(b => {
      b.classList.toggle('on', b.dataset.group === gid);
      b.classList.toggle('open', b.dataset.group === this.openId);
      if (b.getAttribute('aria-haspopup')) b.setAttribute('aria-expanded', String(b.dataset.group === this.openId));
    });
    $$('#menu-panel .menu-item').forEach(b => b.classList.toggle('on', b.dataset.view === view));
  },

  // Texto pequeño junto al nombre de una página del panel (por ejemplo, los logros: 3/16)
  badge(view, text) { this.badges[view] = text; }
};
