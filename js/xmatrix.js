/* xmatrix.js — Dibuja las horas como matrices 5x5 hechas con la letra X (estilo "Reloj Mundial 5x5").
   Cada símbolo es un arreglo de 5 filas; se juntan fila por fila con un espacio entre símbolos. */
const XM = {
  glyphs: {
    '0': ['XXXXX', 'X   X', 'X   X', 'X   X', 'XXXXX'],
    '1': [' XX  ', '  X  ', '  X  ', '  X  ', 'XXXXX'],
    '2': ['XXXXX', '    X', 'XXXXX', 'X    ', 'XXXXX'],
    '3': ['XXXXX', '    X', 'XXXXX', '    X', 'XXXXX'],
    '4': ['X   X', 'X   X', 'XXXXX', '    X', '    X'],
    '5': ['XXXXX', 'X    ', 'XXXXX', '    X', 'XXXXX'],
    '6': ['XXXXX', 'X    ', 'XXXXX', 'X   X', 'XXXXX'],
    '7': ['XXXXX', '    X', '    X', '    X', '    X'],
    '8': ['XXXXX', 'X   X', 'XXXXX', 'X   X', 'XXXXX'],
    '9': ['XXXXX', 'X   X', 'XXXXX', '    X', 'XXXXX'],
    ':': [' ', 'X', ' ', 'X', ' '],
    '.': [' ', ' ', ' ', ' ', 'X'],
    ' ': ['  ', '  ', '  ', '  ', '  '],
    'A': ['XXXXX', 'X   X', 'XXXXX', 'X   X', 'X   X'],
    'P': ['XXXXX', 'X   X', 'XXXXX', 'X    ', 'X    '],
    'M': ['X   X', 'XX XX', 'X X X', 'X   X', 'X   X']
  },

  // Convierte "09:13:26" (+ AM/PM) en 5 filas. Cada casilla es un <b> de ancho fijo:
  // así las columnas quedan alineadas aunque la fuente no sea monoespaciada.
  draw(text, suffix = '') {
    const full = suffix ? text + ' ' + suffix : text;
    const rows = ['', '', '', '', ''];
    [...full].forEach((ch, i) => {
      const g = this.glyphs[ch] || this.glyphs['0'];
      for (let r = 0; r < 5; r++) rows[r] += (i ? ' ' : '') + g[r];
    });
    const html = rows.map(r => '<div class="xr">' + [...r].map(c => c === 'X' ? '<b>X</b>' : '<b></b>').join('') + '</div>').join('');
    return { text: rows.join('\n'), html, width: rows[0].length };
  },

  // Escribe la matriz dentro de un <pre> y ajusta su tamaño de letra según el ancho (variable --n).
  set(el, text, suffix = '') {
    const d = this.draw(text, suffix);
    if (el._k !== d.text) { el.innerHTML = d.html; el._k = d.text; }   // solo redibuja si cambió
    el.style.setProperty('--n', d.width);
  }
};
