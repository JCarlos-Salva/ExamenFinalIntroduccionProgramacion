/* achievements.js — Logros: insignias que se desbloquean al usar la aplicación (se guardan en LocalStorage). */
const Achievements = {
  defs: [
    { id: 'first',    icon: '🧭', name: 'Primer paso',        desc: 'Cambia de ciudad por primera vez' },
    { id: 'explorer', icon: '🗺️', name: 'Explorador',         desc: 'Visita 5 ciudades' },
    { id: 'globe',    icon: '🌍', name: 'Vuelta al mundo',    desc: 'Visita las 11 ciudades' },
    { id: 'fav',      icon: '⭐', name: 'Coleccionista',      desc: 'Guarda una ciudad favorita' },
    { id: 'chat',     icon: '💬', name: 'Buen conversador',   desc: 'Habla 5 veces con el personaje' },
    { id: 'alarm',    icon: '⏰', name: 'Puntual',            desc: 'Crea una alarma' },
    { id: 'lap',      icon: '🏁', name: 'Velocista',          desc: 'Registra una vuelta en el cronómetro' },
    { id: 'music',    icon: '🎵', name: 'Banda sonora',       desc: 'Activa la música de una ciudad' },
    { id: 'tour',     icon: '🚀', name: 'Piloto automático',  desc: 'Activa la vuelta al mundo' },
    { id: 'quiz',     icon: '🎓', name: 'Cerebro horario',    desc: 'Acierta 8 o más en el desafío' },
    { id: 'perfect',  icon: '💯', name: 'Perfección',         desc: 'Acierta las 10 preguntas del desafío' },
    { id: 'sky',       icon: '☀️', name: 'Domador del Sol',    desc: 'Arrastra el sol para viajar en el tiempo' },
    { id: 'profile',   icon: '👤', name: 'Autoconocimiento',   desc: 'Abre tu perfil y mira tus estadísticas' },
    { id: 'pp10',      icon: '🛂', name: 'Sello a sello',      desc: 'Consigue 10 sellos en tu pasaporte' },
    { id: 'pp50',      icon: '📖', name: 'Pasaporte lleno',    desc: 'Consigue 50 sellos en tu pasaporte' },
    { id: 'trip',      icon: '✈️', name: 'Viajero planificado', desc: 'Guarda un viaje en el planificador' },
    { id: 'focus1',    icon: '🍅', name: 'Primer pomodoro',    desc: 'Completa una sesión de concentración' },
    { id: 'focus10',   icon: '🎯', name: 'Enfocado',           desc: 'Completa 10 sesiones de concentración' },
    { id: 'lvl5',      icon: '🎖️', name: 'Nivel 5',            desc: 'Llega al nivel 5' },
    { id: 'lvl10',     icon: '🏵️', name: 'Nivel 10',           desc: 'Llega al nivel 10' },
    { id: 'weather',   icon: '🌦️', name: 'Meteorólogo',        desc: 'Abre el pronóstico completo de un lugar' },
    { id: 'secret',   icon: '🕹️', name: 'Secreto',            desc: 'Descubre el código secreto (pista: un clásico de los videojuegos)' }
  ],
  data: Store.get('ach', { done: {}, visited: [], talks: 0 }),

  init() {
    $('#ach-reset').onclick = () => {
      if (!confirm('¿Borrar todos tus logros?')) return;
      this.data = { done: {}, visited: [state.cityId], talks: 0 };
      this.save(); this.render();
    };
    this.render();
  },

  save() { Store.set('ach', this.data); },
  has(id) { return !!this.data.done[id]; },

  unlock(id) {
    if (this.has(id)) return;
    const d = this.defs.find(x => x.id === id);
    if (!d) return;
    this.data.done[id] = Date.now();
    this.save();
    toast(`🏅 Logro desbloqueado: ${d.name}`, 'ok');
    Walker.cheer(`¡Logro: ${d.name}! ${d.icon}`);
    if (['globe', 'perfect', 'secret'].includes(id)) Confetti.burst();
    this.render();
    if (typeof Progress !== 'undefined' && Progress.ready) Progress.addXp(Progress.ACHIEVEMENT_XP, `Logro: ${d.name}`);
  },

  // Se llama cada vez que se muestra una ciudad
  visit(id) {
    if (!this.data.visited.includes(id)) { this.data.visited.push(id); this.save(); }
    const n = this.data.visited.length;
    if (n >= 2) this.unlock('first');
    if (n >= 5) this.unlock('explorer');
    if (CITIES.every(c => this.data.visited.includes(c.id))) this.unlock('globe');   // las 11 ciudades de WORLD TIME
    this.render();
  },

  talk() {
    this.data.talks++;
    this.save();
    if (this.data.talks >= 5) this.unlock('chat');
  },

  render() {
    const got = this.defs.filter(d => this.has(d.id)).length;
    $('#ach-sum').textContent = `${got} de ${this.defs.length} logros · Ciudades visitadas: ${CITIES.filter(c => this.data.visited.includes(c.id)).length}/${CITIES.length}`;
    $('#ach-grid').innerHTML = this.defs.map(d => {
      const ok = this.has(d.id);
      return `<div class="badge ${ok ? 'got' : 'locked'}"><span class="ic">${ok ? d.icon : '🔒'}</span><strong>${d.name}</strong><small>${d.desc}</small></div>`;
    }).join('');
    Menu.badge('achievements', `${got}/${this.defs.length}`);   // se ve junto a "Logros" en el menú de Retos
  }
};
