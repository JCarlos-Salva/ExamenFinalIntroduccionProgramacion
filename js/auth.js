/* auth.js — Inicio de sesión y registro con PHP + MySQL (XAMPP).
   - Si el servidor PHP no está disponible (Live Server o archivo abierto directo) se puede entrar como invitado.
   - Con sesión iniciada, cada cambio guardado en LocalStorage (Store) se envía también a MySQL. */
const Auth = {
  user: null, mode: 'login', pending: {}, timer: null,
  slideIndex: 0, slideLayer: 0, slideTimer: null,
  KEYS: ['settings', 'favs', 'alarms', 'countdowns', 'ach', 'quiz-best', 'music-vol', 'stats', 'passport', 'trips', 'focus', 'progress'],
  me: null,        // mi puesto en el ranking (lo calcula MySQL)

  // Llamada a la API. Sin cuerpo = GET; con cuerpo = POST en JSON.
  async api(path, body) {
    const opts = body === undefined
      ? { credentials: 'same-origin' }
      : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    const res = await fetch('api/' + path, opts);
    let json;
    try { json = JSON.parse(await res.text()); } catch (e) { throw new Error('NO_PHP'); }   // no es JSON: PHP no está corriendo
    return { status: res.status, json };
  },

  async init() {
    this.bind();
    this.startSlides();
    if (sessionStorage.getItem('wt-guest')) { this.hideOverlay(); this.renderChip(); return; }
    try {
      const { json } = await this.api('me.php');
      if (json.ok === false) { this.showForm('', `${json.error} Puedes entrar como invitado.`, true); return; }
      if (json.user) { this.user = json.user; this.reconcile(json.data || {}); this.enterApp(); }
      else this.showForm('Inicia sesión para ver la hora del mundo.');
    } catch (e) {
      this.showForm('', 'No se encontró el servidor PHP. Abre el proyecto con XAMPP en http://localhost/WORLD_TIME/ (Apache y MySQL encendidos). Mientras tanto puedes entrar como invitado.', true);
    }
  },

  bind() {
    $$('#auth-tabs button').forEach(b => { b.onclick = () => this.setMode(b.dataset.mode); });
    $('#au-form').addEventListener('submit', e => this.submit(e));
    $('#au-guest').onclick = () => { sessionStorage.setItem('wt-guest', '1'); this.hideOverlay(); this.renderChip(); };
  },

  setMode(mode) {
    this.mode = mode;
    $$('#auth-tabs button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    $('#au-name-l').hidden = mode !== 'register';
    $('#au-submit').textContent = mode === 'register' ? 'Crear cuenta' : 'Ingresar';
    $('#au-pass').autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    $('#au-err').textContent = '';
  },

  // El parámetro guest se conserva por compatibilidad: el botón "Entrar como invitado" ahora siempre se muestra
  showForm(status, note = '', guest = false) {
    this.lock();
    $('#auth').hidden = false;
    $('#au-status').textContent = status;
    $('#au-forms').hidden = false;
    $('#au-guest').hidden = false;                       // el botón de invitado siempre está en la portada
    $('#au-note').textContent = note;
    this.startSlides();
  },

  // La web queda bloqueada (inert: no se ve ni se puede usar con el teclado) hasta que la cuenta se valide
  lock() {
    document.body.classList.add('locked');
    $('header.top').inert = true; $('main').inert = true;
  },

  unlock() {
    document.body.classList.remove('locked');
    $('header.top').inert = false; $('main').inert = false;
  },

  hideOverlay() {
    this.unlock();
    clearInterval(this.slideTimer); this.slideTimer = null;       // las fotos dejan de moverse
    const a = $('#auth');
    a.classList.add('leaving');                                    // desvanecer y luego ocultar
    setTimeout(() => { a.hidden = true; a.classList.remove('leaving'); }, 500);
  },

  // ---- Fotos de los países en la pantalla de acceso ----
  startSlides() {
    if (this.slideTimer) return;
    const thumbs = $('#auth-thumbs');
    if (!thumbs.children.length) {
      CITIES.forEach((c, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = c.flag; b.title = `${c.name}, ${c.country}`;
        b.onclick = () => { this.showSlide(i); clearInterval(this.slideTimer); this.slideTimer = setInterval(() => this.showSlide(this.slideIndex + 1), 6000); };
        thumbs.append(b);
      });
    }
    this.showSlide(this.slideIndex);
    this.slideTimer = setInterval(() => this.showSlide(this.slideIndex + 1), 6000);
  },

  // Funde la foto actual con la siguiente (la foto es assets/images/<id>.jpg|png|webp; si no existe se ve el gradiente de la ciudad)
  showSlide(i) {
    const n = CITIES.length, idx = ((i % n) + n) % n, c = CITIES[idx];
    const layers = $$('.auth-slide'), next = layers[this.slideLayer ^ 1], prev = layers[this.slideLayer];
    const imgs = ['jpg', 'jpeg', 'png', 'webp'].map(e => `url(assets/images/${c.id}.${e}) center / cover no-repeat`).join(', ');
    next.style.background = `${imgs}, ${c.gradient}`;
    next.className = 'auth-slide ' + Cine.motion(); void next.offsetWidth; next.classList.add('on');   // cada foto con un movimiento distinto
    prev.classList.remove('on');
    this.slideLayer ^= 1; this.slideIndex = idx;
    $('#auth-cap').textContent = `${c.flag} ${c.name} · ${c.country}`;
    $('#auth-cap-info').textContent = c.info;
    // Reloj de X de la portada: muestra la hora del país de la foto (tick() lo mantiene al día cada segundo)
    const pre = $('#auth-clock'), t = Clock.hms(c.tz, state.h12, true);
    pre.dataset.clock = c.tz;
    XM.set(pre, t.text, t.suffix);
    $$('#auth-thumbs button').forEach((b, k) => b.classList.toggle('on', k === idx));
  },
  err(msg) { $('#au-err').textContent = msg; },

  async submit(e) {
    e.preventDefault();
    const name = $('#au-name').value.trim(), email = $('#au-email').value.trim(), pass = $('#au-pass').value;
    const reg = this.mode === 'register';
    // Validación en el navegador (el servidor valida otra vez)
    if (reg && name.length < 2) return this.err('Escribe tu nombre (mínimo 2 letras).');
    if (!/^\S+@\S+\.\S+$/.test(email)) return this.err('Escribe un correo válido.');
    if (pass.length < 6) return this.err('La contraseña necesita mínimo 6 caracteres.');
    this.err('');
    $('#au-submit').disabled = true;
    try {
      const { json } = await this.api(reg ? 'register.php' : 'login.php', reg ? { name, email, password: pass } : { email, password: pass });
      if (!json.ok) { this.err(json.error || 'No se pudo completar.'); return; }
      this.user = json.user;
      $('#au-pass').value = '';
      if (reg) {                                         // el progreso de invitado pasa a la cuenta nueva
        await this.upload();
        this.enterApp();
        toast(`¡Bienvenido, ${json.user.name}!`, 'ok');
      } else {
        const me = await this.api('me.php');
        const saved = me.json.data || {};
        if (Object.keys(saved).length) {                 // hay datos guardados: se cargan y se reinicia la página
          this.apply(saved); sessionStorage.setItem('wt-synced', '1'); location.reload();
        } else { await this.upload(); this.enterApp(); }
      }
    } catch (error) {
      this.err('No se pudo conectar con el servidor.');
    } finally {
      $('#au-submit').disabled = false;
    }
  },

  enterApp() {
    this.hideOverlay();
    Store.onSet = (k, v) => this.queue(k, v);            // desde ahora cada cambio se guarda también en MySQL
    this.renderChip();
    this.loadRanking();
  },

  // ---- Sincronización LocalStorage <-> MySQL ----
  snapshot() {
    const out = {};
    this.KEYS.forEach(k => { const v = Store.get(k, null); if (v !== null) out[k] = v; });
    return out;
  },

  apply(data) {                                          // escribe en LocalStorage sin volver a enviar al servidor
    this.KEYS.forEach(k => { if (k in data) localStorage.setItem(Store.prefix + k, JSON.stringify(data[k])); });
  },

  async upload() {
    const data = this.snapshot();
    if (Object.keys(data).length) await this.api('save.php', { data });
  },

  reconcile(server) {
    if (!Object.keys(server).length) { this.upload().catch(() => {}); return; }
    const norm = o => JSON.stringify(this.KEYS.filter(k => k in o).map(k => [k, o[k]]));
    if (norm(this.snapshot()) !== norm(server) && !sessionStorage.getItem('wt-synced')) {
      this.apply(server); sessionStorage.setItem('wt-synced', '1'); location.reload();
    }
  },

  // Agrupa los cambios y los envía 0,8 s después del último (así no se llama al servidor en cada tecla)
  queue(key, value) {
    if (!this.KEYS.includes(key)) return;
    this.pending[key] = value;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 800);
  },

  flush() {
    const data = this.pending; this.pending = {};
    this.api('save.php', { data }).then(r => {
      if (r.status === 401) toast('Tu sesión expiró. Inicia sesión de nuevo.', 'error');
    }).catch(() => {});
  },

  // ---- Barra superior: nombre y botón de salir / entrar ----
  renderChip() {
    const chip = $('#user-chip'), btn = $('#user-btn');
    chip.hidden = false;
    if (this.user) {
      $('#user-name').textContent = '👤 ' + this.user.name;      // textContent: el nombre nunca se interpreta como HTML
      btn.textContent = '⎋'; btn.title = 'Cerrar sesión';
      btn.onclick = () => this.logout();
    } else {
      $('#user-name').textContent = '👤 Invitado';
      btn.textContent = '🔑'; btn.title = 'Iniciar sesión';
      btn.onclick = () => { sessionStorage.removeItem('wt-guest'); this.showForm('Accede para guardar tu progreso en la nube.', '', true); };
    }
  },

  async logout() {
    try { await this.api('logout.php', {}); } catch (e) { /* ya no hay sesión */ }
    this.KEYS.forEach(k => localStorage.removeItem(Store.prefix + k));   // el siguiente usuario no hereda tus datos
    sessionStorage.removeItem('wt-synced'); sessionStorage.removeItem('wt-guest');
    location.reload();
  },

  // ---- Ranking mundial del Desafío ----
  async saveScore(points, correct) {
    if (!this.user) return;
    try { const { json } = await this.api('score.php', { points, correct }); if (json.ok) { this.me = json.me; this.renderRanking(json.top); } } catch (e) { /* sin servidor */ }
  },

  async loadRanking() {
    if (!this.user) { this.renderRanking(null); return; }
    try { const { json } = await this.api('score.php'); if (json.ok) { this.me = json.me; this.renderRanking(json.top); } } catch (e) { /* sin servidor */ }
  },

  renderRanking(top) {
    const box = $('#q-rank');
    box.innerHTML = '';
    if (top === null) { box.innerHTML = '<p class="empty">Inicia sesión para ver el ranking mundial y guardar tus puntajes.</p>'; return; }
    if (!top.length) { box.innerHTML = '<p class="empty">Aún no hay puntajes. ¡Sé el primero!</p>'; return; }
    const ol = document.createElement('ol');
    ol.className = 'rank';
    top.forEach((r, i) => {
      const li = document.createElement('li');
      if (this.user && r.name === this.user.name) li.className = 'me';
      const medal = ['🥇', '🥈', '🥉'][i] || (i + 1) + '.';
      li.textContent = `${medal} ${r.name} — ${r.points} pts (${r.correct}/10)`;      // textContent evita inyectar HTML
      ol.append(li);
    });
    box.append(ol);
  }
};
