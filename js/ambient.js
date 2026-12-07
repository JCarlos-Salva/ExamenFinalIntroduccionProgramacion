/* ambient.js — Sonido ambiental generado en el navegador con Web Audio (no necesita archivos de audio ni internet).
   Lluvia, olas, ruido marrón y ruido blanco: todos se fabrican a partir de ruido aleatorio con filtros.
   Son aproximaciones sintetizadas, útiles para tapar el ruido de fondo; no son grabaciones reales. */
const Ambient = {
  KINDS: { off: 'Sin sonido', rain: '🌧️ Lluvia suave', waves: '🌊 Olas', brown: '🟤 Ruido marrón', white: '⚪ Ruido blanco' },
  ctx: null, master: null, nodes: [], kind: 'off', vol: 0.4, muted: false, SECONDS: 8,

  // Un trozo de ruido que se repite. Los bordes se desvanecen unos milisegundos para que no se oiga el corte al repetirse.
  makeSamples(kind, rate) {
    const len = Math.floor(rate * this.SECONDS), d = new Float32Array(len), rnd = () => Math.random() * 2 - 1;
    if (kind === 'white') for (let i = 0; i < len; i++) d[i] = rnd() * 0.6;
    else if (kind === 'brown' || kind === 'waves') {                 // ruido marrón: suma del ruido (graves profundos)
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * rnd()) / 1.02; d[i] = last * 3.5; }
    } else {                                                          // ruido rosa (filtro de Paul Kellet): base de la lluvia
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = rnd();
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
    }
    const fade = Math.floor(rate * 0.05);                             // 50 ms
    for (let i = 0; i < fade; i++) { const g = i / fade; d[i] *= g; d[len - 1 - i] *= g; }
    for (let i = 0; i < len; i++) d[i] = Math.max(-1, Math.min(1, d[i]));
    return d;
  },

  supported() { return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext); },

  // El audio solo puede empezar después de un clic del usuario (regla del navegador)
  ensure() {
    if (this.ctx) return true;
    if (!this.supported()) return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    return true;
  },

  level() { return this.muted ? 0 : this.vol; },
  ramp(to, secs = 0.4) {
    if (!this.master) return;
    const g = this.master.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + secs);
  },

  start(kind) {
    if (kind === 'off' || !this.KINDS[kind]) { this.stop(); return; }
    if (!this.ensure()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.kind === kind && this.nodes.length) { this.ramp(this.level()); return; }
    this.disconnect();
    const ctx = this.ctx, buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * this.SECONDS), ctx.sampleRate);
    buf.copyToChannel ? buf.copyToChannel(this.makeSamples(kind, ctx.sampleRate), 0) : buf.getChannelData(0).set(this.makeSamples(kind, ctx.sampleRate));
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const chain = [src];
    if (kind === 'rain') {                                            // lluvia: ruido rosa sin graves, con un poco de brillo
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350; chain.push(hp);
    } else if (kind === 'waves') {                                    // olas: ruido marrón cuyo volumen sube y baja despacio
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; chain.push(lp);
      const swell = ctx.createGain(); swell.gain.value = 0.6; chain.push(swell);
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 0.11; depth.gain.value = 0.4; lfo.connect(depth); depth.connect(swell.gain); lfo.start();
      this.nodes.push(lfo, depth);
    }
    chain.forEach((n, i) => { if (i) chain[i - 1].connect(n); });
    chain[chain.length - 1].connect(this.master);
    src.start();
    this.nodes.push(...chain);
    this.kind = kind;
    this.ramp(this.level());
  },

  disconnect() {
    this.nodes.forEach(n => { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { /* ya estaba detenido */ } });
    this.nodes = []; this.kind = 'off';
  },

  // Baja el volumen suavemente y luego libera los nodos
  stop() {
    if (!this.master || !this.nodes.length) { this.kind = 'off'; return; }
    this.ramp(0, 0.5);
    const old = this.nodes; this.nodes = []; this.kind = 'off';
    setTimeout(() => old.forEach(n => { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { /* ya estaba detenido */ } }), 600);
  },

  playing() { return this.kind !== 'off'; },
  setVolume(v) { this.vol = Math.min(1, Math.max(0, Number(v) || 0)); if (this.playing()) this.ramp(this.level(), 0.15); },
  setMuted(m) { this.muted = !!m; if (this.playing()) this.ramp(this.level(), 0.2); }       // lo usa el botón 🔊/🔇 de la barra
};
