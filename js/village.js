/* Féodalis — les villes, en pixel art.
   Le plan de chaque ville naît de sa graine et de son terrain, une fois pour toutes ; ce qu'on en voit dépend de ses habitants et de ses bâtiments.
   Les rues ne doivent rien aux routes : ce sont les routes qui les rejoignent (voir join).
   Une ville est peinte en une tuile de pixels à l'échelle du terrain, que la carte absorbe avec sa lumière, sa neige et sa brume. */
(function (root) {
'use strict';
const { R } = root.Feodalis, X = root.FeodalisPixel, { TX, Pix, ramp, tone, mix, rng, hash, SNOW, WOOD, STYLE, SIZE, BUILD } = X;
const K = 1.35, U = K * TX;                       // une unité de plan : K cases, soit U pixels
const rgb = c => `rgb(${c.map(v => Math.max(0, Math.min(255, v)) | 0).join(',')})`;

/* ---------- L'eau, au pixel près ----------
   La côte et les rives sont tracées par la carte elle-même (render.js, FS), d'un trait qui tremble un peu. On refait ici son calcul,
   dans la même précision, pour que rues, maisons, ponts et quais s'arrêtent juste au bord.
   Un pixel de terrain vaut 0 : terre ; 1 : le trait sombre de la rive ; 2 : rivière ; 3 : mer ou lac. */
const f32 = Math.fround, H1 = f32(0.1031), H2 = f32(33.33), CH = 8 * TX, shores = new WeakMap();
const h1 = (x, y) => { let a = f32(x * H1), b = f32(y * H1); a = f32(a - Math.floor(a)); b = f32(b - Math.floor(b)); const d = f32(f32(f32(a * f32(b + H2)) + f32(b * f32(a + H2))) + f32(a * f32(a + H2))); a = f32(a + d); b = f32(b + d); const v = f32(f32(a + b) * a); return v - Math.floor(v); };
class Shore {
  constructor(g) { this.g = g; this.C = new Map(); this.n = 0; const m = g.map, I = m.imgs && m.imgs[2]; if (I && !m._riv) { // la planche des rivières, lue par bandes
      const w = I.naturalWidth, h = I.naturalHeight, d = m._riv = new Uint8Array(w * h), cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); cv.width = w; cv.height = 256; for (let y = 0; y < h; y += 256) { const k = Math.min(256, h - y); c.drawImage(I, 0, -y); const q = c.getImageData(0, 0, w, k).data; for (let i = 0; i < w * k; i++) d[y * w + i] = q[i * 4]; } m._rw = w; m._rh = h; }
    this.r = m._riv || Uint8Array.from(g.riv, v => v * 255); this.rw = m._riv ? m._rw : g.w; this.rh = m._riv ? m._rh : g.h; }
  /* x, y : pixels de terrain, depuis le coin de la carte */
  at(x, y) { const g = this.g; if (x < 0 || y < 0 || x >= g.w * TX || y >= g.h * TX) return 3; const u = x / CH | 0, v = y / CH | 0, k = v * 4096 + u; let q = this.C.get(k); if (q === undefined) q = this.chunk(u, v, k); return q ? q[(y - v * CH) * CH + x - u * CH] : 0; }
  chunk(u, v, k) {
    const { g, r, rw, rh } = this, { w, h, look } = g, sx = rw / w, sy = rh / h, X = (a, b) => look[Math.max(0, Math.min(h - 1, b)) * w + Math.max(0, Math.min(w - 1, a))], tex = (a, b) => r[Math.max(0, Math.min(rh - 1, b)) * rw + Math.max(0, Math.min(rw - 1, a))]; let Q = null;
    const net = (o) => { const x0 = Math.floor(u * 8 * 0.9 + o) - 1, y0 = Math.floor(v * 8 * 0.9 + o) - 1, L = new Float32Array(144); for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) L[j * 12 + i] = h1(x0 + i, y0 + j); return (x, y) => { x = x * 0.9 + o; y = y * 0.9 + o; const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, c = a * a * (3 - 2 * a), d = b * b * (3 - 2 * b), n = (j - y0) * 12 + i - x0; return (L[n] * (1 - c) + L[n + 1] * c) * (1 - d) + (L[n + 12] * (1 - c) + L[n + 13] * c) * d; }; }; let nx, ny;
    for (let cy = v * 8; cy < v * 8 + 8 && cy < h; cy++) for (let cx = u * 8; cx < u * 8 + 8 && cx < w; cx++) {
      let sea = 0, riv = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (X(cx + a, cy + b) < 2) sea++; for (let b = Math.floor(cy * sy) - 1; b <= (cy + 1) * sy; b++) for (let a = Math.floor(cx * sx) - 1; a <= (cx + 1) * sx; a++) if (tex(a, b) > 30) riv = 1; if (!sea && !riv) continue;
      if (!Q) { Q = new Uint8Array(CH * CH); nx = net(0); ny = net(17.3); }
      for (let j = 0; j < TX; j++) for (let i = 0; i < TX; i++) {
        const px = cx + (i + 0.5) / TX, py = cy + (j + 0.5) / TX; let z = sea === 25 ? 3 : 0;
        if (sea && !z) { const qx = px + (nx(px, py) - 0.5) * 0.7, qy = py + (ny(px, py) - 0.5) * 0.7, a = Math.floor(qx), b = Math.floor(qy), f = qx - a, e = qy - b, wx = [0.5 * (1 - f) * (1 - f), 0.75 - (f - 0.5) * (f - 0.5), 0.5 * f * f], wy = [0.5 * (1 - e) * (1 - e), 0.75 - (e - 0.5) * (e - 0.5), 0.5 * e * e]; let l = 0; for (let t = 0; t < 9; t++) if (X(a + t % 3 - 1, b + (t / 3 | 0) - 1) >= 2) l += wx[t % 3] * wy[t / 3 | 0]; z = l < 0.5 ? 3 : l < 0.6 ? 1 : 0; }
        if (riv && z < 3) { const a = px * sx - 0.5, b = py * sy - 0.5, c = Math.floor(a), d = Math.floor(b), f = a - c, e = b - d, t = ((tex(c, d) * (1 - f) + tex(c + 1, d) * f) * (1 - e) + (tex(c, d + 1) * (1 - f) + tex(c + 1, d + 1) * f) * e) / 255; if (t > 0.3) z = 2; else if (t > 0.15) z = 1; }
        if (z) Q[((cy & 7) * TX + j) * CH + (cx & 7) * TX + i] = z;
      }
    }
    if (Q && ++this.n > 900) { this.C.clear(); this.n = 1; } this.C.set(k, Q); return Q;
  }
}
const shore = g => { let s = shores.get(g); if (!s) shores.set(g, s = new Shore(g)); return s; };

/* ---------- Plan d'une ville ---------- */
const WALL = [0, 2.35, 2.7, 4.25], plans = new WeakMap();
/* Combien de maisons pour tant d'habitants */
const housesFor = pop => Math.min(118, Math.round(0.27 * Math.pow(pop, 0.625)));
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/* Les habitants qu'on montre : ils suivent la croissance, mais il faut en perdre un sur neuf pour que des maisons disparaissent. Sans cela, une ville qui oscille autour d'un seuil clignoterait. */
/* Une ville prise garde ses maisons brûlées sous les yeux ; celles que personne ne rebâtit s'effacent peu à peu pendant la rénovation */
const vue = b => { const t = b.pop * 1.12; if (!b.ruin) return b.vp = Math.max(b.pop, Math.min(b.vp || 0, t)); if (b.ruin < 3 || !b._vr) return b._vr = b.vp = Math.max(b.pop, b.vp || 0); return b.vp = Math.max(b.pop, Math.min(b._vr, t + (b._vr - t) * (1 - (b._ch || 0)))); };
/* Deux listes fixes : p.near, les maisons du bourg, et p.far, celles de l'autre rive, qui attendent le pont puis viennent peu à peu (b.faub).
   shown met en tête de p.houses celles qu'on montre, les plus cossues d'abord, et rend leur nombre ; la suite sert de jardins. */
const AUTRE = [[0, 0], [16, 0.3], [36, 0.42], [60, 0.52]];
function shown(b, p) {
  const H = housesFor(vue(b)), l = p.pont && b.bld.pont || 0, n1 = Math.min(H, p.near.length), [top, part] = AUTRE[l], n2 = l ? Math.round((b.faub || 0) * Math.min(p.far.length, top, part * H + H - n1)) : 0, k = l ? n1 * 1000 + n2 : -1 - n1;
  if (p.vu !== k) { p.vu = k; p.n1 = n1; p.n2 = n2; p.open = l > 0; if (!l) { p.houses = p.near; p.up = Math.round(curve(RICH, n1)); } else {
    const A = p.near, F = p.far, u1 = Math.round(curve(RICH, n1)), u2 = Math.round(curve(RICH, n2) * 0.8), L = p.houses = A.slice(0, u1).concat(F.slice(0, u2), A.slice(u1, n1), F.slice(u2, n2)); p.up = u1 + u2; for (let i = n1, j = n2; i < A.length || j < F.length;) { if (i < A.length) L.push(A[i++]); if (i < A.length) L.push(A[i++]); if (j < F.length) L.push(F[j++]); } } }
  return n1 + n2;
}
/* Maisons cossues parmi n : la part monte avec la ville, sans à-coup */
const RICH = [[0, 0], [8, 0], [16, 1], [31, 9], [55, 31], [85, 68], [118, 110]], curve = (T, v) => { let i = 1; while (i < T.length - 1 && v > T[i][0]) i++; const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * Math.max(0, Math.min(1, (v - a) / (c - a))); };
const BANK = R.bank, bed = (g, x, y) => g.bed(x, y);
/* Quatre ou cinq rues bien réparties, tournées vers la terre ferme. La rue du pont tient la première place, celle du quai la dernière. */
function streets(r, quay, pont, sea, wet) {
  const n = 4 + (r() * 2 | 0), a0 = quay ? quay.a : r() * 6.28, ax = [quay, pont].filter(Boolean).map(q => q.a), k0 = ax.length, gap = a => Math.min(9, ...ax.map(z => turn(z, a)));
  // jusqu'où va une rue avant la mer ou la rivière ; la frôler ne compte pas. Une seule passe l'eau : celle du pont.
  const reach = a => { const c = Math.cos(a), z = Math.sin(a); let t = 0.5, on = 0; for (; t < 7; t += 0.1) { if (sea(c * t, z * t)) break; if (wet(c * t, z * t, 0)) { on += 0.1; if (on > 0.35) return t - on; } else on = 0; } return t; };
  for (let i = k0; i < n; i++) { const a = a0 + i * 6.283 / n + (r() - 0.5) * 0.36; let best = null, bs = 2.4; for (let k = -6; k <= 6; k++) { const z = a + k * 0.09, s = reach(z) - Math.abs(k) * 0.14; if (s > bs && gap(z) > 0.8) { bs = s; best = z; } } if (best != null) ax.push(best); }
  // sur une côte ou dans un méandre, on comble les plus grands vides
  while (ax.length < 5) { let best = null, bs = 0; for (let k = 0; k < 48; k++) { const z = a0 + k * 0.1309, q = gap(z), f = reach(z), s = Math.min(5, f) * 0.4 + Math.min(1.6, q); if (f > (pont ? 1.5 : 2) && q > (ax.length < 4 ? 0.8 : 1.15) && s > bs) { bs = s; best = z; } } if (best == null) break; ax.push(best); }
  if (!ax.length) ax.push(a0); if (quay) ax.push(ax.shift()); return ax;
}
/* Les grands bâtiments : chacun a sa place d'usage, et n'en prend une autre que si la rivière, la mer ou une rue y passe. Rend les places, et les parcelles à laisser libres. */
function lots(ax, land, wet) {
  const at = { marche: [0, 0.3] }, res = [[-0.95, 0.95, -0.35, 1.05]], way = []; for (const a of ax) for (let r = 0.5; r < 2.4; r += 0.1) way.push([Math.cos(a) * r, Math.sin(a) * r]);
  for (const [k, x0, y0, w, h, e] of [['eglise', -0.08, -0.92, 1.07, 1.13, 0.12], ['donjon', -1.52, 0.5, 0.56, 1.05, 0.1], ['guilde', 1.42, 0.42, 0.5, 0.87, 0.08], ['forge', 1.2, 1.55, 0.63, 0.6, 0.15]]) {
    const cost = (x, y, max) => { let c = Math.hypot(x - x0, y - y0) * 0.35; if (c >= max) return c; for (const u of [-0.8, 0, 0.8]) for (const v of [0, -0.4]) if (!land(x + u * w, y + v) || wet(x + u * w, y + v, 0.02)) c += 1.5; for (const [u, v] of way) if (Math.abs(u - x) < w - 0.05 && v - y > -0.45 && v - y < 0.12) c += 0.2; return c; };
    let best = [x0, y0], bs = cost(x0, y0, 9); if (bs > 0.3) for (let y = -1.5; y < 1.8; y += 0.15) for (let x = -1.95; x < 2; x += 0.15) { // rien de haut devant la place
      if (Math.hypot(Math.abs(x) + w * 0.6, y) > 2.25 || (k === 'eglise' ? y > -0.5 : y > 0 && Math.abs(x) - w < 0.5) || res.some(q => x + w > q[0] && x - w < q[1] && y + e > q[2] && y - h < q[3])) continue; const c = cost(x, y, bs); if (c < bs - 0.01) { bs = c; best = [x, y]; } }
    at[k] = best; res.push([best[0] - w, best[0] + w, best[1] - h, best[1] + e]);
  }
  return [at, res];
}
/* ---------- Les deux rives ----------
   À qui est chaque coin de terre : 1, le bourg ; 2, l'autre rive, où l'on ne va que par le pont ; 3, plus loin encore, jamais bâti. Mailles de 3 pixels.
   On compte les pas à pied sec, depuis la place d'un côté, depuis le bout du pont de l'autre. */
function rives(eau, pont, river) {
  const h = 54, w = h * 2 + 1, B = new Int8Array(w * w), at = (x, y) => (Math.max(0, Math.min(w - 1, Math.round(y / 3) + h))) * w + Math.max(0, Math.min(w - 1, Math.round(x / 3) + h)); for (let i = 0; i < w * w; i++) if (eau((i % w - h) * 3, ((i / w | 0) - h) * 3) > 1) B[i] = -1;
  const walk = (x, y) => { const D = new Int16Array(w * w).fill(32000), Q = []; let s = at(x, y); if (B[s] < 0) { let bd = 1e9; for (let i = 0; i < w * w; i++) if (!B[i]) { const d = (i % w - s % w) ** 2 + ((i / w | 0) - (s / w | 0)) ** 2; if (d < bd) { bd = d; s = i; } } } D[s] = 0; Q[0] = [s]; for (let c = 0; c < Q.length; c++) for (const i of Q[c] || []) { if (D[i] !== c) continue; const X = i % w, Y = i / w | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = X + u, b = Y + v, j = i + v * w + u, k = c + (u && v ? 7 : 5); if (!u && !v || a < 0 || b < 0 || a >= w || b >= w || B[j] < 0 || D[j] <= k || u && v && (B[i + u] < 0 || B[i + v * w] < 0)) continue; D[j] = k; (Q[k] || (Q[k] = [])).push(j); } } return D; };
  const D1 = walk(0, 0), q = pont ? [Math.cos(pont.a) * (pont.e + 0.4) * U, Math.sin(pont.a) * (pont.e + 0.4) * U] : null, D2 = q && walk(...q), far = (D, i, x, y) => D[i] < Math.hypot(i % w - h - x / 3, (i / w | 0) - h - y / 3) * 8.5 + 70;
  for (let i = 0; i < w * w; i++) if (!B[i]) B[i] = D1[i] < 32000 && (!river || far(D1, i, 0, 0)) && !(D2 && D2[i] < D1[i]) ? 1 : D2 && D2[i] < D1[i] && far(D2, i, ...q) ? 2 : 3;
  // le bord de l'eau tombe parfois à cheval sur une maille : elle prend le numéro de sa voisine
  for (let t = 0; t < 2; t++) { const C = B.slice(); for (let i = w + 1; i < w * w - w - 1; i++) if (B[i] < 0) for (const d of [1, -1, w, -w]) if (B[i + d] > 0) { C[i] = B[i + d]; break; } B.set(C); } return (x, y) => B[at(x, y)];
}
/* Le passage, au pixel : autour de la direction que donne le moteur, là où l'eau est la plus étroite. r, e : début et fin de l'eau, en unités de plan. */
function gue(g, b, eau) {
  const z = b.rive !== 0 && g.passage(b); if (!z) return null; let best = null, bc = 1e9;
  for (let k = -10; k <= 10; k++) { const a = z.a + k * 0.04, c = Math.cos(a) * U, s = Math.sin(a) * U; let r = 0.15, e; while (r < 4.4 && !eau(c * r, s * r)) r += 0.05; e = r; while (e < r + 3.2 && eau(c * e, s * e) % 3) e += 0.05; if (r >= 4.4 || eau(c * e, s * e)) continue; let dry = 0; while (dry < 3 && [-3, 0, 3].every(j => eau(c * (e + dry) - Math.sin(a) * j, s * (e + dry) + Math.cos(a) * j) < 2 || dry < 0.3)) dry += 0.1; if (dry < 1.2) continue; const q = e - r + Math.abs(k) * 0.03 + r * 0.1 + (3 - dry) * 0.35; if (q < bc) { bc = q; best = { a, r, e }; } }
  return best || { a: z.a, r: z.r / K, e: z.e / K };
}
/* L'autre rive : la rue du pont s'y prolonge, une rue suit la berge, une autre file vers les champs. Rend les rues, les champs, puis les maisons, des plus proches du pont aux plus lointaines. */
function autre(b, p, land, wet, side, used, near) {
  const { a, r: r0, e } = p.pont, r = rng(b.seed + 77), c = Math.cos(a), s = Math.sin(a), O = p.tete = [c * (e + 0.85), s * (e + 0.85)], q0 = e + (s > 0.6 ? 1.25 : 0.62), T = p.porte = [c * q0, s * q0], /* la porte du pont, assez loin pour ne pas le cacher */ ok = (x, y) => side(x * U, y * U) === 2 && land(x, y) && !wet(x, y, 0.12) && Math.hypot(x, y) < 8.3, sec = (x, y) => side(x * U, y * U) === 2 && land(x, y) && Math.hypot(x, y) < 8.3 && [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].every(([u, v]) => p.eau(x * U + u, y * U + v) < 2), run = (x, y, z, max) => { let t = 0.2; while (t < max && sec(x + Math.cos(z) * (t + 0.15), y + Math.sin(z) * (t + 0.15))) t += 0.1; return t; };
  const R = p.rues = [[c * e, s * e, a, 0.35 + run(c * (e + 0.35), s * (e + 0.35), a, 3.9)]]; for (const f of [1, -1]) { let best = 0, bs = 1.1; for (let k = -6; k <= 9; k++) { const z = a + f * (1.571 - k * 0.09), l = run(...O, z, 3), q = l - Math.abs(k) * 0.06; if (q > bs) { bs = q; best = [...O, z, l]; } } if (best) R.push(best); }
  if (R[0][3] > 2.7) { const f = r() < 0.5 ? 1 : -1, x = c * (e + 2.2), y = s * (e + 2.2); for (const k of [f, -f]) { const l = run(x, y, a + k * 0.8, 2.4); if (l > 1.2) { R.push([x, y, a + k * 0.8, l]); break; } } }
  const off = p.ecart = (x, y) => Math.min(...R.map(([u, v, z, l]) => { const X = x - u, Y = y - v, t = Math.max(0, Math.min(l, X * Math.cos(z) + Y * Math.sin(z))); return Math.hypot(X - Math.cos(z) * t, Y - Math.sin(z) * t); }));
  const F = p.loin; for (let i = 0; i < 160 && F.length < 4; i++) { const d = 2.6 + Math.sqrt(r()) * 3, z = a + (r() - 0.5) * 3.4, x = O[0] + Math.cos(z) * d, y = O[1] + Math.sin(z) * d, w = 0.8 + r() * 0.45, h = 0.5 + r() * 0.35; if (Math.hypot(x, y) > 8 || ![[0, 0], [-w, -h], [w, -h], [-w, h], [w, h], [0, -h], [0, h]].every(([u, v]) => ok(x + u, y + v)) || off(x, y) < h + 0.35 || F.some(f => Math.hypot(f.x - x, (f.y - y) * 1.25) < 1.95)) continue; const na = R.reduce((q, t) => Math.hypot(t[0] - x, t[1] - y) < Math.hypot(q[0] - x, q[1] - y) ? t : q)[2]; F.push({ x, y, w, h, a: Math.atan(Math.tan(na)) * 0.55 + (r() - 0.5) * 0.3, t: (r() * 4) | 0, n: 4 + (r() * 3 | 0) }); }
  F.sort((f, q) => Math.hypot(f.x - O[0], f.y - O[1]) - Math.hypot(q.x - O[0], q.y - O[1]));
  const C = []; for (const [x, y, z, l] of R) for (let t = 0.35; t < l; t += 0.5) for (const f of [-1, 1]) C.push([x + Math.cos(z) * t - Math.sin(z) * f * 0.5, y + Math.sin(z) * t + Math.cos(z) * f * 0.46 + 0.1, -0.7]); for (let d = 0.7; d < 4.2; d += 0.5) { const n = Math.round(6.28 * d / 0.58); for (let i = 0; i < n; i++) { const z = 6.28 * (i + (r() - 0.5) * 0.3) / n; C.push([O[0] + Math.cos(z) * d + (r() - 0.5) * 0.12, O[1] + Math.sin(z) * d * 0.94 + (r() - 0.5) * 0.12, 0]); } } for (let y = -5; y < 5.1; y += 0.24) for (let x = -5; x < 5.1; x += 0.3) if (Math.hypot(x, y) < 5.1) C.push([O[0] + x + (r() - 0.5) * 0.3, O[1] + y + (r() - 0.5) * 0.24, 0.8]);
  for (const q of C) q[3] = Math.hypot(q[0] - O[0], q[1] - O[1]) + q[2] + r() * 0.6; C.sort((q, t) => q[3] - t[3]);
  for (const [x, y] of C) { if (p.far.length > 84) break; if (Math.hypot(x, y) > 8.2 || !ok(x, y) || !ok(x, y - 0.3) || wet(x, y - 0.12, 0.2) || near(x, y, 0.58) || Math.abs(Math.hypot(x, y) - WALL[3]) < 0.36 || off(x, y) < 0.3 || Math.abs(x - T[0]) < 0.85 && y > T[1] - 0.5 && y < T[1] + 0.95 || F.some(f => Math.abs(f.x - x) < f.w + 0.25 && Math.abs(f.y - y) < f.h + 0.25)) continue; used.push([x, y]); p.far.push({ x, y, w: 0.45 + r() * 0.17, d: 0.42 + r() * 0.15, h: 0.22 + r() * 0.08, o: r() < 0.5 ? 1 : 0, a: r(), c: r(), f: r(), s: b.seed + 900 + p.far.length * 7 }); }
}
/* Choisir son départ recrée la partie à chaque clic : une ville déjà vue, au même endroit, retrouve son plan sans le recalculer */
const memo = new Map();
function plan(g, b) {
  let p = plans.get(b); if (p) return p; const key = [g.map.key, g.w, b.i, b.seed, b.dock, ...g.blds.filter(t => t && t.type === 'fort' && t.born < b.born && Math.hypot(t.x - b.x, t.y - b.y) < 15).map(t => t.i + ':' + t.born)].join('|');
  if ((p = memo.get(key)) && p.map === g.map) { p = Object.assign({}, p, { seen: null, look: 0, rise: [], vu: null }); plans.set(b, p); return p; } if (memo.size > 400) memo.clear(); const r = rng(b.seed), land = (x, y) => { const u = Math.floor(b.x + 0.5 + x * K), v = Math.floor(b.y + 0.5 + y * K); if (u < 0 || v < 0 || u >= g.w || v >= g.h) return false; const i = v * g.w + u; return g.ter[i] >= 2; };
  const river = []; for (let v = -12; v <= 12; v++) for (let u = -12; u <= 12; u++) { const x = b.x + u, y = b.y + v, i = y * g.w + x; if (x < 1 || y < 1 || x >= g.w - 1 || y >= g.h - 1 || !g.riv[i]) continue; let n = 0; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (g.riv[i + dx + dy * g.w] && (dx * dy === 0 || !g.riv[i + dx] && !g.riv[i + dy * g.w])) { river.push([u / K, v / K, (u + dx) / K, (v + dy) / K]); n++; } if (!n) river.push([u / K, v / K, u / K + 0.01, v / K]); }
  const wet = (x, y, m) => river.length > 0 && bed(g, b.x + 0.5 + x * K, b.y + 0.5 + y * K) < BANK + m * K;
  let quay = null; if (b.dock >= 0) { const dx = (b.dock % g.w - b.x) / K, dy = (((b.dock / g.w) | 0) - b.y) / K, d = Math.hypot(dx, dy) || 1; let t = 0; while (t < d && land(dx / d * t, dy / d * t)) t += 0.15; quay = { x: dx / d * t, y: dy / d * t, a: Math.atan2(dy, dx) }; }
  // les deux rives et le passage du pont, au pixel près
  const W = shore(g), X0 = b.x * TX + TX / 2, Y0 = b.y * TX + TX / 2, eau = (x, y) => W.at(X0 + Math.round(x), Y0 + Math.round(y)), pont = gue(g, b, eau), bank = rives(eau, pont, river.length > 0), ici = (x, y) => land(x, y) && bank(x * U, y * U) === 1;
  const ax = streets(r, quay, pont, (x, y) => { const i = Math.floor(b.y + 0.5 + y * K) * g.w + Math.floor(b.x + 0.5 + x * K); return !(g.ter[i] >= 2 || g.riv[i]); }, wet);
  // parcelles réservées
  const [lot, res] = lots(ax, ici, wet), used = [], hit = (x, y, m) => res.some(q => x > q[0] - m && x < q[1] + m && y > q[2] - m * 0.4 && y < q[3] + m);
  const near = (x, y, d) => used.some(u => Math.abs(u[0] - x) < d && Math.abs(u[1] - y) < d * 0.82), offRoad = (x, y) => Math.min(...ax.map(a => { const t = x * Math.cos(a) + y * Math.sin(a); return t < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); }));
  // camp et champs, hors les murs, à l'écart des routes
  const wide = (x, y, w, h) => !wet(x, y - h * 0.5, w * 0.7) && !wet(x - w * 0.6, y, 0.3) && !wet(x + w * 0.6, y, 0.3) && ici(x, y) && land(x - w, y - h) && land(x + w, y - h) && land(x - w, y + h * 0.5) && land(x + w, y + h * 0.5); let camp = null; for (let i = 0; i < 40 && !camp; i++) { const a = r() * 6.28, d = 5.5 + (i > 20 ? r() * 1.4 : r() * 0.5), x = Math.cos(a) * d, y = Math.sin(a) * d; if (wide(x, y - 0.2, 1, 0.7) && offRoad(x, y) > 1.2) camp = [x, y]; } if (!camp) camp = [r() < 0.5 ? 5.2 : -5.2, 0.6];
  const serre = river.length > 0; let sol = 0; if (serre) for (let y = -6.5; y < 7; y++) for (let x = -6.5; x < 7; x++) if (Math.hypot(x, y) < 7 && ici(x, y)) sol += 1 / 148;
  const most = serre ? Math.round(1 + sol * 10) : 11, fields = []; for (let i = 0; i < 260 && fields.length < most; i++) { const d = 3.5 + Math.sqrt(r()) * 3.9, a = r() * 6.28, x = Math.cos(a) * d, y = Math.sin(a) * d, w = 0.85 + r() * 0.5, h = 0.55 + r() * 0.35; if (!wide(x, y, w, h) || offRoad(x, y) < h + 0.35 || Math.hypot(x - camp[0], y - camp[1]) < 2.3 || fields.some(f => Math.hypot((f.x - x), (f.y - y) * 1.25) < 1.95)) continue; const na = ax.slice().sort((p, q) => Math.abs(Math.sin(p - a)) - Math.abs(Math.sin(q - a)))[0]; fields.push({ x, y, w, h, a: Math.atan(Math.tan(na)) * 0.55 + (r() - 0.5) * 0.3, t: (r() * 4) | 0, n: 4 + (r() * 4 | 0) }); } fields.sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
  // maisons : le long des rues d'abord, puis en anneaux
  const cand = []; for (const a of ax) for (let t = 1.05; t < 7; t += 0.5) for (const s of [-1, 1]) cand.push([Math.cos(a) * t - Math.sin(a) * s * 0.5, Math.sin(a) * t + Math.cos(a) * s * 0.46 + 0.1, -0.55]); for (let d = 0.95; d < 6.7; d += 0.5) { const n = Math.round(6.28 * d / 0.58); for (let i = 0; i < n; i++) { const a = 6.28 * (i + (r() - 0.5) * 0.3) / n; cand.push([Math.cos(a) * d + (r() - 0.5) * 0.12, Math.sin(a) * d * 0.94 + (r() - 0.5) * 0.12, 0]); } }
  // au bord d'un fleuve la place manque : on se serre dans les creux
  if (serre) for (let y = -7.4; y < 7.5; y += 0.24) for (let x = -7.4; x < 7.5; x += 0.3) if (Math.hypot(x, y) < 7.4 && Math.hypot(x, y) > 0.9) cand.push([x + (r() - 0.5) * 0.3, y + (r() - 0.5) * 0.24, 0.8]);
  cand.forEach(q => { q[3] = Math.hypot(q[0], q[1]) + q[2] + r() * 0.55; }); cand.sort((p, q) => p[3] - q[3]); const houses = [], ring = (d, w) => Math.abs(d - w) < 0.36;
  for (const [x, y] of cand) { const d = Math.hypot(x, y); if (houses.length >= 150) break; if (!ici(x, y) || !land(x, y - 0.3) || wet(x, y - 0.12, 0.2) || hit(x, y, 0.22) || near(x, y, 0.58) || ring(d, WALL[2]) || ring(d, WALL[3]) || offRoad(x, y) < 0.3) continue; if (d > 3.3 && fields.slice(0, 8).some(f => d > 4.6 && Math.abs(f.x - x) < f.w + 0.25 && Math.abs(f.y - y) < f.h + 0.25)) continue; if (Math.hypot(x - camp[0], y - camp[1]) < 1.5) continue; used.push([x, y]); houses.push({ x, y, w: 0.45 + r() * 0.17, d: 0.42 + r() * 0.15, h: 0.22 + r() * 0.08, o: r() < 0.5 ? 1 : 0, a: r(), c: r(), f: r(), s: b.seed + houses.length * 7 }); }
  const enc = [0, 1, 2, 3].map(l => { if (!l) return null; const R0 = WALL[l], n = l === 3 ? 16 : 11, v = []; for (let i = 0; i < n; i++) { const a = 6.283 * (i + 0.5) / n, d = R0 * (1 + (r() - 0.5) * 0.06), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.95; v.push([x, y, land(x, y) && land(x * 0.93, y * 0.93)]); } return v; });
  p = { river, ax, lot, pont, rues: [], loin: [], far: [], bank, eau }; if (pont) autre(b, p, land, wet, bank, used, near);
  const trees = []; for (let i = 0; i < 60 && trees.length < 16; i++) { const a = r() * 6.28, d = 1.3 + r() * 5, x = Math.cos(a) * d, y = Math.sin(a) * d; if (land(x, y) && !wet(x, y, 0.1) && !near(x, y, 0.45) && !hit(x, y, 0) && offRoad(x, y) > 0.35 && (!pont || p.ecart(x, y) > 0.45) && !fields.concat(p.loin).some(f => Math.abs(f.x - x) < f.w && Math.abs(f.y - y) < f.h)) trees.push([x, y, 0.13 + r() * 0.08]); }
  lot.camp = camp; Object.assign(p, { near: houses, houses, fields, camp, enc, trees, quay, land, seen: null, look: 0, rise: [], cv: null, vu: null }); plans.set(b, p); ashore(g, b, p); p.near = clear(p, p.near).slice(0, 118); p.far = clear(p, p.far).slice(0, 64); p.houses = p.near; p.map = g.map; memo.set(key, p); return p;
}
/* ---------- Une route arrive en ville ----------
   s : tracé adouci ; P : chemin, case par case ; m : le point au plus près du centre ; d : sens dans lequel on s'éloigne (±1) ; lim : dernier point à qui l'on peut toucher.
   Loin du bourg la route garde son tracé ; elle s'infléchit ensuite vers une rue, qu'elle suit jusqu'à la place, dès l'étendue de la plus grande ville.
   On essaie plusieurs rues et plusieurs courbes : la mer est interdite, passer l'eau coûte, tourner aussi. Le choix ne dépend que de la case où la courbe commence.
   kin : les routes plus anciennes ; qui partage leur chemin partage leur entrée en ville. Rend [indice de départ, points de la courbe, points déplacés au-delà], ou null. */
const FAR = 7 * K;
/* Où commence la courbe : à 15 cases du centre, moins si une autre ville est toute proche (celles qu'on fonde sont toujours bien plus loin, elles n'y changent rien) */
const reachOf = (g, b) => Math.min(15.5, ...g.blds.map(q => q && q !== b && q.type === 'ville' ? Math.hypot(q.x - b.x, q.y - b.y) / 2 - 0.5 : 99));
function join(g, b, p, s, P, m, d, lim, kin) {
  const cx = b.x + 0.5, cy = b.y + 0.5, Z = reachOf(g, b), away = k => Math.hypot(s[k][0] - cx, s[k][1] - cy), out = z => { let k = m; while (k !== lim && Math.hypot(P[k] % g.w - b.x, ((P[k] / g.w) | 0) - b.y) < z) k += d; return k; };
  // la courbe part de (x0, y0) dans la direction (tx, ty), rejoint la rue a à R1 cases du centre et finit sur la place
  const bow = (x0, y0, tx, ty, a, R1) => { const c = Math.cos(a), z = Math.sin(a), x1 = cx + c * R1, y1 = cy + z * R1, L = Math.hypot(x1 - x0, y1 - y0), T = [[x0, y0]], n = Math.max(8, Math.ceil(L * 1.5)); for (let i = 1; i <= n; i++) { const t = i / n, u = t * t, w = u * t, A = 2 * w - 3 * u + 1, B = (w - 2 * u + t) * L, C = 3 * u - 2 * w, E = (w - u) * L; T.push([A * x0 + B * tx + C * x1 - E * c, A * y0 + B * ty + C * y1 - E * z]); } T.push([cx, cy]); return T; };
  const gate = (x, y) => { const q = p.pont, c = Math.cos(q.a), z = Math.sin(q.a), u = (x - cx) / K, v = (y - cy) / K, t = u * c + v * z; return t > q.r - 0.4 && t < q.e + 0.4 && Math.abs(v * c - u * z) < 0.3; };
  // ce que coûtent l'eau, les champs et le camp le long d'une courbe ; infini si c'est la mer
  const soak = T => { let c = 0, on = 0; for (let i = 1; i < T.length; i++) { const [x0, y0] = T[i - 1], [x1, y1] = T[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25); for (let k = 1; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; const j = Math.floor(y) * g.w + Math.floor(x); if (!(g.ter[j] >= 2 || g.riv[j])) return Infinity; if (bed(g, x, y) < BANK) { const f = p.pont && Math.hypot(x - cx, y - cy) < 14; if (f && gate(x, y)) { on = 1; continue; } c += on ? 0.3 : f ? 9 : 3; on = 1; } else { on = 0; const u = (x - cx) / K, v = (y - cy) / K; if (p.fields.some(f => Math.abs(f.x - u) < f.w && Math.abs(f.y - v) < f.h + 0.1) || Math.hypot(p.camp[0] - u, p.camp[1] - v) < 1.2) c += 0.35; } } } return c; };
  // qui vient de l'autre rive entre par le pont de la ville, ou par l'endroit où il se dressera
  const J0 = out(Z); let ford = -1; for (let k = m; k !== J0; k += d) if (s.wet[d > 0 ? k + 1 : k]) ford = k + d; // dernier passage d'eau du chemin
  // une route plus ancienne passe déjà par là : on s'y raccorde au premier point commun
  const slim = (T, n) => { let l = 0; for (let i = 1; i < T.length; i++) l += Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]); return l < n * 2.6; }; let old = null, on = 6;
  for (const q of kin) for (const A of q.sm.arms) if (A.b === b) { const at = new Map(), e = Math.sign(A.J - A.m); for (let k = A.m; k !== A.J + e * 11 && k >= 0 && k < q.sm.length; k += e) at.set(q.path[k], k); for (let k = m, i = 0; i < 26 && k !== lim + d; k += d, i++) if (at.has(P[k]) && i > on && away(k) > 6) { on = i; const T = []; for (let j = at.get(P[k]); j !== A.m; j -= e) T.push(q.sm[j]); T.push([cx, cy]); if (slim(T, i)) old = [k, T]; } }
  if (old) { const [k, T] = old, x = T[0][0] - s[k][0], y = T[0][1] - s[k][1], N = []; for (let j = 1; j < 9 && k + d * j !== lim + d; j++) { const t = 1 - j / 9, f = t * t * (3 - 2 * t), q = s[k + d * j]; N.push([q[0] + x * f, q[1] + y * f]); } if (soak(N) < Infinity) return [k, T, N]; }
  // un pont assez loin du bourg reste où il est ; sinon la route a le droit d'en prendre un autre
  const keep = ford >= 0 && Math.abs(ford - m) > 7 ? ford - 4 * d : -1, sets = ford >= 0 && away(ford) > (p.pont ? 14 : 8) ? [[keep], [J0], [out(Z * 1.4)]] : [[J0], [keep], [out(Z * 1.4)]];
  for (const S of sets) {
    const opts = []; let best = null, bs = 1e9;
    for (const J of S) { if (J < 0 || J === m) continue; const x0 = P[J] % g.w + 0.5, y0 = ((P[J] / g.w) | 0) + 0.5, D = Math.hypot(x0 - cx, y0 - cy), tx = (cx - x0) / D, ty = (cy - y0) / D;
      for (const a of p.ax) for (const R1 of [FAR, 8, 6.5, 5, 3.5]) if (R1 < D - 2) { const T = bow(x0, y0, tx, ty, a, R1); let len = 0, bend = 0, o = Math.atan2(ty, tx); for (let i = 1; i < T.length; i++) { const x = T[i][0] - T[i - 1][0], y = T[i][1] - T[i - 1][1], e = Math.atan2(y, x); len += Math.hypot(x, y); bend += turn(e, o); o = e; } if (len < Math.abs(J - m) * 2.6) opts.push([len * 0.3 + bend * 1.6 + (FAR - R1) * 0.45, J, a, R1, T]); } }
    opts.sort((a, b) => a[0] - b[0]);
    for (const [c0, J, a, R1, T0] of opts) { if (c0 >= bs) break; const c = c0 + soak(T0); if (c >= bs) continue; const q = s[J + d] || s[J], h = s[J - d], l = Math.hypot(h[0] - q[0], h[1] - q[1]) || 1, T = bow(s[J][0], s[J][1], (h[0] - q[0]) / l, (h[1] - q[1]) / l, a, R1); if (soak(T) < Infinity) { bs = c; best = [J, T]; } }
    if (best) return best;
  }
  return null;
}
/* Pose les points de s entre m et J à pas égaux sur la courbe */
function lay(s, m, J, T) {
  const n = Math.abs(J - m), d = Math.sign(J - m), at = [0]; for (let i = 1; i < T.length; i++) at.push(at[i - 1] + Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1])); const len = at[at.length - 1];
  for (let k = 0, i = 1; k <= n; k++) { const v = len * k / n; while (i < T.length - 1 && at[i] < v) i++; const f = (v - at[i - 1]) / (at[i] - at[i - 1] || 1); s[J - d * k] = [T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f, T[i - 1][1] + (T[i][1] - T[i - 1][1]) * f]; }
}
const nField = l => [0, 4, 7, 10][l];
/* ---------- Le plan face à l'eau ----------
   Le plan raisonne par cases ; ici, au pixel. Ce qui aurait les pieds dans l'eau s'en va ou se pose à côté, une fois pour toutes. */
function ashore(g, b, p) {
  if (p.wet) return p; const wet = p.wet = p.eau;
  // emprise au sol, en pixels : w de part et d'autre de x, d derrière la ligne de base y
  const soak = (x, y, w, d) => { for (let v = y - d; v <= y + 1.5; v += 1.5) for (let u = x - w; u <= x + w; u += 1.5) if (wet(u, v) > 1) return true; return false; }, taken = [], moved = [];
  const clash = (L, x, y, w, d) => L.some(q => Math.abs(q[0] - x) < q[2] + w && y - d < q[1] && y > q[1] - q[3]);
  const nest = (x, y, w, d, far, cost = () => 0) => { if (!soak(x, y, w, d) && !clash(taken, x, y, w, d) && p.bank(x, y) === 1 && cost(x, y) < 60) return [x, y]; let best = null, bc = 1e9; for (let v = -far; v <= far; v += 2) for (let u = -far; u <= far; u += 2) { const c = Math.hypot(u, v); if (c > far || c >= bc) continue; const k = c + cost(x + u, y + v); if (k >= bc || clash(taken, x + u, y + v, w, d) || soak(x + u, y + v, w, d) || p.bank(x + u, y + v) !== 1) continue; bc = k; best = [x + u, y + v]; } return best; };
  // rien de haut devant le pont ni sur la rue qui y mène
  const S = []; if (p.pont) for (let t = p.pont.r - 0.25; t < p.pont.e + 0.3; t += 0.1) S.push([Math.cos(p.pont.a) * t * U, Math.sin(p.pont.a) * t * U]); const hides = (x, y, w, h) => S.some(q => Math.abs(q[0] - x) < w && q[1] < y + 3 && q[1] > y - h);
  // les grands bâtiments, à l'écart du tracé des murailles
  for (const k of ['marche', 'eglise', 'donjon', 'guilde', 'forge']) { const x = p.lot[k][0] * U, y = p.lot[k][1] * U, [w0, h0] = SIZE[k][SIZE[k].length - 1], w = w0 * 0.92, d = 8, q = nest(x, y, w, d, 3.6 * U, (u, v) => { const r = Math.hypot(u, v) / U; return (hides(u, v, w0 + 3, h0) ? 60 : 0) + (Math.abs(r - 2.5) < 0.75 ? 26 : r > 3.6 ? 40 : 0); }) || [x, y]; taken.push([q[0], q[1], w * 0.78, d]); if (q[0] !== x || q[1] !== y) moved.push([q[0], q[1], w + 1, 12]); p.lot[k] = [q[0] / U, q[1] / U]; }
  // le port : là où la rue rejoint la mer, face au large
  if (p.quay) {
    const q = p.quay, c = Math.cos(q.a), s = Math.sin(q.a); let t = 4; while (t < 9 * U && !(wet(c * t, s * t) === 3 && wet(c * (t + 5), s * (t + 5)) === 3)) t++; let nx = 0, ny = 0; for (let v = -26; v <= 26; v += 2) for (let u = -26; u <= 26; u += 2) if (Math.hypot(u, v) < 27) { const e = wet(c * t + u, s * t + v) === 3 ? 1 : -1; nx += u * e; ny += v * e; }
    if (t >= 9 * U) p.quay = null; else {
      q.x = c * t / U; q.y = s * t / U; q.n = Math.atan2(ny, nx); const ux = Math.cos(q.n), uy = Math.sin(q.n), at = (o, d) => [c * t - uy * o * U + ux * d * U, s * t + ux * o * U + uy * d * U], on = (o, d) => wet(...at(o, d)); q.wet = wet;
      // jetées : de la rive vers le large, jamais dans la terre d'en face
      q.piers = [[0, 1.55], [0.78, 0.95], [-0.78, 0.95]].map(([o, l]) => { let d = -1.3; while (d < 1.3 && on(o, d) !== 3) d += 0.05; let e = d; while (e < d + l && on(o, e + 0.2) === 3) e += 0.05; return d < 1.3 && e - d > 0.5 ? [...at(o, d), (e - d) * U] : null; });
      const inland = (o, d, w) => { const [x, y] = at(o, d), e = nest(x, y, w, 6, 26); if (e) { taken.push([...e, w, 6]); moved.push([...e, w + 1, 9]); } return e; }; q.sheds = [inland(0.75, -0.6, 6), inland(-0.8, -0.6, 6), inland(1.4, -0.12, 3)];
      // mouillages : une coque de dix-sept pixels, en pleine eau, à côté des jetées
      const lying = (x, y) => { for (let v = -5; v <= 4; v += 1.5) for (let u = -9; u <= 9; u += 1.5) { if (wet(x + u, y + v) !== 3) return false; for (const j of q.piers) if (j) { const a = (x + u - j[0]) * ux + (y + v - j[1]) * uy, z = Math.abs((y + v - j[1]) * ux - (x + u - j[0]) * uy); if (a > -4 && a < j[2] + 1 && z < 3) return false; } } return true; };
      q.berths = []; for (const [o0, d0] of [[0.55, 0.8], [1.35, 0.8], [-1.35, 0.8]]) { let best = null, bc = 1e9; for (let o = -3.6; o <= 3.6; o += 0.1) for (let d = 0.3; d <= 3.4; d += 0.1) { const k = Math.hypot(o - o0, d - d0); if (k >= bc) continue; const [x, y] = at(o, d); if (q.berths.some(e => Math.abs(e[0] - x) < 21 && Math.abs(e[1] - y) < 20) || !lying(x, y)) continue; bc = k; best = [x, y]; } if (best) q.berths.push(best); }
    }
  }
  // le camp, au sec et loin des maisons
  { const [cx, cy] = p.camp, bad = (x, y) => soak(x * U, y * U + 5, 20, 19), off = (x, y) => Math.min(9, ...p.ax.map(a => { const t = x * Math.cos(a) + y * Math.sin(a); return t < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); })); if (bad(cx, cy) || p.bank(cx * U, cy * U) !== 1) { const r = rng(b.seed + 11); let best = null, bc = 1e9; for (let i = 0; i < 160 || !best && i < 900; i++) { const a = r() * 6.283, d = i < 160 ? 3.6 + r() * 3.2 : 2.6 + r() * 5.4, x = Math.cos(a) * d, y = Math.sin(a) * d, k = Math.abs(d - 5.6) + (off(x, y) < 1.2 ? 2 : 0) + p.fields.reduce((n, f) => n + (Math.hypot(f.x - x, f.y - y) < 2 ? 1 : 0), 0); if (k < bc && !bad(x, y) && p.bank(x * U, y * U) === 1) { bc = k; best = [x, y]; } } if (best) p.camp = best; moved.push([p.camp[0] * U, p.camp[1] * U + 6, 21, 22]); } }
  for (const t of g.blds) if (t && t.type === 'fort' && t.born < b.born && Math.hypot(t.x - b.x, t.y - b.y) < 15) { const [x, y] = perch(g, t); moved.push([(t.x - b.x) * TX + x, (t.y - b.y) * TX + y + 20, 27, 40]); }
  const free = (x, y, w, d) => !soak(x, y, w, d) && !clash(moved, x, y, w, d);
  const sec = f => { let n = 0, k = 0; const c = Math.cos(f.a), s = Math.sin(f.a); for (let v = -1; v <= 1; v += 0.25) for (let u = -1; u <= 1; u += 0.25) { const x = (f.x + u * f.w * c - v * f.h * s) * U, y = (f.y + u * f.w * s + v * f.h * c) * U; n++; if (wet(x, y) || clash(moved, x, y, 0, 0)) k++; } return k < n * 0.22 && free(f.x * U, f.y * U, 5, 5); }; p.fields = p.fields.filter(sec); p.loin = p.loin.filter(sec);
  // ni maison ni arbre devant la grange et le moulin
  for (const w of [0, 3]) { const [f, m] = farm(p, 3, w); if (f) moved.push([(f.x * 0.98 + 0.2) * U, (f.y - f.h * 0.4) * U + 9, 12, 16]); if (m) moved.push([m.x * U, m.y * U + 13, 6, 22]); }
  { const f = h => free(h.x * U, h.y * U, 4 + (h.w - 0.45) * 9, 4) && !hides(h.x * U, h.y * U, 8, 13); p.near = p.near.filter(f); p.far = p.far.filter(f); } p.trees = p.trees.filter(t => free(t[0] * U, t[1] * U, 2, 2) && !hides(t[0] * U, t[1] * U, 6, 13));
  p.lot.camp = p.camp;  return p;
}
/* Un château se dresse au sec, à côté des maisons et des champs déjà là : on le décale de deux cases au plus. Rend l'écart en pixels, toujours le même. */
const perches = new WeakMap(), moat = (wet, x, y) => { let n = 0; for (let a = 0; a < 6.28; a += 0.4) for (const r of [0.5, 1]) if (wet(x + Math.cos(a) * 26 * r, y + 2 + Math.sin(a) * 18 * r) > 1) n++; return n; };
function perch(g, b) {
  let q = perches.get(b); if (q) return q; const W = shore(g), X0 = b.x * TX + TX / 2, Y0 = b.y * TX + TX / 2, wet = (x, y) => W.at(X0 + Math.round(x), Y0 + Math.round(y)), R = []; if (b.type !== 'fort') { perches.set(b, q = [0, 0]); return q; }
  for (const t of g.blds) if (t && t.type === 'ville' && t.born <= b.born && Math.hypot(t.x - b.x, t.y - b.y) < 15) { const p = plan(g, t), u = (t.x - b.x) * TX, v = (t.y - b.y) * TX; for (const f of p.fields.concat(p.loin)) R.push([u + f.x * U, v + f.y * U, f.w * U, f.h * U]); for (const h of p.near.concat(p.far)) R.push([u + h.x * U, v + h.y * U - 3, 5, 5]); }
  for (const r of g.roads) if (r.t0 <= b.born && r.path.some(i => Math.abs(i % g.w - b.x) < 7 && Math.abs((i / g.w | 0) - b.y) < 7)) for (const [x, y] of bend(g, r, Villages.prototype.smooth(g, r))) { const u = (x - b.x - 0.5) * TX, v = (y - b.y - 0.5) * TX; if (Math.abs(u) < 70 && Math.abs(v) < 70) R.push([u, v, 3, 3]); }
  let bc = 1e9; for (let y = -28; y <= 28; y += 2) for (let x = -28; x <= 28; x += 2) { const d = Math.hypot(x, y); if (d > 28 || d >= bc) continue; const c = d + moat(wet, x, y) * 9 + R.reduce((n, r) => n + (Math.hypot(Math.max(0, Math.abs(r[0] - x) - r[2]) / 26, Math.max(0, Math.abs(r[1] - y - 2) - r[3]) / 19) < 1 ? 7 : 0), 0); if (c < bc) { bc = c; q = [x, y]; } } perches.set(b, q); return q;
}
/* Les champs cultivés pour un niveau de ferme ; sous une grande enceinte, ceux du dedans disparaissent */
const farm = (p, l, walls) => p.fields.filter(f => walls !== 3 || Math.hypot(f.x, f.y) >= 5.4).slice(0, nField(l));
/* Ceux de l'autre rive viennent avec ses habitants ; plus nombreux quand le bourg manque de terre */
const loin = (b, p) => { const l = b.bld.ferme || 0; return p.open && l ? p.loin.slice(0, Math.round((b.faub || 0) * Math.min(p.loin.length, l + Math.max(0, nField(l) - p.fields.length)))) : []; };
function extent(b, p) { const n = shown(b, p); let m = 1.9; for (let i = 0; i < n; i++) m = Math.max(m, Math.hypot(p.houses[i].x, p.houses[i].y) + 0.5); if (p.open) m = Math.max(m, p.pont.e + 1); if (b.bld.murailles) m = Math.max(m, WALL[b.bld.murailles] + 0.3); return m; }
/* Bruit doux, pour les taches de terre et d'herbe */
const soft = (x, y, s) => { const u = Math.floor(x), v = Math.floor(y), f = x - u, g = y - v, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(u, v, s) * (1 - a) + hash(u + 1, v, s) * a) * (1 - b) + (hash(u, v + 1, s) * (1 - a) + hash(u + 1, v + 1, s) * a) * b; };
/* ---------- Les ponts de ville ----------
   Trois ouvrages : passerelle de bois sur pieux, pont de pierre à arches, pont habité, plus large, bordé de maisons et gardé par des tours.
   G : { x0, y0, x1, y1 : de rive à rive, en pixels ; wet : y a-t-il de l'eau ici ? }. a, b : la part bâtie, de 0 à 1.
   Le tablier se peint tout de suite, au ras du sol ; rend ce qui se dresse dessus : [sprite, x, y]. */
function pont(P, G, l, st, sn, a = 0, b = 1) {
  const len = Math.hypot(G.x1 - G.x0, G.y1 - G.y0) || 1, ux = (G.x1 - G.x0) / len, uy = (G.y1 - G.y0) / len, k = ux < 0 || ux === 0 && uy > 0 ? -1 : 1, nx = -uy * k, ny = ux * k, flat = ny, w = [0, 2, 3.5, 4.5][l], fh = Math.round([0, 4, 6, 7][l] * Math.min(1, flat * 1.15)), S = l > 1 ? ramp(mix(st.stone, [168, 160, 150], 0.2)) : ramp(WOOD), W = ramp(sn ? mix(WOOD, [170, 160, 160], 0.25) : mix(WOOD, [176, 132, 84], 0.45)), N = ramp(SNOW), PV = ramp(sn ? [200, 196, 196] : mix(st.stone, [206, 190, 160], 0.45)), up = [];
  const t0 = a <= 0 ? -3 : len * a, t1 = b >= 1 ? len + 3 : len * b, at = (t, o) => [Math.round(G.x0 + ux * t + nx * o), Math.round(G.y0 + uy * t + ny * o)], na = l > 1 ? Math.max(2, Math.round(len / 8.5)) : Math.max(2, Math.round(len / 5.5)), span = len / na, M = new Map(), lay = (x, y, c, al = 255, only = 1) => { if (!only || G.wet(x, y)) M.set(y * 4096 + x, [c, al]); }, flush = () => { for (const [q, [c, al]] of M) { const y = Math.round(q / 4096); P.set(q - y * 4096, y, c, al); } M.clear(); };
  // l'ombre du tablier et le reflet des piles, sur l'eau seulement
  for (let t = Math.max(0, t0); t <= Math.min(len, t1); t += 0.5) for (let o = -w; o <= w; o += 0.5) { const [x, y] = at(t, o); lay(x + 2, y + fh + 2, [16, 26, 52], 105); lay(x + 1, y + fh + 1, [16, 26, 52], 120); } flush();
  for (let i = 1; i < na; i++) { const t = i * span; if (t < t0 || t > t1) continue; const [x, y] = at(t, w); for (let j = 1; j < 5; j++) for (let e = l > 1 ? -1 : 0; e <= (l > 1 ? 1 : 0); e++) if (hash(x + e, y + j, 7) < 0.62) lay(x + e, y + fh + j, tone(S, 3), 95 - j * 14); } flush();
  // les piles : à l'est et à l'ouest, un éperon fend le courant
  if (flat < 0.75) for (let i = 1; i < na; i++) { const t = i * span; if (t < t0 || t > t1) continue; for (const f of [-1, 1]) for (let q = 0; q <= (l > 1 ? 2.5 : 1); q += 0.5) { const h = l > 1 ? 2.4 - q * 0.8 : 0.4; for (let v = -h; v <= h; v += 0.5) { const [x, y] = at(t + v, f * (w + 0.5 + q)); lay(x, y + 1, tone(S, 0)); } } for (const f of [-1, 1]) for (let q = 0; q <= (l > 1 ? 2.5 : 1); q += 0.5) { const h = l > 1 ? 2.4 - q * 0.8 : 0.4; for (let v = -h; v <= h; v += 0.5) { const [x, y] = at(t + v, f * (w + 0.5 + q)); lay(x, y, tone(S, f * nx < 0 ? 3 : 1)); } } } flush();
  // le flanc sud : pieux, ou arches dans la pierre
  if (fh > 1) { for (let t = Math.max(0, t0); t <= Math.min(len, t1); t += 0.5) { const [x, y] = at(t, w), u = ((t / span) % 1 + 1) % 1, d = Math.min(u, 1 - u) * span; for (let j = 1; j <= fh; j++) { if (l === 1) { if (d < 0.5) lay(x, y + j, tone(S, j < 2 ? 3 : j === fh ? 0 : 2)); else if (j === 1) lay(x, y + j, tone(S, 1)); else if (j < 4 && Math.abs(d - j + 0.5) < 0.6) lay(x, y + j, tone(S, 0)); continue; } const pile = d < 1.3, arc = d < 2.2 ? 3 : d < 3.2 ? 2 : 1; lay(x, y + j, pile ? tone(S, j === fh ? 0 : ux * k > 0 && u < 0.5 ? 1 : 2) : j <= arc ? tone(S, j === arc ? 1 : hash(x, y + j, 3) < 0.3 ? 1 : 2) : mix([20, 34, 58], [40, 84, 108], (j - arc) / fh)); } }
    for (let i = 1; i < na; i++) { const t = i * span; if (t < t0 || t > t1) continue; const [x, y] = at(t, w); if (l > 1) { for (let e = -2; e <= 2; e++) lay(x + e, y + fh, tone(S, e < 0 ? 2 : 1)); lay(x - 3, y + fh + 1, [168, 206, 214], 150); lay(x + 3, y + fh + 1, [168, 206, 214], 150); } else lay(x + 1, y + fh + 1, [168, 206, 214], 130); } flush(); }
  // le tablier
  for (let t = t0; t <= t1; t += 0.5) for (let o = -w; o <= w; o += 0.5) {
    const [x, y] = at(t, o), e = Math.abs(o) > w - 0.8, i = Math.floor(t + 60), n = hash(x, y, 5); let c;
    if (l === 1) { c = e ? tone(W, o * ny < 0 || o * nx < 0 && flat < 0.5 ? 3 : 1) : i % 3 === 0 ? tone(W, 1) : tone(W, hash(i / 3 | 0, 1, l) < 0.4 ? 3 : 2); if (sn && (e ? n < 0.8 : n < 0.3)) c = tone(N, e ? 3 : 2); }
    else if (e) c = sn ? tone(N, o < 0 ? 4 : 2) : flat < 0.45 ? tone(S, o * nx < 0 ? 4 : 1) : tone(S, o < 0 ? 3 : 4); else if (flat > 0.4 ? o < -w + 1.8 : o * nx < 0 && Math.abs(o) > w - 1.8) c = tone(PV, 1); else { const f = Math.floor(o + 20), j = (Math.floor(t + 60) + (f & 1) * 2) % 4 === 0; c = tone(PV, j ? n < 0.55 ? 1 : 2 : hash(Math.floor((t + 60 + (f & 1) * 2) / 4), f, 9) > 0.72 ? 3 : 2); } lay(x, y, c, 255, 0);
  } flush();
  if (l === 1) for (let i = 0; i <= na; i++) { const t = i * span; if (t < t0 || t > t1) continue; for (const o of [-w, w]) { const [x, y] = at(t, o); P.set(x, y, tone(S, 1)); P.set(x, y - 1, tone(S, 2)); P.set(x, y - 2, sn ? tone(N, 3) : tone(S, 4)); } }
  if (l === 2) for (const t of [-2, len + 2]) if (t >= t0 && t <= t1) for (const o of [-w, w]) { const [x, y] = at(t, o); P.rect(x - 1, y - 2, 2, 3, tone(S, 2)); P.rect(x - 1, y - 3, 2, 1, sn ? tone(N, 3) : tone(S, 4)); P.set(x, y, tone(S, 1)); }
  if (l < 3) return up;
  // les maisons du pont : au nord d'un pont couché, de part et d'autre d'un pont debout
  const seed = Math.abs(G.s | 0) || 5, home = (t, o, i) => { if (t < t0 || t > t1) return; const q = hash(seed, i, 1), [x, y] = at(t, o); up.push([X.dwelling({ w: 0.38 + q * 0.06, o: flat > 0.7 ? 0 : q < 0.5 ? 1 : 0, a: hash(seed, i, 2), c: hash(seed, i, 3), f: hash(seed, i, 4) }, true, st, sn, seed + i * 5), x, y]); };
  { const m = Math.max(1, Math.floor((len - 2) / 9)), h = len / m; for (let i = 0; i < m; i++) if (flat > 0.3) home(h * (i + 0.5), flat > 0.7 ? 0.5 - w : -w - 2, i); else for (const f of [-1, 1]) home(h * (i + 0.5), f * (w + 3), i * 2 + (f > 0 ? 1 : 0)); }
  const cap = st.isl ? 'cren' : 'pyr', RF = ramp(st.lod ? st.church : st.byz ? st.roofs[0] : st.church); for (const t of [-3, len + 3]) if (t >= t0 && t <= t1) for (const f of flat > 0.7 ? [-1, 1] : [-1]) { if (t > 0 ? G.porte : flat < 0.4) continue; const [x, y] = at(t, f * (w + (flat > 0.7 ? 0.5 : 2))); up.push([X.turret(5, 12, S, cap, RF, { snow: sn }), x, y + 1]); }
  return up;
}
/* Un pont en chantier : pieux et chevalets dans le lit du fleuve, bois et pierres sur la berge */
function echafaud(P, G, l, pr, sn) {
  const len = Math.hypot(G.x1 - G.x0, G.y1 - G.y0) || 1, ux = (G.x1 - G.x0) / len, uy = (G.y1 - G.y0) / len, W = ramp(WOOD), w = [0, 3, 5, 6][l], f = ux < 0 || ux === 0 && uy > 0 ? -1 : 1, nx = -uy * f, ny = ux * f, at = (t, o) => [Math.round(G.x0 + ux * t + nx * o), Math.round(G.y0 + uy * t + ny * o)], n = Math.max(3, Math.round(len / 5));
  for (let i = 1; i < n; i++) { const t = i * len / n; if (t > len * Math.min(1, pr * 1.3 + 0.35)) break; for (const o of [-w, w]) { const [x, y] = at(t, o); for (let j = 2; j < 5; j++) if (G.wet(x + 1, y + j)) P.set(x + 1, y + j, [16, 26, 52], 110); for (let j = -3; j < 4; j++) P.set(x, y + j, tone(W, j === -3 ? 4 : o < 0 ? 2 : 1)); } if (i > 1) for (const o of [-w, w]) { const [x, y] = at(t, o), [u, v] = at(t - len / n, o); P.line(u, v - 1, x, y - 1, tone(W, 3)); } }
  const t = len * pr, up = []; for (const o of [-w - 1, w + 1]) { const [x, y] = at(Math.min(len - 2, t + 1), o); if (o > 0 || Math.abs(ux) < 0.6) up.push([X.scaffold(4, l > 1 ? 9 : 6), x, y + 2]); }
  for (const [k, u, o] of [['bois', -7, w + 4], [l > 1 ? 'caisses' : 'bois', -9, -w - 4]]) { const [x, y] = at(u, o); if (!G.wet(x, y) && !G.wet(x + 3, y) && !G.wet(x - 3, y)) up.push([X.prop(k, sn), x, y]); } return up;
}

/* Trois grains de sol, préparés une fois pour toutes et qui se répètent tous les 256 pixels : fin, moyen, large */
let grains = null; const grain = () => { if (grains) return grains; const N = 256, F = Array.from({ length: N * N }, (_, i) => hash(i % N, i / N | 0, 77)), S = c => { const n = N / c, V = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / c | 0, v = y / c | 0, f = x / c - u, g = y / c - v, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (i, j) => hash(i % n, j % n, c); V[y * N + x] = (h(u, v) * (1 - a) + h(u + 1, v) * a) * (1 - b) + (h(u, v + 1) * (1 - a) + h(u + 1, v + 1) * a) * b; } return V; }; return grains = [Float32Array.from(F), S(4), S(16)]; };
/* Pixels peints d'un sprite, relevés une seule fois : la ville se compose d'autant plus vite */
function body(s) {
  if (s.px) return s.px; const n = s.w * s.h, X1 = [], Y1 = [], K1 = [], d = s.d; let l = 99, r = -99, t = 99, m = -99; for (let k = 0; k < n; k++) if (d[k * 4 + 3]) { const x = k % s.w - s.ox, y = (k / s.w | 0) - s.oy; X1.push(x); Y1.push(y); K1.push(k); if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > m) m = y; }
  return s.px = { n: K1.length, x: Int16Array.from(X1), y: Int16Array.from(Y1), c: Uint32Array.from(K1, k => new Uint32Array(d.buffer)[k]), l, r, t, b: m };
}
/* On dégage la vue : rien devant le parvis, le donjon, la guilde, la forge, ni au pied des murs du sud. Le lieu seul en décide. */
function clear(p, L) {
  const S = p.lot, F = [[S.marche, 1.12, 1.24], [S.donjon, 0.8, 0.6], [S.guilde, 0.72, 0.58], [S.forge, 0.62, 0.62]];
  return L.filter(h => !F.some(([q, w, d]) => Math.abs(h.x - q[0]) < w && h.y > q[1] && h.y - q[1] < d) && !(h.y > 0 && [2, 3].some(l => { const r = WALL[l], k = Math.abs(h.x) < r ? h.y - 0.95 * Math.sqrt(r * r - h.x * h.x) : -1; return k > 0 && k < 0.66; })));
}
/* Ce qui traîne entre les maisons, puis sur les parcelles encore vides, selon les pays */
const NEAR = { nord: ['tonneaux', 'bois', 'charrette', 'potager', 'linge', 'poules', 'caisses', 'arbre', 'bois', 'potager'], sud: ['tonneaux', 'jarres', 'charrette', 'tonnelle', 'linge', 'poules', 'caisses', 'arbre', 'potager', 'arbre'], isl: ['jarres', 'tapis', 'four', 'potager', 'linge', 'caisses', 'arbre', 'arbre', 'jarres', 'arbre'] };
const LOTS = { nord: ['potager', 'meule', 'enclos', 'ruches', 'arbre', 'bois', 'verger', 'potager'], sud: ['potager', 'verger', 'enclos', 'ruches', 'arbre', 'tonnelle', 'verger', 'meule'], isl: ['potager', 'arbre', 'enclos', 'four', 'verger', 'tonnelle', 'arbre', 'chameau'] };
const decors = new WeakMap(), pays = cul => cul === 'nord' ? 'nord' : STYLE[cul].isl ? 'isl' : 'sud', abords = b => STYLE[b.cul].near || NEAR[pays(b.cul)];
/* Le décor tient à son lieu, jamais au nombre des maisons : une ville qui grandit ne voit pas bouger ce qui était là */
function decor(b, p) {
  let L = decors.get(p.near); if (L) return L; L = []; const S = p.lot, T = abords(b), off = (x, y) => Math.min(...p.ax.map(a => { const t = x * Math.cos(a) + y * Math.sin(a); return t < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); }));
  const m = p.pont ? 17 : 13, H = p.near.concat(p.far), C = p.fields.concat(p.loin); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const x = (i + (hash(i, j, b.seed) - 0.5) * 0.7) * 0.48, y = (j + (hash(i, j, b.seed + 1) - 0.5) * 0.7) * 0.48, f = p.bank(x * U, y * U) - 1, d = f ? p.tete ? Math.hypot(x - p.tete[0], y - p.tete[1]) : 9 : Math.hypot(x, y), e = Math.hypot(x, y / 0.95); if (f > 1 || f && (d > 4.2 || e > 8.2 || p.ecart(x, y) < 0.42) || !f && (d < 1.2 || d > 6.4) || !p.land(x, y) || !p.land(x - 0.3, y) || !p.land(x + 0.3, y) || off(x, y) < 0.42 || [[0, 0], [-5, 0], [5, 0], [0, -4], [0, 3]].some(([u, v]) => p.wet(x * U + u, y * U + v) > 1) || Math.abs(e - WALL[2]) < 0.42 || Math.abs(e - WALL[3]) < 0.5 || Math.hypot(x - p.camp[0], y - p.camp[1]) < 1.7) continue;
    if (Math.abs(x - S.marche[0]) < 1.25 && y > -2.2 && y < 1.3 || Math.abs(x - S.donjon[0]) < 1.05 && y > S.donjon[1] - 1.5 && y < S.donjon[1] + 0.5 || Math.abs(x - S.guilde[0]) < 1 && y > S.guilde[1] - 1.2 && y < S.guilde[1] + 0.5 || Math.abs(x - S.forge[0]) < 0.95 && y > S.forge[1] - 0.8 && y < S.forge[1] + 0.5) continue;
    if (C.some(f => Math.abs(f.x - x) < f.w + 0.3 && Math.abs(f.y - y) < f.h + 0.3) || p.trees.some(t => Math.abs(t[0] - x) < 0.5 && Math.abs(t[1] - y) < 0.4) || H.some(h => Math.abs(h.x - x) < 0.64 && y - h.y > -0.8 && y - h.y < 0.36) || L.some(q => Math.abs(q.x - x) < 0.72 && Math.abs(q.y - y) < 0.5)) continue; L.push({ x, y, d, f, k: T[hash(i, j, b.seed + 2) * T.length | 0], s: hash(i, j, 5) * 99 | 0 }); }
  decors.set(p.near, L); return L;
}
/* Graine d'une maison, tirée de sa place */
const place = (h, b) => h.s ?? (hash(h.x * 97 | 0, h.y * 97 | 0, b.seed) * 1e6 | 0);
/* ---------- Une ville entière dans une tuile ----------
   o.cap : capitale ; o.rise : maisons qu'on élève ; o.work : chantier { k, l, pr } ; o.core : sans les champs */
/* Peinte d'une traite (paint), ou par petits bouts d'une image à l'autre (peindre) : le résultat est le même */
function paint(...a) { const q = peindre(...a); let k; while (!(k = q.next()).done); return k.value; }
function* peindre(g, b, p, se, o = {}) {
  const st = STYLE[b.cul], sn = se === 3 && !st.isl, n = shown(b, p), t = g.tier({ pop: b.vp }), up = p.up, L = Object.assign({}, b.bld), W = o.work, E = o.feu || null, pris = k => E ? Feu.ouvrage(E, k) : 0; if (E) for (const k in E.raz) { const v = pris(k); if (v && v < 4) L[k] = Math.min(3, (L[k] || 0) + E.raz[k]); } const rad = Math.max(1.3, extent(E ? Object.assign({}, b, { bld: L }) : b, p) - 0.35);
  // étendue utile de la tuile
  const F = []; if (!o.core) { const k = nField(L.ferme), k2 = W && W.k === 'ferme' ? nField(W.l) : k; for (const f of farm(p, W && W.k === 'ferme' ? W.l : L.ferme, L.murailles)) F.push([f, F.length < k ? 1 : Math.max(0, Math.min(1, W.pr * (k2 - k) - (F.length - k)))]); for (const f of loin(b, p)) F.push([f, 1]); }
  let ext = rad + 1.2; for (const [f] of F) ext = Math.max(ext, Math.abs(f.x) + f.w + 0.4, Math.abs(f.y) + f.w + 0.4); const camp = !o.core && (L.camp || W && W.k === 'camp'); if (camp) ext = Math.max(ext, Math.abs(p.camp[0]) + 1.4, Math.abs(p.camp[1]) + 1.4); if (p.quay && (L.port || W && W.k === 'port') && !o.core) ext = Math.max(ext, Math.abs(p.quay.x) + 2.6, Math.abs(p.quay.y) + 2.6); if (L.eglise > 1 || W && W.k === 'eglise') ext = Math.max(ext, 4.4); for (const [x, y] of p.trees) ext = Math.max(ext, Math.abs(x) + 0.5, Math.abs(y) + 0.8);
  const H = Math.ceil(Math.min(9.4, ext) * U), P = new Pix(H * 2, H * 2, H, H), D = P.d, w2 = H * 2, at = (x, y) => [Math.round(x * U), Math.round(y * U)];
  // l'eau et sa rive restent telles que la carte les dessine
  const water = new Uint8Array(w2 * w2); for (let y = 0; y < w2; y++) { if (!(y & 15)) yield; for (let x = 0; x < w2; x++) water[y * w2 + x] = p.wet(x - H, y - H); } const dry = (x, y) => x >= -H && y >= -H && x < H && y < H && !water[(y + H) * w2 + x + H];
  // les champs laissent leur place aux maisons et à leur cour
  const occ = new Uint8Array(w2 * w2), stamp = (x, y, l, r, u, d, k) => { for (let j = Math.max(0, y - u + H); j <= Math.min(w2 - 1, y + d + H); j++) for (let i = Math.max(0, x - l + H); i <= Math.min(w2 - 1, x + r + H); i++) { const a = (i - H - x) / (i - H < x ? l : r), c = (j - H - y) / (j - H < y ? u : d); if (a * a + c * c < 1.15) occ[j * w2 + i] = k; } };
  const lots = p.houses.slice(n, n + 9 + (n >> 3)); for (const h of lots) stamp(...at(h.x, h.y), 7, 7, 7, 4, 1); for (let i = 0; i < n; i++) { const h = p.houses[i]; stamp(...at(h.x, h.y), 7, 7, 5, 4, 2); }
  const plot = (x, y) => dry(x, y) && !(x >= -H && y >= -H && x < H && y < H && occ[(y + H) * w2 + x + H]); for (const [f, part] of F) if (part > 0) (st.champ || X.field)(P, { x: f.x * U, y: f.y * U, w: f.w * U, h: f.h * U, a: f.a, t: f.t, n: f.n }, se, sn, plot, part);
  // sol battu, rues et place : le bord se perd dans l'herbe, pixel après pixel
  const soil = ramp(sn ? [190, 176, 162] : st.sol ? st.sol[0] : st.isl ? [206, 172, 118] : [176, 142, 96]), way = ramp(sn ? [208, 196, 180] : st.sol ? st.sol[1] : st.isl ? [226, 196, 142] : [206, 174, 122]), pave = ramp(sn ? [196, 194, 196] : mix(st.stone, [196, 186, 166], 0.4)), R1 = Math.min(H, Math.ceil((rad + 1) * U)), thick = curve([[8, 0.34], [16, 0.46], [31, 0.64], [55, 0.8], [85, 0.9], [118, 0.96]], n), core = curve([[8, 0.55], [16, 0.6], [31, 0.75], [55, 0.9], [85, 1]], n);
  // une rue s'arrête à la rive ; celle du pont, une fois l'ouvrage bâti, passe l'eau et se prolonge en face, à mesure que l'autre rive se peuple
  const G = p.pont, O = p.tete, open = p.open, rf = open ? Math.max(1, 0.55 * Math.sqrt(p.n2) + 0.5) : 0, lf = open ? p.rues.map((q, i) => Math.min(q[3], i ? rf + 0.25 - Math.hypot(q[0] - O[0], q[1] - O[1]) : rf + 0.9)) : [], lim = p.ax.map((a, i) => {
    const c = Math.cos(a), z = Math.sin(a); let m = p.quay && i === p.ax.length - 1 ? rad + 0.55 : rad + 0.2; if (G && i === 0) return [c, z, open ? G.e + lf[0] : Math.min(m, G.r)]; const wt = r => p.wet(c * r * U, z * r * U);
    for (let r = 0.3; r < m; r += 0.06) { const v = wt(r); if (v < 2) continue; let e = r; while (e < r + 2 && wt(e) === 2) e += 0.06;
      // la rue ne fait que frôler l'eau : elle se serre contre la berge
      if (e < m && [-5, 5].some(j => { for (let q = r; q <= e; q += 0.06) if (p.wet(c * q * U - z * j, z * q * U + c * j) > 1) return false; return true; })) { r = e; continue; }
      m = r; }
    return [c, z, m]; });
  // la terre battue s'étend avec le nombre des maisons, sans à-coup : une ferme bâtie à l'écart n'y change rien
  const rs = Math.max(1.3, 0.55 * Math.sqrt(n) + 0.4, L.murailles === 3 ? 4.3 : L.murailles ? 2.6 : 0);
  const edge = Float32Array.from({ length: 256 }, (_, i) => { const q = (i - 128) / 40.7437, k = b.seed % 628 / 100; return rs * (1 + 0.09 * Math.sin(q * 3 + k) + 0.05 * Math.sin(q * 7 + k * 2)); });
  // du seuil de chaque maison, un sentier rejoint la rue la plus proche
  if (t < 3) for (let i = 0; i < n; i++) { const h = p.houses[i]; let bx = 0, by = 0, bd = 1.5; for (const [c, z, m] of lim) { const k = Math.min(m, h.x * c + h.y * z); if (k <= 0) continue; const d = Math.hypot(h.x - c * k, h.y - z * k); if (d < bd) { bd = d; bx = c * k; by = z * k; } } if (open) p.rues.forEach(([x, y, a], i) => { const c = Math.cos(a), z = Math.sin(a), k = Math.max(0, Math.min(lf[i], (h.x - x) * c + (h.y - y) * z)), d = Math.hypot(h.x - x - c * k, h.y - y - z * k); if (d < bd) { bd = d; bx = x + c * k; by = y + z * k; } }); if (bd === 1.5) continue; const [x0, y0] = at(h.x, h.y), [x1, y1] = at(bx, by), l = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= l; k++) { const x = Math.round(x0 + (x1 - x0) * k / l) + H, y = Math.round(y0 + 2 + (y1 - y0 - 2) * k / l) + H; for (const q of [0, 1, w2]) if (x > 0 && y > 0 && x < w2 - 1 && y < w2 - 1) occ[y * w2 + x + q] = 3; } }
  const [G1, G2, G3] = grain(), gx = b.seed & 255, gy = b.seed >> 8 & 255, D4 = new Uint32Array(D.buffer), pack = c => (255 << 24 | Math.round(c[2]) << 16 | Math.round(c[1]) << 8 | Math.round(c[0])) >>> 0, tons = R => [mix(R[2], R[1], 0.5), mix(R[2], R[1], 0.13), R[2], mix(R[2], R[3], 0.4)].map(pack), SO = tons(soil), WA = tons(way), PA = tons(pave), full = 0.56 + thick * 0.4, bare = 0.74 + thick * 0.2;
  const RU = p.rues.map(([x, y, a, l]) => [x, y, a, l, Math.cos(a), Math.sin(a)]);
  for (let y = -R1; y < R1; y++) { if (!(y & 7)) yield; for (let x = -R1; x < R1; x++) {
    const u = x / U, v = y / U, d = Math.sqrt(u * u + v * v / 0.8836), i = (y + H) * w2 + x + H, oc = occ[i]; if (d > rad * 1.2 + 0.6 || !dry(x, y)) continue; const k0 = p.bank(x, y); if (k0 > 1 && !(k0 === 2 && open)) continue; const e = k0 === 2 ? Math.hypot(u - O[0], (v - O[1]) / 0.94) / rf : d / edge[(Math.atan2(v, u) * 40.7437 + 128) & 255], q = (y + gy & 255) << 8 | x + gx & 255, n1 = G1[q], n2 = G2[q], n3 = G3[(y * 0.8 - x * 0.6 + 512 + gy & 255) << 8 | x * 0.8 + y * 0.6 + 512 + gx & 255]; let c = 0;
    // terre battue : d'un seul tenant au cœur, mitée de verdure vers les bords
    if (oc > 1 || !D4[i] && e + (n2 - 0.5) * 0.13 + (n3 - 0.5) * 0.4 < full && (e < 0.3 || n3 * 0.8 + n2 * 0.3 < bare)) c = oc === 3 ? WA[n1 < 0.1 ? 1 : 2] : SO[n1 < 0.035 ? 0 : n2 + n3 > 1.24 ? 3 : n2 + n3 < 0.72 ? 1 : 2];
    let s = 9; for (const [a, z, m] of lim) { const k = u * a + v * z; if (k > 0 && k < m) { const w = Math.abs(-u * z + v * a); if (w < s) s = w; } } if (k0 === 2) for (let i = 1; i < p.rues.length; i++) { const [X, Y, , , a, z] = RU[i], g = u - X, h = v - Y, k = g * a + h * z; if (k > 0 && k < lf[i]) { const w = Math.abs(h * a - g * z); if (w < s) s = w; } } else if (t > 1 && Math.abs(d - 2.02) + 0.06 < s) s = Math.abs(d - 2.02) + 0.06;
    const pl = Math.hypot(u / 0.95, (v - 0.25) / 0.62) / core, sq = pl < 1.02 + (n2 - 0.5) * 0.1;
    if (sq || s < 0.165) { const rim = sq ? pl > 0.92 : s > 0.13; if (t > (sq ? 1 : 2) && (sq || e + n2 * 0.3 < 1.05)) { const r = Math.floor((y + 600) / 3), joint = (y + 600) % 3 === 0 || (x + 600 + (r & 1) * 2) % 4 === 0; c = PA[rim ? 0 : joint ? 1 : hash(x + 600 + (r & 1) * 2 >> 2, r, 3) > 0.7 ? 3 : 2]; } else c = WA[rim ? 1 : n1 < 0.06 ? 0 : n2 > 0.68 ? 3 : 2]; }
    if (c) D4[i] = c;
  } }
  yield;
  // après l'incendie : sol noirci autour des maisons touchées, chaumes brûlés, gravats
  const sort = new Uint8Array(n), brulees = []; if (E && E.k) { for (let i = 0; i < n; i++) { const h = p.houses[i], s = place(h, b); if (!(sort[i] = Feu.maison(E, s)) || sort[i] === 4) continue; const [x, y] = at(h.x, h.y); brulees.push(h); Feu.cendres(P, x, y - 1, 16, 11, s, E.k === 3 ? 0.5 : 0.78, dry); if (sort[i] > 1) Feu.gravats(P, x, y + 1, st.stone, s, 5, 9, 5, dry); }
    for (const k in E.raz) { const v = pris(k), q = p.lot[k]; if (q && v && v < 4 && k !== 'camp') { const [x, y] = at(...q), [w] = SIZE[k][Math.min(3, L[k]) - 1]; Feu.cendres(P, x, y - 2, w + 11, 15, b.seed + x, 0.85, dry); if (v > 1) Feu.gravats(P, x, y + 3, st.stone, b.seed + y, 14, w + 4, 6, dry); } }
    if (pris('ferme') % 4) F.forEach(([f], i) => { if (i % 3 !== 2) for (const u of [-0.5, 0.5]) Feu.cendres(P, (f.x + Math.cos(f.a) * f.w * u) * U, (f.y + Math.sin(f.a) * f.w * u) * U, Math.round(f.w * U * 0.75), Math.round(f.h * U), i * 9 + b.seed, 0.62, dry); }); }
  const flambe = (x, y, d = 0.72) => brulees.some(h => Math.hypot(h.x - x, (h.y - y) * 1.2) < d);
  // le pont. En chantier, l'ancien sert jusqu'à ce que le nouveau, parti de la place, l'ait remplacé
  const haut = [], wk = W && W.k === 'pont' ? W : null, forte = open && L.murailles > 1 && L.pont > 1; if (G && (open || wk)) { const q = { x0: Math.cos(G.a) * G.r * U, y0: Math.sin(G.a) * G.r * U, x1: Math.cos(G.a) * G.e * U, y1: Math.sin(G.a) * G.e * U, wet: (x, y) => p.wet(x, y) > 1, s: b.seed, porte: forte }, f = wk ? wk.pr : 0; if (open) haut.push(...pont(P, q, L.pont, st, sn, wk && f > 0.25 ? f : 0, 1)); if (wk) haut.push(...echafaud(P, q, wk.l, f, sn), ...(f > 0.25 || !open ? pont(P, q, wk.l, st, sn, 0, f) : [])); }
  const port = p.quay && !o.core && (L.port || W && W.k === 'port') ? quay(P, W && W.k === 'port' && W.pr > 0.5 ? W.l : Math.max(1, L.port || 0), st, p.quay, sn) : [];
  // tout ce qui se dresse, trié du fond vers l'avant
  const I = port.map(([s, x, y]) => [y, pris('port') % 4 ? Feu.brule(s, x | 0, E.k === 1 ? 1 : 2, sn) : s, x, {}]).concat(haut.map(([s, x, y]) => [y, s, x, {}])), sec = (x, y) => { const [u, v] = at(x, y); return dry(u - 4, v) && dry(u + 4, v) && dry(u, v - 3) && dry(u, v + 2); }, art = X.atlas.art, add = (y, s, x, q) => { const [u, v] = at(x, y), k = body(s); if (u + k.l >= -H && u + k.r < H && v + k.t >= -H && v + k.b < H) I.push([v, s, u, q || {}]); }, scaf = (x, y, w, h) => add(y + 0.02, X.scaffold(w, Math.round(h)), x, { flat: 1 }), rise = o.rise || [];
  for (let i = 0; i < n; i++) { if (!(i & 7)) yield; const h = p.houses[i], r = rise.includes(i), m = sort[i], H0 = X.dwelling(h, i < up, st, sn, place(h, b)), H1 = m && m < 4 ? Feu.brule(H0, place(h, b), m === 1 ? 1 : 2, sn) : H0; add(h.y, H1, h.x, r ? { top: 6 } : 0); if (r || m > 2) scaf(h.x, h.y, 5, 9); }
  // arbres du pays, menues choses des rues, jardins et enclos sur les parcelles encore libres
  const wood = (x, y, r, s, k) => add(y, brulees.length && flambe(x, y) ? Feu.arbre(s) : X.tree(r, st.isl && se === 3 ? 0 : se, s, k || st.trees[s & 3]), x), item = (k, x, y, s) => { if (brulees.length && k !== 'arbre' && k !== 'verger' && flambe(x, y, 0.85)) { const [u, v] = at(x, y); return Feu.gravats(P, u, v, st.stone, s, 4, 5, 3, dry); } if (k === 'arbre') wood(x, y, 3, s); else if (k === 'verger') { wood(x - 0.2, y - 0.12, 2, s, 'fruitier'); wood(x + 0.24, y - 0.05, 2, s + 1, 'fruitier'); } else add(y, X.prop(k, sn), x, { flat: k === 'potager' || k === 'poules' }); };
  for (const [x, y, r] of p.trees) if (!lim.some(([c, z]) => x * c + y * z > 0 && Math.abs(-x * z + y * c) < 0.55)) wood(x, y, Math.max(3, Math.round(r * U * 1.25)), Math.abs(x * 99 | 0)); for (const q of decor(b, p)) if (q.f ? open && q.d < rf : q.d < rs) item(q.k, q.x, q.y, q.s); const LT = st.lots || LOTS[pays(b.cul)]; if (!o.core) for (const h of lots) { const s = place(h, b), k = s % 11; if (k < 8) item(LT[k], h.x, h.y, s); }
  const spot = p.lot, [mx, my] = spot.marche, [ex, ey] = spot.eglise, extra = (k, x, y, q) => { if (sec(x, y)) add(y, X.prop(k, sn), x, q); };
  if ((L.marche || 0) < 2) { extra(t > 2 ? 'fontaine' : 'puits', mx - 0.52, my + 0.64); extra('banc', mx + 0.5, my + 0.6); } if (L.eglise && L.eglise < 3 && !st.isl && st.tombes !== 0) extra(st.tombes || 'tombes', ex - (L.eglise === 1 ? 0.84 : 1.22), ey - 0.05, { flat: 1 });
  for (const k in spot) { yield; if (k === 'donjon') continue; const now = L[k] || 0, w = W && W.k === k, l = w ? W.l : now; if (!l || k === 'camp' && o.core) continue; const [x, y] = spot[k], S = SIZE[k][l - 1], flat = k === 'camp', v = pris(k) % 4; if (v) { add(y, Feu.brule(BUILD[k](l, st, sn), b.seed + l, v === 1 ? 1 : 2, sn), x, { flat }); if (v === 3) scaf(x, y, Math.min(S[0], 19), S[1] * 0.55); continue; } if (E && E.k && E.k < 3 && !flat) { add(y, Feu.brule(BUILD[k](l, st, sn), 0, 4, sn), x); continue; } if (!w) { add(y, BUILD[k](l, st, sn), x, { flat }); continue; }
    // l'ancien bâtiment sert jusqu'à mi-chantier ; le nouveau monte ensuite derrière ses perches
    if (flat) { add(y, BUILD[k](now && W.pr < 0.5 ? now : l, st, sn), x, { flat, top: now || W.pr > 0.8 ? 99 : 3 + S[1] * W.pr }); add(y + 0.4, X.prop('bois', sn), x + 0.9); add(y + 0.46, X.prop('caisses', sn), x + 0.35); continue; }
    if (now && W.pr < 0.5) { const Z = SIZE[k][now - 1]; add(y, BUILD[k](now, st, sn), x); scaf(x, y, Z[0], Math.max(5, Z[1] * (0.35 + W.pr))); } else { const h = Math.max(3, S[1] * W.pr); add(y, BUILD[k](l, st, sn), x, { top: h }); scaf(x, y, Math.min(S[0], 19), Math.min(S[1] + 1, h + 4)); } }
  if (o.cap) { const s = BUILD.donjon(1, st, sn); add(p.lot.donjon[1], E && E.k ? Feu.brule(s, 0, 4, sn) : s, p.lot.donjon[0]); } if (!o.core && F.length) { const fl = pris('ferme') % 4, bat = s => fl ? Feu.brule(s, 1, fl === 1 ? 1 : 2, sn) : s; if (L.ferme > 1) { const f = F[0][0], x = f.x * 0.98 + 0.2, y = f.y - f.h * 0.4; if (dry(Math.round(x * U) - 7, Math.round(y * U)) && dry(Math.round(x * U) + 9, Math.round(y * U))) add(y, bat(BUILD.grange(1, st, sn)), x); } if (L.ferme > 2 && F[1]) { add(F[1][0].y, bat(BUILD.moulin(1, st, sn)), F[1][0].x); if (!fl && !st.art && (o.still || E && E.k)) add(F[1][0].y + 0.01, art.aile1, F[1][0].x, { flat: 1, up: 13 }); } }
  // la palissade tombe pan par pan à mesure que la pierre la remplace
  const nv = W && W.k === 'murailles' ? W.l : 0; if (L.murailles) enceinte(p, L.murailles === 3 ? 2 : L.murailles, st, I, 1, sn, nv === 2 ? W.pr : 0, E && [E, b.seed, L.murailles === 3]); if (L.murailles === 3) enceinte(p, 3, st, I, 1, sn, 0, E && [E, b.seed + 7, false], outre(p, L)); if (nv) enceinte(p, nv, st, I, W.pr, sn);
  // une tête de pont garde l'autre rive des villes fortes
  if (forte && !outre(p, L)) tete(p, st, I, sn);
  // ombres portées au sud-est, une seule fois par pixel
  const dark = new Uint8Array(w2 * w2); yield; for (const [v, s, u, q] of I) if (s.w && !q.flat) { const k = body(s), t0 = q.top == null ? -99 : -q.top, vy = Math.round(v) + H; for (let i = 0; i < k.n; i++) { const h = -k.y[i]; if (h <= 0 || -h < t0) continue; const x = u + k.x[i] + Math.round(h * 0.5) + H, y = vy + Math.round(h * 0.2); if (x >= 0 && y >= 0 && x < w2 && y < w2) dark[y * w2 + x] = 1; } }
  yield; for (let i = 0; i < dark.length; i++) if (dark[i] && water[i] < 2) { const k = i * 4; if (D[k + 3] > 120) { D[k] *= 0.62; D[k + 1] *= 0.6; D[k + 2] *= 0.68; } else { D[k] = 30; D[k + 1] = 22; D[k + 2] = 44; D[k + 3] = 92; } }
  // base[] : la ligne de sol de ce qui est dessiné là ; un passant qui marche derrière une maison disparaît derrière elle
  const base = new Int16Array(w2 * w2).fill(-9999); I.sort((a, c) => a[0] - c[0]); let tas = 0; for (const [v, s, u, q] of I) { if (!(tas++ & 7)) yield;
    const v0 = Math.round(v); if (typeof s === 'function') { P.set = (x, y, c, a) => { Pix.prototype.set.call(P, x, y, c, a); x = Math.round(x) + H; y = Math.round(y) + H; if (c && x >= 0 && y >= 0 && x < w2 && y < w2) base[y * w2 + x] = v0; }; s(P); delete P.set; continue; } const k = body(s), t0 = q.top == null ? -99 : -q.top, dy = v0 - (q.up || 0) + H, dx = u + H; for (let i = 0; i < k.n; i++) { if (k.y[i] < t0) continue; const x = dx + k.x[i], y = dy + k.y[i]; if (x < 0 || y < 0 || x >= w2 || y >= w2) continue; const j = y * w2 + x, c = k.c[i], a = c >>> 24; if (a > 250) D4[j] = c; else P.set(x - H, y - H, [c & 255, c >> 8 & 255, c >> 16 & 255], a); if (a > 200) base[j] = v0; } }
  P.walk = p.ax.map((a, i) => { const c = Math.cos(a), z = Math.sin(a), A = new Uint8Array(140); for (let r = 0; r < 140; r++) { const x = Math.round(c * r) + H, y = Math.round(z * r + 0.05 * U) + H; let ok = x > 1 && x < w2 - 1 && y > 8 && y < w2 && r < lim[i][2] * U && (!water[y * w2 + x] || open && i === 0 && r > G.r * U - 3 && r < G.e * U + 3) && (open && i === 0 || p.bank(c * r, z * r) === 1); for (const j of [1, 4, 8]) if (ok && base[(y - j) * w2 + x] > y - H) ok = false; A[r] = ok ? 1 : 0; } return A; });
  return P;
}
/* La grande enceinte des cités enjambe le fleuve quand le faubourg d'en face est assez peuplé */
const outre = (p, L) => L.murailles === 3 && L.pont > 1 && p.n2 > 17 && p.pont.e < 2.95;
/* Porte fortifiée au bout du pont */
function tete(p, st, I, sn) {
  const S = ramp(mix(st.stone, [158, 152, 144], 0.25)), RF = ramp(st.lod ? st.church : st.byz ? st.roofs[0] : st.church), cap = st.isl ? 'cren' : 'pyr', x = Math.round(p.porte[0] * U), y = Math.round(p.porte[1] * U);
  if (Math.abs(Math.sin(p.pont.a)) > 0.6) I.push([y + 3, st.porte ? st.porte(2, sn) : X.gate(false, S, cap, RF, sn), x, {}]); else for (const f of [-7, 7]) I.push([y + f + 2, st.tour ? st.tour(5, 13, sn) : X.turret(5, 13, S, cap, RF, { snow: sn }), x, {}]);
}
/* L'enceinte s'élève par pans : pr va de 0 à 1. mal : les dégâts d'un siège ou d'une prise, [état, graine, mur du dedans] */
function enceinte(p, l, st, I, pr, sn, gone = 0, mal = null, loin = false) {
  const V = p.enc[l === 1 ? 2 : l], n = V.length, wood = l === 1, S = wood ? ramp(WOOD) : ramp(mix(st.stone, [158, 152, 144], 0.25)), h = wood ? 5 : l === 3 ? 9 : 7, pt = q => [Math.round(q[0] * U), Math.round(q[1] * U)], cap = l === 3 && !st.isl ? 'pyr' : 'cren', RF = ramp(st.lod ? st.church : st.byz ? st.roofs[0] : st.church);
  for (let i = 0; i < n; i++) {
    const a = V[i], c = V[(i + 1) % n]; if (pr * n < i || gone * n > i + 1) continue; const A = pt(a), C = pt(c), an = Math.atan2((a[1] + c[1]) / 2, (a[0] + c[0]) / 2), gate = p.ax.some((z, j) => turn(z, an) < Math.PI / n && (!j || p.bank(...pt([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2])) === 1)), up = Math.min(1, pr * n - i), N = Math.max(Math.abs(C[0] - A[0]), Math.abs(C[1] - A[1]), 1), on = k => [Math.round(A[0] + (C[0] - A[0]) * k / N), Math.round(A[1] + (C[1] - A[1]) * k / N)], tour = q => { if (!wood) { const s = st.tour ? st.tour(l === 3 ? 7 : 5, h + 4, sn) : X.turret(l === 3 ? 7 : 5, h + 4, S); I.push([q[1] + 1.5, dg > 1 ? Feu.brule(s, i + mal[1], 3, sn) : s, q[0], {}]); } }, dg = mal ? Feu.degats(mal[0], i, n, an, mal[1], mal[2]) : 0;
    // le mur s'interrompt au-dessus de l'eau, et une tour garde chaque rive ; rien au-delà
    const ok = q => p.wet(...q) < 2 && (p.bank(...q) === 1 || loin && p.bank(...q) === 2);
    const next = pt(V[(i + 2) % n]), suite = () => { for (let k = 0; k < 13; k++) { const f = k / Math.max(Math.abs(next[0] - C[0]), Math.abs(next[1] - C[1]), 13); if (!ok([Math.round(C[0] + (next[0] - C[0]) * f), Math.round(C[1] + (next[1] - C[1]) * f)])) return false; } return true; };
    for (let k = 0; k <= N; k++) { if (!ok(on(k))) continue; let e = k; while (e < N && ok(on(e + 1))) e++; if (e - k > 11 || e - k === N) { const B = on(k), D = on(e); I.push([(B[1] + D[1]) / 2 + 1, P => dg ? Feu.pan(P, B, D, h, S, wood, dg, i + mal[1], sn) : (st.mur || X.rampart)(P, B, D, h, S, wood, pr >= 1 ? 1 : up * 0.98), 0, {}]); if (pr >= 1 || up >= 1) { if (k > 0) tour(B); if (e < N || !suite()) tour(D); if (k === 0) tour(A); } } k = e; }
    if (pr < 1 && up < 1) continue; const G = on(N / 2); if (gate && [-6, 0, 6].every(u => ok([G[0] + u, G[1]]))) I.push([(A[1] + C[1]) / 2 + 2, dg > 1 ? Feu.brule(st.porte ? st.porte(l, sn) : X.gate(wood, S, cap, RF, sn), i, wood ? 2 : 3, sn) : st.porte ? st.porte(l, sn) : X.gate(wood, S, cap, RF, sn), G[0], { flat: 1 }]);
  }
}
/* Le port : quai de pierre au ras de la rive, jetées, hangars et phare. Rend ce qui se dresse, à trier avec le reste de la ville.
   Sans plan (vignettes), la mer est en bas de l'image. */
function quay(P, l, st, q, sn) {
  const an = q.n ?? q.a, ux = Math.cos(an), uy = Math.sin(an), x = q.x * U, y = q.y * U, at = (o, d) => [x - uy * o * U + ux * d * U, y + ux * o * U + uy * d * U], S = ramp(st.stone), sea = q.wet ? (u, v) => q.wet(u, v) === 3 : (u, v) => v > 0, j = q.piers || [[...at(0, 0), 1.55 * U], [...at(0.78, 0), 0.95 * U], [...at(-0.78, 0), 0.95 * U]], e = q.sheds || [at(0.75, -0.6), at(-0.8, -0.6), at(1.4, 0)];
  if (l > 2) { const r = Math.ceil(1.9 * U), M = new Uint8Array((r * 2 + 1) ** 2), w = r * 2 + 1, X0 = Math.round(x), Y0 = Math.round(y); for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) M[(v + r) * w + u + r] = sea(X0 + u, Y0 + v) ? 1 : 0;
    for (let v = 4 - r; v <= r - 4; v++) for (let u = 4 - r; u <= r - 4; u++) { const k = (v + r) * w + u + r; if (Math.abs(-u * uy + v * ux) > 1.3 * U) continue; let hit = 0; if (M[k]) hit = M[k - 1] && M[k + 1] && M[k - w] && M[k + w] ? 0 : 2; else for (let b = -4; b <= 4 && !hit; b++) for (let a = -4; a <= 4; a++) if (a * a + b * b < 17 && M[k + b * w + a]) { hit = 1; break; } if (!hit) continue; const n = hash(X0 + u, Y0 + v, 5); P.set(X0 + u, Y0 + v, tone(S, hit > 1 ? 1 : n < 0.15 ? 1 : n > 0.85 ? 3 : 2)); } }
  if (j[0]) X.pier(P, j[0][0], j[0][1], ux, uy, Math.min(j[0][2], (1.1 + l * 0.15) * U), 3); for (const k of [1, 2]) if (l > k && j[k]) X.pier(P, j[k][0], j[k][1], ux, uy, j[k][2], 3);
  if (l === 1) for (const [u, v] of [[0.3, -0.4], [0.42, -0.28]]) { const [a, c] = at(u, v); if (sea(a, c) || sea(a + 3, c)) continue; P.rect(Math.round(a), Math.round(c) - 2, 3, 3, tone(ramp(WOOD), 2)); P.rect(Math.round(a), Math.round(c) - 2, 3, 1, tone(ramp(WOOD), 4)); }
  const shed = s => X.house({ st, w: 10, h: 5, rh: 6, wall: st.walls[1], roof: st.roofs[0], tex: 'planches', snow: sn, flat: st.flat === 1, s }), L = []; if (l > 1 && e[0]) L.push([shed(2), ...e[0]]); if (l > 2 && e[1]) L.push([shed(4), ...e[1]]); if (l > 2 && e[2]) L.push([st.phare ? st.phare(sn) : X.lighthouse(), ...e[2]]); return L.sort((a, b) => a[2] - b[2]);
}

/* Une route qui longe l'eau s'en écarte, une route qui la passe la prend de face. s : son tracé adouci ; mêmes points, même numérotation. */
function bend(g, r, s) {
  if (r._wy && r._wy.s === s) return r._wy.a; const n = s.length, P = r.path, w = g.w; if (n !== P.length || n < 4) return s;
  const W = shore(g), wet = (x, y) => W.at(Math.floor(x * TX), Math.floor(y * TX)), a = s.map(q => [q[0], q[1]]), X = new Uint8Array(n), R = [], C = i => [i % w + 0.5, ((i / w) | 0) + 0.5], dir = [...Array(12)].map((_, k) => [Math.cos(k * 0.5236), Math.sin(k * 0.5236)]);
  // en ville, la route suit la rue : on n'y touche pas
  const T = [r.a, r.b].map(k => g.blds[k]).filter(b => b && b.type === 'ville').map(b => [b, plan(g, b)]), F = g.blds.filter(b => b && b.type === 'fort' && b.born < r.t0 && P.some(i => Math.abs(i % w - b.x) < 5 && Math.abs((i / w | 0) - b.y) < 5)).map(b => { const o = perch(g, b); return [b.x + 0.5 + o[0] / TX, b.y + 0.5 + (o[1] + 2) / TX]; }), street = (x, y) => T.some(([b, p]) => { x = (x - b.x - 0.5) / K; y = (y - b.y - 0.5) / K; return Math.hypot(x, y) < 6.9 && p.ax.some(a => { const c = Math.cos(a), z = Math.sin(a); return x * c + y * z > 0 && Math.abs(y * c - x * z) < 0.3; }); });
  // passages de rivière : les cases d'eau du trajet, ou l'angle entre deux cases d'eau
  for (let k = 1; k < n; k++) {
    let f = k - 1, e = k; if (s.wet) { if (!s.wet[k]) continue; } else { const i = P[k], j = P[k - 1], x = i % w, y = (i / w) | 0, u = j % w, v = (j / w) | 0; if (g.riv[i]) { f = g.riv[j] ? k : k - 1; e = k + 1; } else if (x === u || y === v || g.riv[j] || !g.riv[y * w + u] || !g.riv[v * w + x]) continue; }
    const q = R[R.length - 1]; if (q && f - q[1] < 2) q[1] = e; else R.push([f, e]); } for (const q of R) q[1] = Math.min(n - 1, q[1]);
  for (const [f, e] of R) for (let k = f + 1; k < e; k++) X[k] = 1;
  // s'écarter de la rive et des châteaux déjà bâtis, sans perdre la souplesse du tracé
  for (let t = 0; t < 16; t++) for (let k = 1; k < n - 1; k++) { if (X[k]) continue; const q = a[k], [x, y] = q; if (street(x, y) && !(wet(x, y) > 1) && !dir.some(([c, z]) => wet(x + c * 0.3, y + z * 0.3) > 1)) continue; let u = 0, v = 0; for (const [c, z] of dir) for (const m of [0.3, 0.6]) if (wet(x + c * m, y + z * m) > 1) { u -= c; v -= z; } for (const [c, z] of F) { const e = Math.hypot((x - c) / 2.7, (y - z) / 2); if (e < 1) { u += (x - c || 0.1) * 9; v += (y - z) * 9; } } if (u || v) { const [cx, cy] = C(P[k]), l = Math.hypot(u, v) || 1, h = Math.hypot(cx - x, cy - y) < 1.5 ? 0.08 : 0; q[0] += u / l * 0.13 + (cx - x) * h; q[1] += v / l * 0.13 + (cy - y) * h; } if (t < 14) { const b = a[k - 1], c = a[k + 1], m = u || v ? 0.12 : 0.03; q[0] += ((b[0] + c[0]) / 2 - q[0]) * m; q[1] += ((b[1] + c[1]) / 2 - q[1]) * m; } }
  // les ponts : au plus court entre les deux rives, quitte à tourner un peu avant
  for (const [f, e] of R) { let best = null, bc = 1e9; if (!street((a[f][0] + a[e][0]) / 2, (a[f][1] + a[e][1]) / 2)) for (let i = Math.max(0, f - 3); i <= f; i++) for (let j = e; j <= Math.min(n - 1, e + 3); j++) { const [x, y] = a[i], [u, v] = a[j], l = Math.hypot(u - x, v - y), m = Math.ceil(l * 6); if (wet(x, y) > 1 || wet(u, v) > 1) continue; let c = 0; for (let k = 0; k <= m; k++) if (wet(x + (u - x) * k / m, y + (v - y) * k / m) > 1) c++; c = c / 6 + (f - i + j - e) * 0.18; if (c < bc) { bc = c; best = [i, j]; } } const [i, j] = best || [f, e], p = a[i], q = a[j]; for (let k = i + 1; k < j; k++) { const t = (k - i) / (j - i); a[k] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; } }
  r._wy = { s, a, x: R.map(([f, e]) => { const p = a[f], q = a[e]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }) }; return a;
}

/* Neige-t-il ici ? Même règle que sur la carte (render.js, « neige ») : altitude, latitude, et un peu de hasard. */
const colds = new WeakMap(); let look1 = null; const nz = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, c = a * a * (3 - 2 * a), d = b * b * (3 - 2 * b); return (h1(i, j) * (1 - c) + h1(i + 1, j) * c) * (1 - d) + (h1(i, j + 1) * (1 - c) + h1(i + 1, j + 1) * c) * d; };
const fb = (x, y) => { let a = nz(x, y); [x, y] = [(0.8 * x - 0.6 * y) * 2.07 + 3.1, (0.6 * x + 0.8 * y) * 2.07 + 3.1]; a += 0.5 * nz(x, y); [x, y] = [(0.8 * x - 0.6 * y) * 2.03 + 1.7, (0.6 * x + 0.8 * y) * 2.03 + 1.7]; return (a + 0.25 * nz(x, y)) / 1.75; };
function cold(g, b) {
  let c = colds.get(b); if (c != null) return c; const F = g.map.froid || [0, 1], I = g.map.imgs && g.map.imgs[0]; let alt = 0; if (I) { const q = look1 = look1 || document.createElement('canvas').getContext('2d', { willReadFrequently: true }); q.drawImage(I, -Math.floor((b.x + 0.5) / g.w * I.naturalWidth), -Math.floor((b.y + 0.5) / g.h * I.naturalHeight)); alt = Math.max(0, Math.min(1, (q.getImageData(0, 0, 1, 1).data[0] / 255 - 0.376) / 0.624)) ** 2; }
  let n = 0; for (const [u, v] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const x = b.x + 0.5 + u, y = b.y + 0.5 + v, k = Math.max(0, Math.min(1, (alt * 1.4 + (F[0] + F[1] * (1 - y / g.h)) * 0.62 + fb(x * 0.1, y * 0.1) * 0.4 - 0.295) / 0.47)); n += k * k * (3 - 2 * k) / 5; }
  colds.set(b, c = n > 0.4); return c;
}

/* Le milieu du pont d'une ville, en cases, s'il est bâti */
const milieu = (g, b) => { const q = b && b.type === 'ville' && b.bld.pont && plan(g, b).pont, r = q && (q.r + q.e) / 2 * K; return q ? [[b.x + 0.5 + Math.cos(q.a) * r, b.y + 0.5 + Math.sin(q.a) * r]] : []; };
/* ---------- Tuiles en mémoire, vie des rues, images de l'interface ---------- */
const Feu = root.FeodalisFeu || null, etat = (g, b) => { if (!Feu || !b.ruin && !b.sg && !(b.wear > 0.16)) return null; const E = Feu.etat(g, b); b._ch = E.k === 3 ? E.f : 0; return E; };
class Villages {
  constructor() { this.ways = 0; }
  scale(z) { return z * K; }
  radius(g, b) { return b.type !== 'ville' ? 1.7 : extent(b, plan(g, b)); }
  season(g) { return ((g.tick / R.season) | 0) % 4; }
  /* La saison telle qu'on la voit d'ici : là où la carte garde son herbe en hiver, la ville garde son automne */
  here(g, b) { const s = this.season(g); return s === 3 && !cold(g, b) ? 2 : s; }
  /* La fiche d'un lieu : l'image qu'il montre (key) et celle qu'il devrait montrer (veut). Une seule fiche par lieu, toujours la même : elle possède sa texture.
     Avec « peins », l'image P est peinte sur-le-champ ; peins = 2 : loin des yeux, on ne met pas en scène les maisons qui montent. */
  tile(...a) { const q = this.tuile(...a); let k; while (!(k = q.next()).done); return k.value; }
  *tuile(g, b, now, peins) {
    const se = this.here(g, b), T = b.type !== 'ville', feu = T ? null : etat(g, b), p = T ? null : plan(g, b), n = T ? 0 : shown(b, p), wk = b.work && b.work.k !== 'renov' ? b.work : null, pr = wk ? Math.min(1, (g.tick - wk.t0) / (wk.t1 - wk.t0)) : 0, cap = !!(b.owner && g.players[b.owner].capital === g.bAt[b.i]);
    // les échafaudages ne vont qu'aux maisons nées sous nos yeux, jamais à celles qu'on découvre en revenant
    if (p) { if (peins === 2) p.rise = []; else if (p.seen != null && now - p.look < 1500 && n > p.seen && n - p.seen < 5) { const S = new Set(p.vues); for (let i = 0; i < n; i++) if (!S.has(p.houses[i])) p.rise.push({ h: p.houses[i], t: now }); } if (p.seen !== n) p.vues = p.houses.slice(0, n); p.seen = n; p.look = now; p.rise = p.rise.filter(q => now - q.t < 3600); }
    const e = b._px || (b._px = { key: '', tex: null }); e.veut = T ? `${b.lvl}|${se === 3}|${wk ? 1 : 0}` : `${n}|${Object.values(b.bld).join('')}|${se}|${cap}|${g.tier({ pop: b.vp })}|${wk ? wk.k + (pr * 5 | 0) : ''}|${p.rise.map(q => p.houses.indexOf(q.h)).join()}|${p.n1}|${loin(b, p).length}${feu ? '|' + feu.key : ''}`; if (!peins) return e; const veut = e.veut;
    let P; if (T) { const lv = Math.max(1, b.lvl); P = X.castle(lv, b.cul, se === 3 && !STYLE[b.cul].isl); if (wk) P.put(X.atlas.art.ech1, 0, 4, { a: 0.95 }); const q = perch(g, b); P.ox -= q[0]; P.oy -= q[1]; } else P = yield* peindre(g, b, p, se, { cap, feu, rise: p.rise.map(q => p.houses.indexOf(q.h)), work: wk ? { k: wk.k, l: Math.min(3, b.bld[wk.k] + 1), pr: ((pr * 5 | 0) + 0.5) / 5 } : null });
    e.key = veut; e.se = se; e.P = P; e.walk = P.walk; return e;
  }
  /* Tracé adouci d'une route, qui rejoint une rue de chaque ville où elle passe. Il ne dépend que du chemin et des villes nées avant elle : il ne bouge plus, même après une reprise.
     s.wet[k] : le pas de k - 1 à k passe l'eau ; s.arms : ses entrées en ville. */
  smooth(g, r) {
    if (r.sm) return r.sm; const P = r.path, w = g.w; let a = P.map(i => [i % w + 0.5, ((i / w) | 0) + 0.5]); const e = a.length - 1;
    for (let n = 0; n < 4; n++) a = a.map((t, k) => { if (!k || k === e) return t; const [p, q, u, v] = [a[Math.max(0, k - 2)], a[k - 1], a[k + 1], a[Math.min(e, k + 2)]]; return [(p[0] + 2 * q[0] + 2 * t[0] + 2 * u[0] + v[0]) / 8, (p[1] + 2 * q[1] + 2 * t[1] + 2 * u[1] + v[1]) / 8]; });
    // l'adouci coupe parfois un cap : on ramène ces points vers leur case, qui est à terre
    for (let n = 0; n < 5; n++) { const deep = k => { for (let f = 0.125; f < 1; f += 0.25) { const p = a[k - 1], q = a[k], i = Math.floor(p[1] + (q[1] - p[1]) * f) * w + Math.floor(p[0] + (q[0] - p[0]) * f); if (g.ter[i] < 2 && !g.riv[i]) return 1; } return 0; }, D = a.map((q, k) => k && deep(k)); if (!D.includes(1)) break; a = a.map((q, k) => D[k] || D[k + 1] ? n > 2 ? [P[k] % w + 0.5, ((P[k] / w) | 0) + 0.5] : [(q[0] + P[k] % w + 0.5) / 2, (q[1] + ((P[k] / w) | 0) + 0.5) / 2] : q); }
    const raw = a, wade = s => { s.wet = s.map(([u, v], k) => { if (!k) return 0; const [x, y] = s[k - 1]; for (let f = 0; f <= 1; f += 0.2) if (bed(g, x + (u - x) * f, y + (v - y) * f) < 0.6) return 1; return 0; }); return s; }; a = wade(raw).slice(); a.arms = [];
    if (e < 10) return r.sm = wade(a); const V = [], kin = []; for (const q of g.roads) { if (q === r) break; kin.push(q); }
    g.blds.forEach((b, k) => { if (!b || b.type !== 'ville') return; if (k === r.a || k === r.b) return V.push([b, P[0] === b.i ? 0 : e]); if (b.born > r.t0) return; let m = -1, bd = FAR * FAR; for (let i = 8; i < e - 7; i++) { const x = P[i] % w - b.x, y = ((P[i] / w) | 0) - b.y, d = x * x + y * y; if (d < bd || d === bd && m >= 0 && P[i] < P[m]) { bd = d; m = i; } } if (m < 0) return;
      // elle traverse la ville : autant de points avant la place qu'après
      const Z = reachOf(g, b), far = i => Math.hypot(P[i] % w - b.x, ((P[i] / w) | 0) - b.y) >= Z; let i = m, j = m; while (i > 0 && !far(i)) i--; while (j < e && !far(j)) j++; m = P[(i + j) >> 1] < P[(i + j + 1) >> 1] ? (i + j) >> 1 : (i + j + 1) >> 1; V.push([b, m]); });
    V.sort((p, q) => p[1] - q[1]); V.forEach(([b, m], j) => { const p = plan(g, b), K1 = kin.filter(q => this.smooth(g, q).arms.some(A => A.b === b)), lo = j ? Math.floor((V[j - 1][1] + m) / 2) + 1 : 0, hi = j < V.length - 1 ? Math.ceil((V[j + 1][1] + m) / 2) - 1 : e, L = []; if (m) L.push(join(g, b, p, raw, P, m, -1, lo, K1)); if (m < e) L.push(join(g, b, p, raw, P, m, 1, hi, K1)); if (L.includes(null)) return;
      for (const [J, T, N] of L) { lay(a, m, J, T); (N || []).forEach((q, j) => a[J + Math.sign(J - m) * (j + 1)] = q); a.arms.push({ b, m, J }); } }); return r.sm = wade(a);
  }
  /* Le tracé qu'on dessine. Quelques routes par image, pour ne jamais saccader. */
  way(g, r) { const s = this.smooth(g, r); if (r._wy && r._wy.s === s) return r._wy.a; if (this.ways <= 0) return s; this.ways--; return bend(g, r, s); }
  /* Écart entre la case d'un château et l'endroit où il se dresse, en cases */
  perch(g, b) { return b.type === 'fort' ? perch(g, b).map(v => v / TX) : [0, 0]; }
  /* Le camp d'une ville, s'il est bâti : les étiquettes l'évitent */
  camp(g, b) { return b.type === 'ville' && b.bld.camp ? plan(g, b).camp : null; }
  /* Pied du chantier en cours, en unités de plan depuis le centre : c'est là que se lit son avancement */
  yard(g, b) {
    if (b.type !== 'ville' || b.work.k === 'renov') return [0, 1.35]; const p = plan(g, b), k = b.work.k, l = Math.min(3, b.bld[k] + 1), q = p.quay; if (k !== 'camp' && p.lot[k]) return p.lot[k];
    if (k === 'camp') return [p.camp[0], p.camp[1] + 0.4]; if (k === 'murailles') return [0, WALL[l]]; if (k === 'pont' && p.pont) { const r = (p.pont.r + p.pont.e) / 2; return [Math.cos(p.pont.a) * r, Math.sin(p.pont.a) * r + 0.35]; } if (k === 'port') return q ? [q.x, q.y + 0.3] : [0, 1]; const f = farm(p, l, b.bld.murailles), e = f[nField(l - 1)] || f[0]; return e ? [e.x, e.y + e.h] : [0, 1];
  }
  /* Repère qui change quand une des deux villes bâtit ou perd son pont */
  decks(g, r) { const f = k => g.blds[k] && g.blds[k].bld && g.blds[k].bld.pont ? 1 : 0; return f(r.a) * 2 + f(r.b); }
  /* Les ponts d'une route, de rive à rive. S'il y en a déjà un dans la ville au même endroit, on emprunte le sien. */
  spans(g, r) {
    const s = this.way(g, r), W = shore(g), wet = (x, y) => W.at(Math.floor(x * TX), Math.floor(y * TX)) > 1, L = [], S = []; let on = null, l = 0, dry = 9;
    for (let k = 1; k < s.length; k++) { const [x, y] = s[k - 1], [u, v] = s[k], d = Math.hypot(u - x, v - y), m = Math.max(1, Math.ceil(d * TX)); for (let i = 0; i < m; i++) { const q = [x + (u - x) * i / m, y + (v - y) * i / m, k]; l += d / m; if (wet(q[0], q[1])) { if (!on) { if (L.length && dry < 0.5) on = L.pop(); else on = []; } on.push(q); dry = 0; } else { dry += d / m; if (on) { L.push(on); on = null; } } } } if (on) L.push(on);
    const own = [r.a, r.b].flatMap(k => milieu(g, g.blds[k]));
    const cut = Q => { const p = Q[0], q = Q[Q.length - 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let far = 0, m = 0; Q.forEach((t, i) => { const e = Math.abs((t[0] - p[0]) * (q[1] - p[1]) - (t[1] - p[1]) * (q[0] - p[0])) / d; if (e > far) { far = e; m = i; } }); if (far > 0.3 && m > 3 && m < Q.length - 4) { cut(Q.slice(0, m + 1)); cut(Q.slice(m)); return; } S.push({ k: q[2], x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, a: Math.atan2(q[1] - p[1], q[0] - p[0]), l: d + 0.62 }); };
    for (const Q of L) { if (Q.length < 5) continue; const m = Q[Q.length >> 1]; if (own.some(q => Math.hypot(q[0] - m[0], q[1] - m[1]) < 1.7)) continue; cut(Q); } return S;
  }
  /* Ce qui bouge dans une ville : bannières, fumées, passants, soldats, moutons, ailes, barques */
  life(g, rd, b, now, ui) {
    const z = rd.cam.z, T = now / 1000, still = ui.still, col = b.owner ? rd.colors[b.owner] : [150, 140, 124], cx = b.x + 0.5, cy = b.y + 0.5, F = (f, s = 0) => still ? 0 : (T * f + s) % 4 | 0; const put = (n, x, y, o) => rd.put(n, cx + x * K, cy + y * K, o), px = v => v / U;
    if (b.type !== 'ville') { const o = perch(g, b); if (b.lvl) put('etendard' + F(5), px(o[0]), px((STYLE[b.cul].mats || (STYLE[b.cul].isl ? [0, -20, -23, -28] : [0, -20, -30, -38]))[b.lvl] + o[1]), { col }); return; }
    const p = plan(g, b), L = b.bld, cap = b.owner && g.players[b.owner].capital === g.bAt[b.i], n = shown(b, p), [dx, dy] = p.lot.donjon, st = STYLE[b.cul], F0 = farm(p, L.ferme, L.murailles), E = etat(g, b), ruine = E ? E.k : 0;
    if (cap) put('etendard' + F(5), dx, dy - px(st.mat || (st.isl || st.byz ? 28 : 35)), { col }); else if (b.owner) put('etendard' + F(5, 1), dx + 0.17, dy - 0.15, { col }); if (L.camp) put('fanion' + F(5, 2), p.camp[0] - 1.1, p.camp[1] - 0.6, { col });
    const puff = (x, y, k, s) => { if (still) return; for (let i = 0; i < 3; i++) { const t = (T * 0.3 + i / 3 + s) % 1; put(k + (t * 4 | 0), x + t * 0.35, y - t * 1.1, { a: 0.9 * (1 - t * t) }); } };
    if (ruine) Feu.vie(E, b, p, n, place, put, T, still, z > 6.4); else if (b.owner && (g.tick - b.sack < 160 || b.siege > 1)) for (let i = 0; i < (E ? 1 + E.sap : 4); i++) { const h = p.houses[i * 2 + 1]; if (!h || i * 2 + 1 >= n) continue; put('feu' + (still ? 0 : (T * 9 + i) % 3 | 0), h.x, h.y - 0.35); puff(h.x, h.y - 0.8, 'suie', i * 0.23); }
    if (L.ferme > 2 && !st.art && !ruine) { const f = F0[1]; if (f) put('aile' + (still ? 0 : (T * 5) % 3 | 0), f.x, f.y - px(13)); } if (z < 7) return;
    if (L.forge && !ruine) puff(p.lot.forge[0] + px(3), p.lot.forge[1] - px(19), 'suie', 0.1); for (let i = 2; i < n; i += 9) { const h = p.houses[i]; if (ruine && Feu.maison(E, place(h, b)) % 4) continue; puff(h.x + 0.15, h.y - 0.85, 'fumee', i * 0.37 % 1); }
    // passants : ils suivent les rues
    const walk = b._px && b._px.walk, w = Math.min(24, 3 + (b.pop / (ruine === 2 ? 700 : 300) | 0)), rad = extent(b, p) - 0.5, fuit = ruine === 1 && !still; for (let i = 0; i < w; i++) { const a = p.ax[i % p.ax.length], q = rng(b.seed + i * 77), sp = 0.012 + q() * 0.02, ph = q() * 2, t = fuit ? (T * (sp * 5 + 0.08) + ph) % 1 : still ? ph % 1 : (T * sp + ph) % 2, u = t > 1 ? 2 - t : t, r = 0.35 + u * (rad - 0.35), o = (q() - 0.5) * 0.2, x = Math.cos(a) * r - Math.sin(a) * o, y = Math.sin(a) * r + Math.cos(a) * o + 0.05; if (walk && walk[i % p.ax.length] && walk[i % p.ax.length][r * U | 0]) put('gens' + i % 6 + (still ? 0 : (T * (fuit ? 12 : 5) + i) % 2 | 0), x, y, { flip: (t > 1) !== (Math.cos(a) < 0), a: fuit ? Math.min(1, (1 - t) * 6) : 1 }); }
    if (L.camp) for (let i = 0; i < 1 + L.camp * 2; i++) put('s' + (i % 3) + (still ? 1 : (T * 1.6 + i * 1.3) % 4 | 0), p.camp[0] - 0.8 + (i % 4) * 0.42, p.camp[1] + 0.02 + (i / 4 | 0) * 0.3, { col });
    if (L.ferme > 1 && F0[2] && !ruine) for (let i = 0; i < 6; i++) { const f = F0[2], q = rng(b.seed + i), s = still ? 0 : Math.sin(T * 0.13 + i * 3); put('mouton', f.x + (q() - 0.5) * f.w * 1.5 + s * 0.12, f.y + (q() - 0.5) * f.h * 1.3, { flip: s > 0 }); }
    if (L.port && p.quay && !ruine) p.quay.berths.slice(0, L.port).forEach((q, i) => put('cogue' + (st.nef || '') + (still ? 0 : (T * 1.5 + i) % 2 | 0), px(q[0]), px(q[1]), { flip: i % 2 }));
  }
  /* Prairie, sable ou neige sous les images de l'interface */
  meadow(P, se, cul, sea) {
    const isl = STYLE[cul].isl, G = ramp(STYLE[cul].vert ? [[136, 164, 78], [122, 154, 72], [142, 160, 78], [150, 162, 84]][se] : isl ? [[206, 184, 122], [216, 188, 124], [206, 176, 116], [198, 178, 130]][se] : [[142, 168, 82], [160, 172, 86], [184, 156, 88], [216, 220, 220]][se]), pale = mix(G[2], G[3], 0.5), herbe = mix(G[2], G[1], 0.55), E = ramp([62, 124, 146]), fleur = se < 1 ? [250, 236, 190] : null;
    for (let y = -P.oy; y < P.h - P.oy; y++) for (let x = -P.ox; x < P.w - P.ox; x++) { const n = hash(x, y, 3), s = soft(x / 9 + 50, y / 9 + 50, 4), w = sea && sea(x, y); if (w) { P.set(x, y, w > 1 ? tone(ramp([214, 198, 148]), 2) : hash(x >> 2, y, 6) < 0.07 ? mix(E[2], E[3], 0.6) : s > 0.6 ? E[2] : mix(E[2], E[1], 0.35)); continue; } P.set(x, y, s > 0.62 ? pale : G[2]); if (hash(x, y - 1, 3) < 0.014 || n < 0.014 || hash(x - 1, y - 1, 3) < 0.014) P.set(x, y, herbe); else if (fleur && !isl && n > 0.995) P.set(x, y, fleur); }
  }
  /* Un tableau de pixels sur un canevas, agrandi sans flou */
  show(cv, P, w, h, k, col) { const d = 2, c = cv.getContext('2d'); cv.width = w * d; cv.height = h * d; c.imageSmoothingEnabled = false; const s = P.canvas(col); c.drawImage(s, Math.round(w * d / 2 - P.ox * k * d), Math.round(h * d / 2 - P.oy * k * d), P.w * k * d, P.h * k * d); return cv; }
  portrait(cv, g, b, w, h) {
    const p = plan(g, b), se = this.here(g, b), e = extent(b, p), k = Math.max(1, Math.min(3, Math.floor(h / (e * 1.45 * U)))), W = Math.ceil(w / k / 2) + 2, H = Math.ceil(h / k / 2) + 2, S = new Pix(W * 2, H * 2, W, H), sh = shore(g), sea = (x, y) => [0, 2, 1, 1][sh.at(b.x * TX + 6 + x, b.y * TX + 6 + y)];
    this.meadow(S, se, b.cul, sea); const cap = !!(b.owner && g.players[b.owner].capital === g.bAt[b.i]), wk = b.work && b.work.k !== 'renov' ? b.work : null, E = etat(g, b), V = paint(g, b, p, se, { cap, feu: E, core: k > 1 && e < 5 ? 0 : 0, work: wk ? { k: wk.k, l: Math.min(3, b.bld[wk.k] + 1), pr: 0.5 } : null, still: 1 }), st = STYLE[b.cul], libre = (x, y) => [[-5, 0], [0, 0], [5, 0], [0, -7]].every(([i, j]) => !V.full(Math.round(x) + i, Math.round(y) + j) && !sea(x + i | 0, y + j | 0));
    // un bois clair tout autour, sans jamais mordre sur la ville
    const q = rng(b.seed + 5), L = []; for (let i = 0; i < 90; i++) { const x = (q() * 2 - 1) * W, y = (q() * 2 - 1) * H, s = (q() * 99) | 0, r = 3 + (q() * 2 | 0); if (Math.hypot(x, y) > (e + 0.5) * U && libre(x, y)) L.push([y, X.tree(r, st.isl && se === 3 ? 0 : se, s, st.trees[s & 3]), x]); } L.sort((a, c) => a[0] - c[0]); for (const [y, s, x] of L) S.put(s, x, y);
    S.put(V, 0, 0); if (b.owner) S.put(X.atlas.art.etendard0, p.lot.donjon[0] * U + (cap ? 0 : 3), p.lot.donjon[1] * U - (cap ? st.mat || (st.isl || st.byz ? 28 : 35) : 2), { col: this.dye || [178, 52, 42] }); this.toile = E && E.k ? { S, E, b, p, n: shown(b, p), k, w, h, cv, d: S.d.slice() } : null; if (this.toile) Feu.portrait(S, E, b, p, this.toile.n, place, 0, 1); return this.show(cv, S, w, h, k);
  }
  /* Le portrait d'une ville en feu ou en ruine bouge : on repart de l'image nue et l'on repeint flammes et fumées */
  braises(cv, T) { const q = this.toile; if (!q || q.cv !== cv) return; q.S.d.set(q.d); Feu.portrait(q.S, q.E, q.b, q.p, q.n, place, T); this.show(cv, q.S, q.w, q.h, q.k); }
  /* Vignette d'un bâtiment, au niveau l */
  thumb(k, l, cul, w, h) {
    const cv = document.createElement('canvas'), st = STYLE[cul]; l = Math.max(1, l); const P = new Pix(240, 160, 120, 100), W = 120, base = 3; let seul = 1;
    if (k === 'fort') { P.put(X.castle(l, cul, 0), 0, 0); seul = 0; } else if (k === 'ferme') { [[-10, -5], [10, -7], [3, 7]].forEach(([x, y], i) => (st.champ || X.field)(P, { x, y, w: 10, h: 5.5, a: -0.12, t: i, n: 4 }, 1, 0)); P.put(X.prop('meule'), 17, 8); if (l > 1) P.put(BUILD.grange(1, st, 0), -10, 4); if (l > 2) { P.put(BUILD.moulin(1, st, 0), 10, 3); if (!st.art) P.put(X.atlas.art.aile1, 10, -10); } seul = 0; }
    else if (k === 'pont') { for (const [s, x, y] of pont(P, { x0: -14, y0: 0, x1: 14, y1: 0, wet: x => Math.abs(x) < 15, s: 9 }, l, st, 0)) P.put(s, x, y); seul = 0; }
    else if (k === 'port') { for (const q of quay(P, l, st, { x: -0.1, y: 0, a: Math.PI / 2 }, 0)) P.put(...q); P.put(X.atlas.art['cogue' + (st.nef || '') + 0], l === 1 ? 10 : 6, 13); } else if (k === 'murailles') { const S = l === 1 ? ramp(WOOD) : ramp(mix(st.stone, [158, 152, 144], 0.25)), hh = l === 1 ? 5 : l === 3 ? 9 : 7; (st.mur || X.rampart)(P, [-W, base - 3], [W, base - 3], hh, S, l === 1); P.put(st.porte ? st.porte(l, 0) : X.gate(l === 1, S, l === 3 && !st.isl ? 'pyr' : 'cren', ramp(st.byz ? st.roofs[0] : st.church), 0), 0, base - 2); if (l > 1) for (const x of [-15, 15]) P.put(st.tour ? st.tour(l === 3 ? 7 : 5, hh + 4, 0) : X.turret(l === 3 ? 7 : 5, hh + 4, S), x, base - 1); }
    else if (k === 'ville' || k === 'ruine') { const q = rng(4), feu = k === 'ruine' && Feu; [[-14, -9], [1, -13], [14, -8], [-9, 0], [10, 1], [-17, 7], [-1, 11], [16, 11]].forEach(([x, y], i) => { const s = X.dwelling({ w: 0.45 + q() * 0.17, o: i % 2, a: q(), c: q(), f: i % 3 ? 0.9 : 0.1 }, i === 1 || i === 4 || i === 6, st, 0, i * 5 + 1); P.put(feu ? Feu.brule(s, i * 3 + 1, i === 1 || i === 4 ? 1 : 2, 0) : s, x, y + 5); }); if (feu) for (const [n, x, y] of [['flamme1', 1, -9], ['flamme3', 11, 5], ['noire1', 3, -18], ['noire3', 6, -23], ['noire2', 13, -5]]) P.put(X.atlas.art[n], x, y); P.put(X.prop('puits'), 0, 4); P.put(X.tree(3, 1, 2, st.trees[0]), -21, 0); P.put(X.tree(3, 1, 1, st.trees[1]), 23, 4); seul = 0; } else { P.put(BUILD[k](l, st, 0), 0, 0); seul = k !== 'camp' && k !== 'marche'; }
    // on cadre au plus juste sur ce qui est dessiné, puis on pose le tout sur l'herbe avec son ombre
    const B = k === 'port' ? { l: -22, r: 22, t: -27, b: 24 } : k === 'pont' ? { l: -20, r: 20, t: l > 2 ? -22 : -16, b: 15 } : k === 'murailles' ? { l: -20, r: 21, t: l === 3 && !st.isl ? -23 : -19, b: 6 } : k === 'ville' || k === 'ruine' ? { l: -21, r: 22, t: -24, b: 17 } : body(P), f = Math.max(0.5, Math.min(4, Math.floor(Math.min(w * 0.96 / (B.r - B.l + 3), h * 0.94 / (B.b - B.t + 3)) * 2 + 0.3) / 2)), S = new Pix(2 * Math.ceil(w / f / 2) + 2, 2 * Math.ceil(h / f / 2) + 2, Math.ceil(w / f / 2) + 1, Math.ceil(h / f / 2) + 1), x0 = -Math.round((B.l + B.r) / 2), y0 = -Math.round((B.t + B.b) / 2);
    this.meadow(S, 1, cul, k === 'port' ? (x, y) => y - y0 > -2 ? y - y0 > 0 ? 1 : 2 : 0 : k === 'pont' ? (x, y) => { const d = Math.abs(x - x0) - hash(y >> 2, 3, 8) * 1.6; return d < 13 ? 1 : d < 15 ? 2 : 0; } : null); if (seul && k !== 'port') { const D = new Set(); for (let y = -P.oy; y < 0; y++) for (let x = -W; x < W; x++) if (P.full(x, y)) D.add(Math.round(y * -0.2) * 999 + x + Math.round(y * -0.5)); for (const v of D) { const y = Math.round(v / 999), x = v - y * 999; S.set(x + x0, y + y0 + (k === 'murailles' ? 1 : 0), [30, 22, 44], 92); } }
    S.put(P, x0, y0); return this.show(cv, S, w, h, f);
  }
  /* Ce qu'on va bâtir, posé sur la carte à sa vraie taille : un canevas d'un pixel par pixel de terrain */
  ghost(type, cul) { const P = new Pix(80, 80, 40, 46); if (type === 'fort') P.put(X.castle(1, cul, 0), 0, 0); else { const st = STYLE[cul]; P.put(X.tree(3, 1, 1, st.trees[0]), -19, -7); [[-10, -8], [6, -11], [13, 0], [-13, 5], [2, 12]].forEach(([x, y], i) => P.put(X.dwelling({ w: 0.5, o: i % 2, a: i / 5, c: i / 5, f: 0.9 }, 0, st, 0, i), x, y)); P.put(X.prop('puits'), 0, 1); P.put(X.tree(3, 1, 2, st.trees[1]), 15, 11); } return { cv: P.canvas(), ox: 40, oy: 46 }; }
}
root.FeodalisVillages = { Villages, pont, milieu, shore, moat, plan, paint, extent, housesFor, shown, bed, BANK, STYLE, K, U, rgb };
})(self);
