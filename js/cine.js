/* cine.js — Hace que las FOTOS se muevan como un video (efecto "Ken Burns" de documental).
   - Si guardas varias fotos de una ciudad (lima.jpg, lima-2.jpg, lima-3.jpg…) se funden una con otra.
   - Cada foto se mueve distinto: se acerca, se aleja o se desliza hacia un lado o hacia arriba.
   - Encima hay luz que barre la imagen, polvo flotando y, si en esa ciudad llueve o nieva (datos reales), lluvia o nieve animada. */
const Cine = {
  exts: ['jpg', 'jpeg', 'png', 'webp'],
  motions: ['mv-in', 'mv-out', 'mv-l', 'mv-r', 'mv-u'],     // cada una es una animación CSS distinta
  paused: false,
  cache: {}, urls: [], idx: 0, layer: 0, timer: null, token: 0, last: '',

  // Elige un movimiento al azar, distinto del anterior
  motion() {
    let m;
    do { m = this.motions[Math.floor(Math.random() * this.motions.length)]; } while (m === this.last);
    this.last = m;
    return m;
  },

  probe(url) {                                               // ¿existe la imagen?
    return new Promise(res => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = url; });
  },

  // Busca las fotos de la ciudad: id.jpg, id-2.jpg, id-3.jpg… (se detiene en la primera que falte)
  async find(city) {
    if (city.photos === false) return [];                    // países sin fotos propias: no se buscan archivos
    if (this.cache[city.id]) return this.cache[city.id];
    const found = [];
    for (let n = 1; n <= 6; n++) {
      const base = n === 1 ? city.id : `${city.id}-${n}`;
      let hit = null;
      for (const e of this.exts) {
        const url = `assets/images/${base}.${e}`;
        if (await this.probe(url)) { hit = url; break; }
      }
      if (!hit) break;
      found.push(hit);
    }
    this.cache[city.id] = found;
    return found;
  },

  async play(city) {
    const mine = ++this.token;
    clearInterval(this.timer);
    const urls = await this.find(city);
    if (mine !== this.token) return;                         // mientras buscaba, el usuario cambió de ciudad
    if (!urls.length) { $$('.cine-l').forEach(l => l.classList.remove('on')); return; }   // sin fotos: se ve el gradiente
    this.urls = urls; this.idx = -1;
    this.next();
    this.timer = setInterval(() => { if (!this.paused) this.next(); }, 8000);   // cambia de foto (o de movimiento) cada 8 s, salvo en pausa
  },

  // Funde la capa actual con la siguiente, que empieza un movimiento nuevo
  next() {
    this.idx = (this.idx + 1) % this.urls.length;
    const layers = $$('.cine-l'), nxt = layers[this.layer ^ 1], prv = layers[this.layer];
    nxt.style.backgroundImage = `url("${this.urls[this.idx]}")`;
    nxt.className = 'cine-l ' + this.motion();               // al cambiar la clase la animación vuelve a empezar
    void nxt.offsetWidth;
    nxt.classList.add('on');
    prv.classList.remove('on');
    this.layer ^= 1;
  },

  // Lluvia, nieve, nubes, tormenta o niebla animadas sobre la foto, según el clima real (Weather.scene). null = cielo despejado.
  weather(sc) {
    const st = $('#stage'), on = (name, v) => st.classList.toggle(name, !!v);
    on('rain', sc && sc.rain); on('snow', sc && sc.snow); on('heavy', sc && (sc.rain >= 3 || sc.snow >= 3));
    on('cloudy', sc && sc.clouds >= 2); on('overcast', sc && sc.clouds >= 3); on('storm', sc && sc.storm); on('fog', sc && sc.fog);
  }
};
