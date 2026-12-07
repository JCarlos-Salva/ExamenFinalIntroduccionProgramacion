/* profile.js — Estadísticas de uso y pantalla "Mi perfil".
   Se guardan con Store ('stats'), así que con sesión iniciada también viajan a MySQL. */
const Stats = {
  data: Object.assign({ games: 0, answered: 0, correct: 0, history: [], seconds: 0, since: Date.now(), visits: {}, alarms: 0, laps: 0 }, Store.get('stats', {})),
  dirty: false,

  init() {
    // Tiempo de uso: suma 10 s cada 10 s, solo si la pestaña está visible
    setInterval(() => { if (!document.hidden) { this.data.seconds += 10; this.dirty = true; } }, 10000);
    setInterval(() => this.save(), 30000);
    window.addEventListener('beforeunload', () => this.save());
  },

  save() { if (this.dirty) { Store.set('stats', this.data); this.dirty = false; } },
  bump(key) { this.data[key] = (this.data[key] || 0) + 1; this.dirty = true; this.save(); },
  visit(id) { this.data.visits[id] = (this.data.visits[id] || 0) + 1; this.dirty = true; this.save(); },
  answer(ok) { this.data.answered++; if (ok) this.data.correct++; this.dirty = true; },
  game(points) {
    this.data.games++;
    this.data.history = [...this.data.history, points].slice(-10);          // últimos 10 puntajes
    this.dirty = true; this.save();
  },

  fmtTime(sec) {
    const m = Math.floor(sec / 60);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  },

  topCity() {
    const best = Object.entries(this.data.visits).sort((a, b) => b[1] - a[1])[0];
    return best ? getCity(best[0]) : null;
  },

  // Datos de las tarjetas de estadísticas (sin tocar el DOM, fácil de probar)
  tiles() {
    const d = this.data, top = this.topCity(), got = Achievements.defs.filter(x => Achievements.has(x.id)).length;
    return [
      { icon: '⏱', value: this.fmtTime(d.seconds), label: 'Tiempo en la web' },
      { icon: '🗺️', value: `${CITIES.filter(c => Achievements.data.visited.includes(c.id)).length}/${CITIES.length}`, label: 'Ciudades de WORLD TIME' },
      { icon: '🛂', value: `${Passport.count()}/${Passport.total()}`, label: 'Países en el pasaporte' },
      { icon: '🏅', value: `${got}/${Achievements.defs.length}`, label: 'Logros' },
      { icon: '🎮', value: d.games, label: 'Partidas del desafío' },
      { icon: '✅', value: d.answered ? Math.round(d.correct / d.answered * 100) + '%' : '—', label: 'Precisión' },
      { icon: '🏆', value: Quiz.best, label: 'Mejor puntaje' },
      { icon: '🍅', value: Focus.data.totalN, label: 'Sesiones de concentración' },
      { icon: '🎖️', value: `Nivel ${Progress.level()}`, label: `${Progress.data.xp.toLocaleString('es')} XP · ${Progress.title()}` },
      { icon: '🥇', value: Auth.me ? '#' + Auth.me.rank : (Auth.user ? '—' : 'Sin cuenta'), label: 'Puesto en el ranking' },
      { icon: '⭐', value: favs.length, label: 'Ciudades favoritas' },
      { icon: '⏰', value: d.alarms, label: 'Alarmas creadas' },
      { icon: '💬', value: Achievements.data.talks, label: 'Charlas con el personaje' },
      { icon: top ? top.flag : '🌍', value: top ? top.name : '—', label: 'Ciudad más visitada' }
    ];
  },

  render() {
    const user = Auth.user, name = user ? user.name : 'Invitado';
    let hue = 0;
    for (const ch of name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;              // color del avatar según el nombre
    const av = $('#pf-avatar');
    av.textContent = Progress.avatarEmoji() || name.trim().charAt(0).toUpperCase() || '?';        // avatar ganado por nivel, o tu inicial
    av.style.background = `hsl(${hue} 60% 45%)`;
    $('#pf-name').textContent = name;                                              // textContent: nunca se interpreta como HTML
    const since = user && user.created_at ? new Date(user.created_at.replace(' ', 'T')) : new Date(this.data.since);
    $('#pf-sub').textContent = user
      ? `${user.email} · Miembro desde ${since.toLocaleDateString('es')}`
      : `Invitado · Inicia sesión para guardar tu progreso en la nube · Usas la web desde ${since.toLocaleDateString('es')}`;

    const mine = CITIES.find(c => c.tz === Clock.myTz);
    $('#pf-tz').textContent = `${Clock.myTz.replace('_', ' ')} · ${Clock.utcLabel(Clock.myTz)}` + (mine ? ` (${mine.flag} ${mine.name})` : '');
    $('#pf-clock').dataset.clock = Clock.myTz;                                       // el reloj de X se actualiza solo con tick()

    $('#pf-tiles').innerHTML = this.tiles().map(t =>
      `<div class="tile"><span class="ic">${t.icon}</span><strong>${t.value}</strong><small>${t.label}</small></div>`).join('');

    // Gráfico de barras con los últimos puntajes
    const h = this.data.history, chart = $('#pf-chart');
    if (!h.length) { chart.innerHTML = '<p class="empty">Aún no has jugado. Completa el Desafío horario para ver tu progreso aquí.</p>'; }
    else {
      const max = Math.max(500, ...h);
      chart.innerHTML = '<div class="bars">' + h.map((p, i) =>
        `<div class="bcol"><span class="bval">${p}</span><div class="bar" style="height:${Math.max(4, p / max * 100)}%"></div><small>${i + 1}</small></div>`).join('') + '</div>';
    }

    // Banderas: encendidas las ciudades que ya visitaste
    $('#pf-cities').innerHTML = '<div class="flags">' + CITIES.map(c =>
      `<span class="cflag ${Achievements.data.visited.includes(c.id) ? 'on' : ''}" title="${c.name}">${c.flag}<small>${c.name}</small></span>`).join('') + '</div>';
    Achievements.unlock('profile');
  }
};
