/* Féodalis — les alertes au bord de l'écran : qui vous attaque hors de la vue, de quel côté, avec combien d'hommes.
   menaces() lit la partie, bord() trouve la place d'une pastille ; l'affichage est dans ui.js. */
(function (root) {
'use strict';
const { tr } = root.FeodalisLangue;

/* Ce qui menace un royaume, une ligne par assaillant (et une par flotte en route), le plus gros d'abord :
   { cle, de: l'assaillant, quoi: 'attaque' | 'siege' | 'flotte', x, y: où regarder, n: ses hommes, k, nom: la ville assiégée, t0 }. Les coups de main de moins de min hommes ne valent pas une alerte. */
function menaces(g, id, min = 30) {
  const M = new Map(), out = [];
  for (const a of g.attacks) if (a.to === id && a.troops >= 1 && (a.cx || a.cy)) { const m = M.get(a.from); if (!m) M.set(a.from, { cle: 'a' + a.from, de: a.from, quoi: 'attaque', x: a.cx, y: a.cy, n: a.troops, top: a.troops, t0: a.t0 || 0 }); else { m.n += a.troops; m.t0 = Math.max(m.t0, a.t0 || 0); if (a.troops > m.top) { m.top = a.troops; m.x = a.cx; m.y = a.cy; } } }
  // une ville assiégée compte plus que le reste du front : c'est elle qu'on montre, la plus près de céder d'abord
  g.blds.forEach((b, k) => { const m = b && b.sg && b.owner === id && M.get(b.sg.by); if (m && (m.k == null || b.sg.p > m.p)) Object.assign(m, { quoi: 'siege', k, p: b.sg.p, nom: b.name, x: b.x, y: b.y }); });
  for (const m of M.values()) if (m.n >= min || m.quoi === 'siege') out.push(m);
  for (const s of g.ships) if (s.from !== id && g.owner[s.land] === id && !g.allied(s.from, id)) { const i = s.path[Math.min(s.path.length - 1, s.p | 0)]; out.push({ cle: 'f' + s.id, de: s.from, quoi: 'flotte', x: i % g.w, y: (i / g.w) | 0, n: s.troops, t0: 0 }); }
  return out.sort((a, b) => (b.quoi === 'siege') - (a.quoi === 'siege') || b.n - a.n);
}

/* La place d'une pastille large de 2·rx et haute de 2·ry : sur le trait qui va du milieu (cx, cy) vers le point (x, y), le plus près possible du bord de l'écran W × H,
   sans toucher les rectangles pris [gauche, haut, droite, bas]. Si un panneau tient tout ce côté, on s'écarte du trait peu à peu, jusqu'à 60°. Rend [x, y, angle vers le point], ou null s'il n'y a pas de place. */
const ECART = [0, 0.18, -0.18, 0.36, -0.36, 0.54, -0.54, 0.72, -0.72, 0.9, -0.9, 1.05, -1.05];
function bord(x, y, cx, cy, W, H, rx, ry, pris, marge = 14) {
  if (Math.hypot(x - cx, y - cy) < 1) return null; const X = rx + marge, Y = ry + marge, vrai = Math.atan2(y - cy, x - cx);
  for (const e of ECART) {
    const u = Math.cos(vrai + e), v = Math.sin(vrai + e); let t = Math.min(Math.abs(u) < 1e-6 ? 1e9 : u > 0 ? (W - X - cx) / u : (X - cx) / u, Math.abs(v) < 1e-6 ? 1e9 : v > 0 ? (H - Y - cy) / v : (Y - cy) / v);
    for (; t > 90; t -= 2) { const a = cx + u * t, b = cy + v * t; if (!pris.some(r => a + rx + 11 > r[0] && a - rx - 11 < r[2] && b + ry + 6 > r[1] && b - ry - 11 < r[3])) return [a, b, vrai]; }
  }
  return null;
}
const COTES = [tr('à l’est'), tr('au sud-est'), tr('au sud'), tr('au sud-ouest'), tr('à l’ouest'), tr('au nord-ouest'), tr('au nord'), tr('au nord-est')], cote = a => COTES[(Math.round(a / Math.PI * 4) + 8) % 8];

root.FeodalisAlertes = { menaces, bord, cote };
})(typeof self !== 'undefined' ? self : globalThis);
