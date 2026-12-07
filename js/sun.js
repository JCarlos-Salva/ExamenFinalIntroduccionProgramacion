/* sun.js — Posición real del Sol y línea que separa el día de la noche (terminador).
   Fórmulas astronómicas simplificadas (precisión de ~1°, de sobra para un mapa). */
const Sun = {
  rad: Math.PI / 180,

  // Devuelve la latitud (declinación) y la longitud donde el Sol está justo sobre la cabeza.
  position(date = new Date()) {
    const d = date.getTime() / 86400000 + 2440587.5 - 2451545.0;            // días desde el año 2000
    const L = (280.460 + 0.9856474 * d) % 360;                              // longitud media del Sol
    const g = ((357.528 + 0.9856003 * d) % 360) * this.rad;                 // anomalía media
    const lambda = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * this.rad;
    const eps = (23.439 - 0.0000004 * d) * this.rad;                        // inclinación de la Tierra
    const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / this.rad;
    const gmst = (280.46061837 + 360.98564736629 * d) % 360;                // giro de la Tierra
    const lon = (((ra - gmst) + 540) % 360) - 180;
    return { lat: dec / this.rad, lon };
  },

  // Altura del Sol sobre el horizonte (en grados) para un lugar y un instante. Negativa = el Sol está bajo el horizonte.
  elevation(lat, lon, date = new Date()) {
    const s = this.position(date), r = this.rad;
    const sinE = Math.sin(lat * r) * Math.sin(s.lat * r) + Math.cos(lat * r) * Math.cos(s.lat * r) * Math.cos((lon - s.lon) * r);
    return Math.asin(Math.max(-1, Math.min(1, sinE))) / r;
  },

  // ¿El Sol está subiendo? Si el lugar está al oeste del punto que tiene el Sol encima, aún no llega el mediodía solar.
  rising(lon, date = new Date()) {
    const s = this.position(date);
    return (((lon - s.lon) + 540) % 360) - 180 < 0;
  },

  // Mediodía solar, amanecer y atardecer del día que contiene a `seed` (un instante cercano al mediodía local).
  // Amanece/atardece cuando el centro del Sol está a 0,833° bajo el horizonte (cuenta la refracción de la atmósfera).
  // Precisión: unos 2–4 minutos. En regiones polares puede no haber amanecer o atardecer (polar = 'day' o 'night').
  events(lat, lon, seed) {
    const r = this.rad;
    let t = seed.getTime();
    for (let i = 0; i < 4; i++) {                       // el mediodía solar es cuando el Sol pasa por la longitud del lugar
      const s = this.position(new Date(t));
      t += ((((s.lon - lon) + 540) % 360) - 180) / 15 * 3600000;   // el Sol se mueve 15° por hora hacia el oeste
    }
    const noon = new Date(t), dec = this.position(noon).lat * r;
    const cosH = (Math.sin(-0.833 * r) - Math.sin(lat * r) * Math.sin(dec)) / (Math.cos(lat * r) * Math.cos(dec));
    if (cosH > 1) return { noon, sunrise: null, sunset: null, polar: 'night' };
    if (cosH < -1) return { noon, sunrise: null, sunset: null, polar: 'day' };
    const half = Math.acos(cosH) / r / 15 * 3600000;    // medio día solar en milisegundos
    return { noon, sunrise: new Date(t - half), sunset: new Date(t + half), polar: null };
  },

  // Polígono [lat, lon] de la zona que está de noche ahora mismo.
  terminator(date = new Date()) {
    const s = this.position(date);
    const dec = s.lat * this.rad, safe = Math.abs(dec) < 1e-4 ? 1e-4 : dec;
    const points = [];
    for (let lon = -180; lon <= 180; lon += 2) {
      points.push([Math.atan(-Math.cos((lon - s.lon) * this.rad) / Math.tan(safe)) / this.rad, lon]);
    }
    const pole = s.lat >= 0 ? -90 : 90;        // la noche queda hacia el polo opuesto al Sol
    return [...points, [pole, 180], [pole, -180]];
  }
};
