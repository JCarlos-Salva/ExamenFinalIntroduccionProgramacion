/* game.js — "Desafío horario": 10 preguntas sobre husos horarios con puntos, racha y récord (LocalStorage).
   Las respuestas correctas se calculan con las mismas funciones del reloj (Clock), no están escritas a mano. */
const Quiz = {
  total: 10, round: 0, score: 0, streak: 0, correct: 0, done: false, locked: false, t0: 0, q: null,
  best: Store.get('quiz-best', 0),

  init() {
    $('#q-next').onclick = () => (this.done ? this.start() : this.next());
    this.start();
  },

  start() {
    this.round = 0; this.score = 0; this.streak = 0; this.correct = 0; this.done = false;
    this.next();
  },

  pick(list) { return list[Math.floor(Math.random() * list.length)]; },

  shuffle(list) {                                   // mezcla de Fisher-Yates
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  fmt(tz, date) {
    const t = Clock.hms(tz, state.h12, false, date);
    return t.text + (t.suffix ? ' ' + t.suffix : '');
  },

  signed(v) { return v === 0 ? '0 h' : `${v > 0 ? '+' : '−'}${Math.abs(v)} h`; },

  // Crea una pregunta: dos tipos (convertir una hora, o decir la diferencia en horas).
  makeQuestion() {
    const a = this.pick(CITIES);
    let b;
    do { b = this.pick(CITIES); } while (b.id === a.id);
    const now = new Date();
    const dh = (Clock.offsetMin(b.tz, now) - Clock.offsetMin(a.tz, now)) / 60;
    const note = dh === 0 ? `${b.name} y ${a.name} tienen la misma hora.` : `${b.name} está ${this.signed(dh)} respecto a ${a.name}.`;
    let text, right;
    const wrong = [];

    if (Math.random() < 0.65) {
      const hhmm = pad(Math.floor(Math.random() * 24)) + ':' + this.pick(['00', '15', '30', '45']);
      const inst = Clock.instant(a.tz, hhmm);
      text = `Si en ${a.flag} ${a.name} son las ${this.fmt(a.tz, inst)}, ¿qué hora es en ${b.flag} ${b.name}?`;
      right = this.fmt(b.tz, inst);
      for (const o of this.shuffle([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])) {
        const t = this.fmt(b.tz, new Date(inst.getTime() + o * 3600000));
        if (t !== right && !wrong.includes(t)) wrong.push(t);
        if (wrong.length === 3) break;
      }
    } else {
      text = `¿Cuántas horas de diferencia hay en ${b.flag} ${b.name} respecto a ${a.flag} ${a.name}?`;
      right = this.signed(dh);
      for (const o of this.shuffle([-4, -3, -2, -1, 1, 2, 3, 4])) {
        const t = this.signed(dh + o);
        if (t !== right && !wrong.includes(t)) wrong.push(t);
        if (wrong.length === 3) break;
      }
    }
    const options = this.shuffle([right, ...wrong]).map(t => ({ text: t, ok: t === right }));
    return { text, options, note };
  },

  next() {
    if (this.round >= this.total) return this.finish();
    this.round++; this.locked = false; this.t0 = Date.now();
    this.q = this.makeQuestion();
    $('#q-text').textContent = this.q.text;
    const box = $('#q-options');
    box.innerHTML = '';
    this.q.options.forEach(o => {
      const b = document.createElement('button');
      b.className = 'btn qopt'; b.textContent = o.text;
      b.onclick = () => this.answer(b, o);
      box.append(b);
    });
    $('#q-feedback').textContent = '';
    $('#q-next').hidden = true;
    this.stats();
  },

  answer(btn, opt) {
    if (this.locked) return;
    this.locked = true;
    Stats.answer(opt.ok);
    const secs = (Date.now() - this.t0) / 1000, buttons = $$('#q-options .qopt');
    let msg;
    if (opt.ok) {
      this.correct++; this.streak++;
      const fast = secs < 5, pts = 100 + (fast ? 50 : 0) + (this.streak - 1) * 10;   // base + rapidez + racha
      this.score += pts;
      msg = `¡Correcto! +${pts} puntos${fast ? ' ⚡' : ''}. ${this.q.note}`;
      btn.classList.add('good');
    } else {
      this.streak = 0;
      msg = `Casi. ${this.q.note}`;
      btn.classList.add('bad');
      buttons.forEach(b => { if (this.q.options.find(o => o.text === b.textContent).ok) b.classList.add('good'); });
    }
    buttons.forEach(b => { b.disabled = true; });
    $('#q-feedback').textContent = msg;
    $('#q-next').textContent = this.round >= this.total ? 'Ver resultado' : 'Siguiente';
    $('#q-next').hidden = false;
    this.stats();
  },

  finish() {
    this.done = true;
    const record = this.score > this.best;
    if (record) { this.best = this.score; Store.set('quiz-best', this.best); }
    const rank = this.correct >= 9 ? '🏆 Experto en husos horarios' : this.correct >= 6 ? '🌍 Viajero del mundo' : '🐣 Aprendiz de la hora';
    $('#q-text').textContent = rank;
    $('#q-options').innerHTML = '';
    $('#q-feedback').textContent = `${this.correct} de ${this.total} aciertos · ${this.score} puntos${record ? ' · ¡Nuevo récord! 🎉' : ''}`;
    $('#q-next').textContent = 'Jugar otra vez';
    $('#q-next').hidden = false;
    this.stats();
    Auth.saveScore(this.score, this.correct);
    Progress.event('quiz', { points: this.score, correct: this.correct, why: `Desafío horario: ${this.score} puntos` });
    Stats.game(this.score);
    if (this.correct >= 8) { Confetti.burst(); Achievements.unlock('quiz'); }
    if (this.correct === this.total) Achievements.unlock('perfect');
  },

  stats() {
    $('#q-round').textContent = Math.min(this.round, this.total);
    $('#q-score').textContent = this.score;
    $('#q-streak').textContent = this.streak;
    $('#q-best').textContent = this.best;
    const doneRounds = this.done ? this.total : this.round - 1 + (this.locked ? 1 : 0);
    $('#q-bar').style.width = (doneRounds / this.total * 100) + '%';
  }
};
