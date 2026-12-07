/* storage.js — Guardar y leer datos en LocalStorage (se conservan al cerrar el navegador). */
const Store = {
  prefix: 'worldtime:',
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(this.prefix + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }   // si el JSON está dañado, usamos el valor por defecto
  },
  set(key, value) {
    try { localStorage.setItem(this.prefix + key, JSON.stringify(value)); } catch (e) { /* almacenamiento lleno o bloqueado */ }
    if (typeof this.onSet === 'function') this.onSet(key, value);   // con sesión iniciada, también se guarda en MySQL (auth.js)
  }
};
