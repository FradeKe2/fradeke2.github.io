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
const vue = b => b.vp = Math.max(b.pop, Math.min(b.vp || 0, b.pop * 1.12));
const shown = (b, p) => Math.min(housesFor(vue(b)), p.houses.length);
/* Maisons cossues parmi n : la part monte avec la ville, sans à-coup */
const RICH = [[0, 0], [8, 0], [16, 1], [31, 9], [55, 31], [85, 68], [118, 110]], curve = (T, v) => { let i = 1; while (i < T.length - 1 && v > T[i][0]) i++; const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * Math.max(0, Math.min(1, (v - a) / (c - a))); };
/* Distance au milieu de la rivière la plus proche, en cases ; juste jusqu'à une case et demie, 9 au-delà. L'eau dessinée s'étend à BANK de part et d'autre. */
const BANK = 0.85;
const LINK = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
function bed(g, X1, Y1) {
  const u = Math.floor(X1), v = Math.floor(Y1), w = g.w; let m = 9; if (!g.bank[v * w + u] && !g.riv[v * w + u]) return m;
  for (let y = v - 1; y <= v + 1; y++) for (let x = u - 1; x <= u + 1; x++) { const i = y * w + x; if (x < 1 || y < 1 || x >= w - 1 || y >= g.h - 1 || !g.riv[i]) continue; const p = X1 - x - 0.5, q = Y1 - y - 0.5; m = Math.min(m, Math.hypot(p, q));
    for (const [dx, dy] of LINK) if (g.riv[i + dx + dy * w] && (dx * dy === 0 || !g.riv[i + dx] && !g.riv[i + dy * w])) { const t = Math.max(0, Math.min(1, (p * dx + q * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(p - dx * t, q - dy * t)); } }
  return m;
}
/* Quatre ou cinq rues bien réparties, tournées vers la terre ferme. Le quai, s'il y en a un, tient la dernière place. */
function streets(r, quay, sea, wet) {
  const n = 4 + (r() * 2 | 0), a0 = quay ? quay.a : r() * 6.28, ax = quay ? [quay.a] : [], gap = a => Math.min(9, ...ax.map(z => turn(z, a)));
  // jusqu'où va une rue avant la mer ; longer la rivière ne compte pas, la passer coûte un peu
  const reach = a => { const c = Math.cos(a), z = Math.sin(a); let t = 0.5, on = 0, w = 0; for (; t < 7; t += 0.1) { if (sea(c * t, z * t)) break; if (wet(c * t, z * t, 0)) { w += 0.1; on += 0.1; if (on > 2.7) return t - on - 0.6; } else on = 0; } return t - Math.min(1.5, w * 0.8); };
  for (let i = quay ? 1 : 0; i < n; i++) { const a = a0 + i * 6.283 / n + (r() - 0.5) * 0.36; let best = null, bs = 2.4; for (let k = -6; k <= 6; k++) { const z = a + k * 0.09, s = reach(z) - Math.abs(k) * 0.14; if (s > bs && gap(z) > 0.8) { bs = s; best = z; } } if (best != null) ax.push(best); }
  // sur une côte ou dans un méandre, on comble les plus grands vides
  while (ax.length < 5) { let best = null, bs = 0; for (let k = 0; k < 48; k++) { const z = a0 + k * 0.1309, q = gap(z), f = reach(z), s = Math.min(5, f) * 0.4 + Math.min(1.6, q); if (f > 2 && q > (ax.length < 4 ? 0.8 : 1.15) && s > bs) { bs = s; best = z; } } if (best == null) break; ax.push(best); }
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
/* Choisir son départ recrée la partie à chaque clic : une ville déjà vue, au même endroit, retrouve son plan sans le recalculer */
const memo = new Map();
function plan(g, b) {
  let p = plans.get(b); if (p) return p; const key = [g.map.key, g.w, b.i, b.seed, b.dock, ...g.blds.filter(t => t && t.type === 'fort' && t.born < b.born && Math.hypot(t.x - b.x, t.y - b.y) < 15).map(t => t.i + ':' + t.born)].join('|');
  if ((p = memo.get(key)) && p.map === g.map) { p = Object.assign({}, p, { seen: null, look: 0, rise: [], decks: null, dv: 0 }); plans.set(b, p); return p; } if (memo.size > 400) memo.clear(); const r = rng(b.seed), land = (x, y) => { const u = Math.floor(b.x + 0.5 + x * K), v = Math.floor(b.y + 0.5 + y * K); if (u < 0 || v < 0 || u >= g.w || v >= g.h) return false; const i = v * g.w + u; return g.ter[i] >= 2; };
  const river = []; for (let v = -12; v <= 12; v++) for (let u = -12; u <= 12; u++) { const x = b.x + u, y = b.y + v, i = y * g.w + x; if (x < 1 || y < 1 || x >= g.w - 1 || y >= g.h - 1 || !g.riv[i]) continue; let n = 0; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (g.riv[i + dx + dy * g.w] && (dx * dy === 0 || !g.riv[i + dx] && !g.riv[i + dy * g.w])) { river.push([u / K, v / K, (u + dx) / K, (v + dy) / K]); n++; } if (!n) river.push([u / K, v / K, u / K + 0.01, v / K]); }
  const wet = (x, y, m) => river.length > 0 && bed(g, b.x + 0.5 + x * K, b.y + 0.5 + y * K) < BANK + m * K;
  let quay = null; if (b.dock >= 0) { const dx = (b.dock % g.w - b.x) / K, dy = (((b.dock / g.w) | 0) - b.y) / K, d = Math.hypot(dx, dy) || 1; let t = 0; while (t < d && land(dx / d * t, dy / d * t)) t += 0.15; quay = { x: dx / d * t, y: dy / d * t, a: Math.atan2(dy, dx) }; }
  const ax = streets(r, quay, (x, y) => { const i = Math.floor(b.y + 0.5 + y * K) * g.w + Math.floor(b.x + 0.5 + x * K); return !(g.ter[i] >= 2 || g.riv[i]); }, wet);
  // parcelles réservées
  const [lot, res] = lots(ax, land, wet), used = [], hit = (x, y, m) => res.some(q => x > q[0] - m && x < q[1] + m && y > q[2] - m * 0.4 && y < q[3] + m);
  const near = (x, y, d) => used.some(u => Math.abs(u[0] - x) < d && Math.abs(u[1] - y) < d * 0.82), offRoad = (x, y) => Math.min(...ax.map(a => { const t = x * Math.cos(a) + y * Math.sin(a); return t < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); }));
  // camp et champs, hors les murs, à l'écart des routes
  const wide = (x, y, w, h) => !wet(x, y - h * 0.5, w * 0.7) && !wet(x - w * 0.6, y, 0.3) && !wet(x + w * 0.6, y, 0.3) && land(x, y) && land(x - w, y - h) && land(x + w, y - h) && land(x - w, y + h * 0.5) && land(x + w, y + h * 0.5); let camp = null; for (let i = 0; i < 40 && !camp; i++) { const a = r() * 6.28, d = 5.5 + (i > 20 ? r() * 1.4 : r() * 0.5), x = Math.cos(a) * d, y = Math.sin(a) * d; if (wide(x, y - 0.2, 1, 0.7) && offRoad(x, y) > 1.2) camp = [x, y]; } if (!camp) camp = [r() < 0.5 ? 5.2 : -5.2, 0.6];
  const fields = []; for (let i = 0; i < 260 && fields.length < 11; i++) { const d = 3.5 + Math.sqrt(r()) * 3.9, a = r() * 6.28, x = Math.cos(a) * d, y = Math.sin(a) * d, w = 0.85 + r() * 0.5, h = 0.55 + r() * 0.35; if (!wide(x, y, w, h) || offRoad(x, y) < h + 0.35 || Math.hypot(x - camp[0], y - camp[1]) < 2.3 || fields.some(f => Math.hypot((f.x - x), (f.y - y) * 1.25) < 1.95)) continue; const na = ax.slice().sort((p, q) => Math.abs(Math.sin(p - a)) - Math.abs(Math.sin(q - a)))[0]; fields.push({ x, y, w, h, a: Math.atan(Math.tan(na)) * 0.55 + (r() - 0.5) * 0.3, t: (r() * 4) | 0, n: 4 + (r() * 4 | 0) }); } fields.sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
  // maisons : le long des rues d'abord, puis en anneaux
  const cand = []; for (const a of ax) for (let t = 1.05; t < 7; t += 0.5) for (const s of [-1, 1]) cand.push([Math.cos(a) * t - Math.sin(a) * s * 0.5, Math.sin(a) * t + Math.cos(a) * s * 0.46 + 0.1, -0.55]); for (let d = 0.95; d < 6.7; d += 0.5) { const n = Math.round(6.28 * d / 0.58); for (let i = 0; i < n; i++) { const a = 6.28 * (i + (r() - 0.5) * 0.3) / n; cand.push([Math.cos(a) * d + (r() - 0.5) * 0.12, Math.sin(a) * d * 0.94 + (r() - 0.5) * 0.12, 0]); } }
  cand.forEach(q => { q[3] = Math.hypot(q[0], q[1]) + q[2] + r() * 0.55; }); cand.sort((p, q) => p[3] - q[3]); const houses = [], ring = (d, w) => Math.abs(d - w) < 0.36;
  for (const [x, y] of cand) { const d = Math.hypot(x, y); if (houses.length >= 150) break; if (!land(x, y) || !land(x, y - 0.3) || wet(x, y - 0.12, 0.2) || hit(x, y, 0.22) || near(x, y, 0.58) || ring(d, WALL[2]) || ring(d, WALL[3]) || offRoad(x, y) < 0.3) continue; if (d > 3.3 && fields.slice(0, 8).some(f => d > 4.6 && Math.abs(f.x - x) < f.w + 0.25 && Math.abs(f.y - y) < f.h + 0.25)) continue; if (Math.hypot(x - camp[0], y - camp[1]) < 1.5) continue; used.push([x, y]); houses.push({ x, y, w: 0.45 + r() * 0.17, d: 0.42 + r() * 0.15, h: 0.22 + r() * 0.08, o: r() < 0.5 ? 1 : 0, a: r(), c: r(), f: r(), s: b.seed + houses.length * 7 }); }
  const enc = [0, 1, 2, 3].map(l => { if (!l) return null; const R0 = WALL[l], n = l === 3 ? 16 : 11, v = []; for (let i = 0; i < n; i++) { const a = 6.283 * (i + 0.5) / n, d = R0 * (1 + (r() - 0.5) * 0.06), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.95; v.push([x, y, land(x, y) && land(x * 0.93, y * 0.93)]); } return v; });
  const trees = []; for (let i = 0; i < 60 && trees.length < 16; i++) { const a = r() * 6.28, d = 1.3 + r() * 5, x = Math.cos(a) * d, y = Math.sin(a) * d; if (land(x, y) && !wet(x, y, 0.1) && !near(x, y, 0.45) && !hit(x, y, 0) && offRoad(x, y) > 0.35 && !fields.some(f => Math.abs(f.x - x) < f.w && Math.abs(f.y - y) < f.h)) trees.push([x, y, 0.13 + r() * 0.08]); }
  lot.camp = camp; p = { river, ax, lot, houses, fields, camp, enc, trees, quay, land, seen: null, look: 0, rise: [], cv: null }; plans.set(b, p); ashore(g, b, p); clear(p); p.houses.length = Math.min(118, p.houses.length); p.map = g.map; memo.set(key, p); return p;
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
  // ce que coûtent l'eau, les champs et le camp le long d'une courbe ; infini si c'est la mer
  const soak = T => { let c = 0, on = 0; for (let i = 1; i < T.length; i++) { const [x0, y0] = T[i - 1], [x1, y1] = T[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25); for (let k = 1; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; const j = Math.floor(y) * g.w + Math.floor(x); if (!(g.ter[j] >= 2 || g.riv[j])) return Infinity; if (bed(g, x, y) < BANK) { c += on ? 0.3 : 3; on = 1; } else { on = 0; const u = (x - cx) / K, v = (y - cy) / K; if (p.fields.some(f => Math.abs(f.x - u) < f.w && Math.abs(f.y - v) < f.h + 0.1) || Math.hypot(p.camp[0] - u, p.camp[1] - v) < 1.2) c += 0.35; } } } return c; };
  const J0 = out(Z); let ford = -1; for (let k = m; k !== J0; k += d) if (s.wet[d > 0 ? k + 1 : k]) ford = k + d; // dernier passage d'eau du chemin
  // une route plus ancienne passe déjà par là : on s'y raccorde au premier point commun
  const slim = (T, n) => { let l = 0; for (let i = 1; i < T.length; i++) l += Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]); return l < n * 2.6; }; let old = null, on = 6;
  for (const q of kin) for (const A of q.sm.arms) if (A.b === b) { const at = new Map(), e = Math.sign(A.J - A.m); for (let k = A.m; k !== A.J + e * 11 && k >= 0 && k < q.sm.length; k += e) at.set(q.path[k], k); for (let k = m, i = 0; i < 26 && k !== lim + d; k += d, i++) if (at.has(P[k]) && i > on && away(k) > 6) { on = i; const T = []; for (let j = at.get(P[k]); j !== A.m; j -= e) T.push(q.sm[j]); T.push([cx, cy]); if (slim(T, i)) old = [k, T]; } }
  if (old) { const [k, T] = old, x = T[0][0] - s[k][0], y = T[0][1] - s[k][1], N = []; for (let j = 1; j < 9 && k + d * j !== lim + d; j++) { const t = 1 - j / 9, f = t * t * (3 - 2 * t), q = s[k + d * j]; N.push([q[0] + x * f, q[1] + y * f]); } if (soak(N) < Infinity) return [k, T, N]; }
  // un pont assez loin du bourg reste où il est ; sinon la route a le droit d'en prendre un autre
  const keep = ford >= 0 && Math.abs(ford - m) > 7 ? ford - 4 * d : -1, sets = ford >= 0 && away(ford) > 8 ? [[keep], [J0], [out(Z * 1.4)]] : [[J0], [keep], [out(Z * 1.4)]];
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
  if (p.wet) return p; const W = shore(g), X0 = b.x * TX + TX / 2, Y0 = b.y * TX + TX / 2, wet = p.wet = (x, y) => W.at(X0 + Math.round(x), Y0 + Math.round(y));
  // emprise au sol, en pixels : w de part et d'autre de x, d derrière la ligne de base y
  const soak = (x, y, w, d) => { for (let v = y - d; v <= y + 1.5; v += 1.5) for (let u = x - w; u <= x + w; u += 1.5) if (wet(u, v) > 1) return true; return false; }, taken = [], moved = [];
  const clash = (L, x, y, w, d) => L.some(q => Math.abs(q[0] - x) < q[2] + w && y - d < q[1] && y > q[1] - q[3]);
  const nest = (x, y, w, d, far, cost = () => 0) => { if (!soak(x, y, w, d) && !clash(taken, x, y, w, d)) return [x, y]; let best = null, bc = 1e9; for (let v = -far; v <= far; v += 2) for (let u = -far; u <= far; u += 2) { const c = Math.hypot(u, v); if (c > far || c >= bc) continue; const k = c + cost(x + u, y + v); if (k >= bc || clash(taken, x + u, y + v, w, d) || soak(x + u, y + v, w, d)) continue; bc = k; best = [x + u, y + v]; } return best; };
  // les rives : chaque morceau de terre d'un seul tenant a son numéro, celui du bourg est 1. Mailles de 3 pixels.
  { const h = 54, w = h * 2 + 1, B = new Int16Array(w * w), Q = [], id = (x, y) => { x = Math.round(x / 3) + h; y = Math.round(y / 3) + h; return x < 0 || y < 0 || x >= w || y >= w ? -1 : B[y * w + x]; }; let n = 0; for (let i = 0; i < w * w; i++) if (wet((i % w - h) * 3, ((i / w | 0) - h) * 3) > 1) B[i] = -1; for (let s = -1; s < w * w; s++) { const c = s < 0 ? h * w + h : s; if (B[c]) continue; B[c] = ++n; Q.push(c); while (Q.length) { const i = Q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * w && !B[j]) { B[j] = n; Q.push(j); } } } p.bank = id; }
  // les grands bâtiments, à l'écart du tracé des murailles
  for (const k of ['marche', 'eglise', 'donjon', 'guilde', 'forge']) { const x = p.lot[k][0] * U, y = p.lot[k][1] * U, w = SIZE[k][SIZE[k].length - 1][0] * 0.92, d = 8, q = nest(x, y, w, d, 3.6 * U, (u, v) => { const r = Math.hypot(u, v) / U; return (Math.abs(r - 2.5) < 0.75 ? 26 : r > 3.6 ? 40 : 0); }) || [x, y]; taken.push([q[0], q[1], w * 0.78, d]); if (q[0] !== x || q[1] !== y) moved.push([q[0], q[1], w + 1, 12]); p.lot[k] = [q[0] / U, q[1] / U]; }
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
  { const [cx, cy] = p.camp, bad = (x, y) => soak(x * U, y * U + 5, 20, 19), off = (x, y) => Math.min(9, ...p.ax.map(a => { const t = x * Math.cos(a) + y * Math.sin(a); return t < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); })); if (bad(cx, cy)) { const r = rng(b.seed + 11); let best = null, bc = 1e9; for (let i = 0; i < 160; i++) { const a = r() * 6.283, d = 3.6 + r() * 3.2, x = Math.cos(a) * d, y = Math.sin(a) * d, k = Math.abs(d - 5.6) + (off(x, y) < 1.2 ? 2 : 0) + p.fields.reduce((n, f) => n + (Math.hypot(f.x - x, f.y - y) < 2 ? 1 : 0), 0); if (k < bc && !bad(x, y)) { bc = k; best = [x, y]; } } if (best) p.camp = best; moved.push([p.camp[0] * U, p.camp[1] * U + 6, 21, 22]); } }
  // la rue du pont : si aucune rue ne passe bien la rivière, on en ouvre une là où elle est la plus étroite
  const ford = a => { const c = Math.cos(a) * U, z = Math.sin(a) * U; for (let r = 0.4; r < 3.6; r += 0.06) { const v = wet(c * r, z * r); if (v > 2) return null; if (v < 2) continue; let e = r; while (e < r + 2 && wet(c * e, z * e) === 2) e += 0.06; return e - r < 1.75 && wet(c * e, z * e) < 2 && wet(c * (e + 0.7), z * (e + 0.7)) < 2 ? [r, e] : null; } return null; };
  if (!p.ax.some(ford)) { let best = null, bc = 1e9; for (let a = 0; a < 6.28; a += 0.05) { const q = ford(a); if (!q) continue; const k = q[1] - q[0] + q[0] * 0.25 + (p.ax.some(z => turn(z, a) < 0.35) ? 0.8 : 0); if (k < bc) { bc = k; best = a; } } if (best != null) { p.pont = best; p.ax.unshift(best); const c = Math.cos(best), z = Math.sin(best); p.houses = p.houses.filter(h => h.x * c + h.y * z < 0 || Math.abs(h.y * c - h.x * z) > 0.3); } }
  for (const t of g.blds) if (t && t.type === 'fort' && t.born < b.born && Math.hypot(t.x - b.x, t.y - b.y) < 15) { const [x, y] = perch(g, t); moved.push([(t.x - b.x) * TX + x, (t.y - b.y) * TX + y + 20, 27, 40]); }
  const free = (x, y, w, d) => !soak(x, y, w, d) && !clash(moved, x, y, w, d);
  p.fields = p.fields.filter(f => { let n = 0, k = 0; const c = Math.cos(f.a), s = Math.sin(f.a); for (let v = -1; v <= 1; v += 0.25) for (let u = -1; u <= 1; u += 0.25) { const x = (f.x + u * f.w * c - v * f.h * s) * U, y = (f.y + u * f.w * s + v * f.h * c) * U; n++; if (wet(x, y) || clash(moved, x, y, 0, 0)) k++; } return k < n * 0.22 && free(f.x * U, f.y * U, 5, 5); });
  // ni maison ni arbre devant la grange et le moulin
  for (const w of [0, 3]) { const [f, m] = farm(p, 3, w); if (f) moved.push([(f.x * 0.98 + 0.2) * U, (f.y - f.h * 0.4) * U + 9, 12, 16]); if (m) moved.push([m.x * U, m.y * U + 13, 6, 22]); }
  p.houses = p.houses.filter(h => free(h.x * U, h.y * U, 4 + (h.w - 0.45) * 9, 4)); p.trees = p.trees.filter(t => free(t[0] * U, t[1] * U, 2, 2)); { // un village ne saute pas la rivière : l'autre rive attend que la ville ait de quoi bâtir un pont
    const m = housesFor(R.town.tiers[2][0]), A = p.houses.filter(h => p.bank(h.x * U, h.y * U) === 1).slice(0, m), S = new Set(A); p.houses = A.concat(p.houses.filter(h => !S.has(h))); }
  p.lot.camp = p.camp;  return p;
}
/* Un château se dresse au sec, à côté des maisons et des champs déjà là : on le décale de deux cases au plus. Rend l'écart en pixels, toujours le même. */
const perches = new WeakMap(), moat = (wet, x, y) => { let n = 0; for (let a = 0; a < 6.28; a += 0.4) for (const r of [0.5, 1]) if (wet(x + Math.cos(a) * 26 * r, y + 2 + Math.sin(a) * 18 * r) > 1) n++; return n; };
function perch(g, b) {
  let q = perches.get(b); if (q) return q; const W = shore(g), X0 = b.x * TX + TX / 2, Y0 = b.y * TX + TX / 2, wet = (x, y) => W.at(X0 + Math.round(x), Y0 + Math.round(y)), R = []; if (b.type !== 'fort') { perches.set(b, q = [0, 0]); return q; }
  for (const t of g.blds) if (t && t.type === 'ville' && t.born <= b.born && Math.hypot(t.x - b.x, t.y - b.y) < 15) { const p = plan(g, t), u = (t.x - b.x) * TX, v = (t.y - b.y) * TX; for (const f of p.fields) R.push([u + f.x * U, v + f.y * U, f.w * U, f.h * U]); for (const h of p.houses) R.push([u + h.x * U, v + h.y * U - 3, 5, 5]); }
  for (const r of g.roads) if (r.t0 <= b.born && r.path.some(i => Math.abs(i % g.w - b.x) < 7 && Math.abs((i / g.w | 0) - b.y) < 7)) for (const [x, y] of bend(g, r, Villages.prototype.smooth(g, r))) { const u = (x - b.x - 0.5) * TX, v = (y - b.y - 0.5) * TX; if (Math.abs(u) < 70 && Math.abs(v) < 70) R.push([u, v, 3, 3]); }
  let bc = 1e9; for (let y = -28; y <= 28; y += 2) for (let x = -28; x <= 28; x += 2) { const d = Math.hypot(x, y); if (d > 28 || d >= bc) continue; const c = d + moat(wet, x, y) * 9 + R.reduce((n, r) => n + (Math.hypot(Math.max(0, Math.abs(r[0] - x) - r[2]) / 26, Math.max(0, Math.abs(r[1] - y - 2) - r[3]) / 19) < 1 ? 7 : 0), 0); if (c < bc) { bc = c; q = [x, y]; } } perches.set(b, q); return q;
}
/* Les champs cultivés pour un niveau de ferme ; sous une grande enceinte, ceux du dedans disparaissent */
const farm = (p, l, walls) => p.fields.filter(f => walls !== 3 || Math.hypot(f.x, f.y) >= 5.4).slice(0, nField(l));
function extent(b, p) { const n = shown(b, p); let m = 1.9; for (let i = 0; i < n; i++) m = Math.max(m, Math.hypot(p.houses[i].x, p.houses[i].y) + 0.5); if (b.bld.murailles) m = Math.max(m, WALL[b.bld.murailles] + 0.3); return m; }
/* Bruit doux, pour les taches de terre et d'herbe */
const soft = (x, y, s) => { const u = Math.floor(x), v = Math.floor(y), f = x - u, g = y - v, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(u, v, s) * (1 - a) + hash(u + 1, v, s) * a) * (1 - b) + (hash(u, v + 1, s) * (1 - a) + hash(u + 1, v + 1, s) * a) * b; };
/* Pont de pierre d'une rue, d'une rive à l'autre : ombre sur l'eau, tablier, deux parapets */
function deck(P, x0, y0, x1, y1, w, R) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l; for (const pass of [0, 1]) for (let t = pass ? -3 : 0; t <= (pass ? l + 3 : l); t += 0.5) for (let o = -w; o <= w; o += 0.5) { const x = Math.round(x0 + ux * t - uy * o), y = Math.round(y0 + uy * t + ux * o); if (!pass) { P.set(x, y + 3, [24, 26, 44], 130); continue; } const e = Math.abs(o) > w - 0.8; P.set(x, y - (e ? 1 : 0), tone(R, e ? (o < 0 ? 4 : 2) : Math.floor(t + 50) % 3 ? 3 : 2)); if (e) P.set(x, y, tone(R, 1)); } }

/* Trois grains de sol, préparés une fois pour toutes et qui se répètent tous les 256 pixels : fin, moyen, large */
let grains = null; const grain = () => { if (grains) return grains; const N = 256, F = Array.from({ length: N * N }, (_, i) => hash(i % N, i / N | 0, 77)), S = c => { const n = N / c, V = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / c | 0, v = y / c | 0, f = x / c - u, g = y / c - v, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (i, j) => hash(i % n, j % n, c); V[y * N + x] = (h(u, v) * (1 - a) + h(u + 1, v) * a) * (1 - b) + (h(u, v + 1) * (1 - a) + h(u + 1, v + 1) * a) * b; } return V; }; return grains = [Float32Array.from(F), S(4), S(16)]; };
/* Pixels peints d'un sprite, relevés une seule fois : la ville se compose d'autant plus vite */
function body(s) {
  if (s.px) return s.px; const n = s.w * s.h, X1 = [], Y1 = [], K1 = [], d = s.d; let l = 99, r = -99, t = 99, m = -99; for (let k = 0; k < n; k++) if (d[k * 4 + 3]) { const x = k % s.w - s.ox, y = (k / s.w | 0) - s.oy; X1.push(x); Y1.push(y); K1.push(k); if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > m) m = y; }
  return s.px = { n: K1.length, x: Int16Array.from(X1), y: Int16Array.from(Y1), c: Uint32Array.from(K1, k => new Uint32Array(d.buffer)[k]), l, r, t, b: m };
}
/* On dégage la vue : rien devant le parvis, le donjon, la guilde, la forge, ni au pied des murs du sud. Le lieu seul en décide. */
function clear(p) {
  const S = p.lot, F = [[S.marche, 1.12, 1.24], [S.donjon, 0.8, 0.6], [S.guilde, 0.72, 0.58], [S.forge, 0.62, 0.62]];
  p.houses = p.houses.filter(h => !F.some(([q, w, d]) => Math.abs(h.x - q[0]) < w && h.y > q[1] && h.y - q[1] < d) && !(h.y > 0 && [2, 3].some(l => { const r = WALL[l], k = Math.abs(h.x) < r ? h.y - 0.95 * Math.sqrt(r * r - h.x * h.x) : -1; return k > 0 && k < 0.66; })));
}
/* Ce qui traîne entre les maisons, puis sur les parcelles encore vides, selon les pays */
const NEAR = { nord: ['tonneaux', 'bois', 'charrette', 'potager', 'linge', 'poules', 'caisses', 'arbre', 'bois', 'potager'], sud: ['tonneaux', 'jarres', 'charrette', 'tonnelle', 'linge', 'poules', 'caisses', 'arbre', 'potager', 'arbre'], isl: ['jarres', 'tapis', 'four', 'potager', 'linge', 'caisses', 'arbre', 'arbre', 'jarres', 'arbre'] };
const LOTS = { nord: ['potager', 'meule', 'enclos', 'ruches', 'arbre', 'bois', 'verger', 'potager'], sud: ['potager', 'verger', 'enclos', 'ruches', 'arbre', 'tonnelle', 'verger', 'meule'], isl: ['potager', 'arbre', 'enclos', 'four', 'verger', 'tonnelle', 'arbre', 'chameau'] };
const decors = new WeakMap(), pays = cul => cul === 'nord' ? 'nord' : STYLE[cul].isl ? 'isl' : 'sud';
/* Le décor tient à son lieu, jamais au nombre des maisons : une ville qui grandit ne voit pas bouger ce qui était là */
function decor(b, p) {
  let L = decors.get(p.houses); if (L) return L; L = []; const S = p.lot, T = NEAR[pays(b.cul)], off = (x, y) => Math.min(...p.ax.map(a => { const t = x * Math.cos(a) + y * Math.sin(a); return t < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); }));
  for (let j = -13; j <= 13; j++) for (let i = -13; i <= 13; i++) { const x = (i + (hash(i, j, b.seed) - 0.5) * 0.7) * 0.48, y = (j + (hash(i, j, b.seed + 1) - 0.5) * 0.7) * 0.48, d = Math.hypot(x, y), e = Math.hypot(x, y / 0.95); if (d < 1.2 || d > 6.4 || !p.land(x, y) || !p.land(x - 0.3, y) || !p.land(x + 0.3, y) || off(x, y) < 0.42 || [[0, 0], [-5, 0], [5, 0], [0, -4], [0, 3]].some(([u, v]) => p.wet(x * U + u, y * U + v) > 1) || Math.abs(e - WALL[2]) < 0.42 || Math.abs(e - WALL[3]) < 0.5 || Math.hypot(x - p.camp[0], y - p.camp[1]) < 1.7) continue;
    if (Math.abs(x - S.marche[0]) < 1.25 && y > -2.2 && y < 1.3 || Math.abs(x - S.donjon[0]) < 1.05 && y > S.donjon[1] - 1.5 && y < S.donjon[1] + 0.5 || Math.abs(x - S.guilde[0]) < 1 && y > S.guilde[1] - 1.2 && y < S.guilde[1] + 0.5 || Math.abs(x - S.forge[0]) < 0.95 && y > S.forge[1] - 0.8 && y < S.forge[1] + 0.5) continue;
    if (p.fields.some(f => Math.abs(f.x - x) < f.w + 0.3 && Math.abs(f.y - y) < f.h + 0.3) || p.trees.some(t => Math.abs(t[0] - x) < 0.5 && Math.abs(t[1] - y) < 0.4) || p.houses.some(h => Math.abs(h.x - x) < 0.64 && y - h.y > -0.8 && y - h.y < 0.36) || L.some(q => Math.abs(q.x - x) < 0.72 && Math.abs(q.y - y) < 0.5)) continue; L.push({ x, y, d, k: T[hash(i, j, b.seed + 2) * T.length | 0], s: hash(i, j, 5) * 99 | 0 }); }
  decors.set(p.houses, L); return L;
}
/* Graine d'une maison, tirée de sa place */
const place = (h, b) => h.s ?? (hash(h.x * 97 | 0, h.y * 97 | 0, b.seed) * 1e6 | 0);
/* ---------- Une ville entière dans une tuile ----------
   o.cap : capitale ; o.rise : maisons qu'on élève ; o.work : chantier { k, l, pr } ; o.core : sans les champs */
function paint(g, b, p, se, o = {}) {
  const st = STYLE[b.cul], sn = se === 3 && !st.isl, n = shown(b, p), t = g.tier({ pop: b.vp }), up = Math.round(curve(RICH, n)), L = Object.assign({}, b.bld), W = o.work, rad = Math.max(1.3, extent(b, p) - 0.35);
  // étendue utile de la tuile
  const F = []; if (!o.core) { const k = nField(L.ferme), k2 = W && W.k === 'ferme' ? nField(W.l) : k; for (const f of farm(p, W && W.k === 'ferme' ? W.l : L.ferme, L.murailles)) F.push([f, F.length < k ? 1 : Math.max(0, Math.min(1, W.pr * (k2 - k) - (F.length - k)))]); }
  let ext = rad + 1.2; for (const [f] of F) ext = Math.max(ext, Math.abs(f.x) + f.w + 0.4, Math.abs(f.y) + f.w + 0.4); const camp = !o.core && (L.camp || W && W.k === 'camp'); if (camp) ext = Math.max(ext, Math.abs(p.camp[0]) + 1.4, Math.abs(p.camp[1]) + 1.4); if (p.quay && (L.port || W && W.k === 'port') && !o.core) ext = Math.max(ext, Math.abs(p.quay.x) + 2.6, Math.abs(p.quay.y) + 2.6); if (L.eglise > 1 || W && W.k === 'eglise') ext = Math.max(ext, 4.4); for (const [x, y] of p.trees) ext = Math.max(ext, Math.abs(x) + 0.5, Math.abs(y) + 0.8);
  const H = Math.ceil(Math.min(9.4, ext) * U), P = new Pix(H * 2, H * 2, H, H), D = P.d, w2 = H * 2, at = (x, y) => [Math.round(x * U), Math.round(y * U)];
  // l'eau et sa rive restent telles que la carte les dessine
  const water = new Uint8Array(w2 * w2); for (let y = 0; y < w2; y++) for (let x = 0; x < w2; x++) water[y * w2 + x] = p.wet(x - H, y - H); const dry = (x, y) => x >= -H && y >= -H && x < H && y < H && !water[(y + H) * w2 + x + H];
  // les champs laissent leur place aux maisons et à leur cour
  const occ = new Uint8Array(w2 * w2), stamp = (x, y, l, r, u, d, k) => { for (let j = Math.max(0, y - u + H); j <= Math.min(w2 - 1, y + d + H); j++) for (let i = Math.max(0, x - l + H); i <= Math.min(w2 - 1, x + r + H); i++) { const a = (i - H - x) / (i - H < x ? l : r), c = (j - H - y) / (j - H < y ? u : d); if (a * a + c * c < 1.15) occ[j * w2 + i] = k; } };
  const lots = p.houses.slice(n, n + 9 + (n >> 3)); for (const h of lots) stamp(...at(h.x, h.y), 7, 7, 7, 4, 1); for (let i = 0; i < n; i++) { const h = p.houses[i]; stamp(...at(h.x, h.y), 7, 7, 5, 4, 2); }
  const plot = (x, y) => dry(x, y) && !(x >= -H && y >= -H && x < H && y < H && occ[(y + H) * w2 + x + H]); for (const [f, part] of F) if (part > 0) X.field(P, { x: f.x * U, y: f.y * U, w: f.w * U, h: f.h * U, a: f.a, t: f.t, n: f.n }, se, sn, plot, part);
  // sol battu, rues et place : le bord se perd dans l'herbe, pixel après pixel
  const soil = ramp(sn ? [190, 176, 162] : st.isl ? [206, 172, 118] : [176, 142, 96]), way = ramp(sn ? [208, 196, 180] : st.isl ? [226, 196, 142] : [206, 174, 122]), pave = ramp(sn ? [196, 194, 196] : mix(st.stone, [196, 186, 166], 0.4)), R1 = Math.min(H, Math.ceil((rad + 1) * U)), thick = curve([[8, 0.34], [16, 0.46], [31, 0.64], [55, 0.8], [85, 0.9], [118, 0.96]], n), core = curve([[8, 0.55], [16, 0.6], [31, 0.75], [55, 0.9], [85, 1]], n);
  // une rue s'arrête à la rive, ou passe la rivière sur un pont si la ville est assez grande, le bras étroit et l'autre bord habité
  const decks = [], lim = p.ax.map((a, i) => {
    const c = Math.cos(a), z = Math.sin(a); let m = p.quay && i === p.ax.length - 1 ? rad + 0.55 : rad + 0.2; const wt = r => p.wet(c * r * U, z * r * U);
    for (let r = 0.3; r < m; r += 0.06) { const v = wt(r); if (v < 2) continue; let e = r; while (e < r + 2 && wt(e) === 2) e += 0.06; const k = (r + e) / 2;
      // la rue ne fait que frôler l'eau : pas de pont, elle se serre contre la berge
      if (e < m && [-5, 5].some(j => { for (let q = r; q <= e; q += 0.06) if (p.wet(c * q * U - z * j, z * q * U + c * j) > 1) return false; return true; })) { r = e; continue; }
      if (v === 2 && t > 1 && e - r < 1.75 && e < m - 0.15 && wt(e) < 2 && !decks.some(q => Math.hypot(q.x - c * k, q.y - z * k) < 1.3) && (p.houses.slice(0, n).filter(h => h.x * c + h.y * z > e && Math.abs(h.y * c - h.x * z) < 1.4).length > 2)) { decks.push({ i, r, e, x: c * k, y: z * k }); r = e; } else m = r; }
    return [c, z, m]; });
  const dk = decks.map(q => [b.x + 0.5 + q.x * K, b.y + 0.5 + q.y * K]); if (String(dk) !== String(p.decks || '')) { p.decks = dk; p.dv = (p.dv || 0) + 1; }
  // la terre battue s'étend avec le nombre des maisons, sans à-coup : une ferme bâtie à l'écart n'y change rien
  const rs = Math.max(1.3, 0.55 * Math.sqrt(n) + 0.4, L.murailles === 3 ? 4.3 : L.murailles ? 2.6 : 0);
  const edge = Float32Array.from({ length: 256 }, (_, i) => { const q = (i - 128) / 40.7437, k = b.seed % 628 / 100; return rs * (1 + 0.09 * Math.sin(q * 3 + k) + 0.05 * Math.sin(q * 7 + k * 2)); });
  // du seuil de chaque maison, un sentier rejoint la rue la plus proche
  if (t < 3) for (let i = 0; i < n; i++) { const h = p.houses[i]; let bx = 0, by = 0, bd = 1.5; for (const [c, z, m] of lim) { const k = Math.min(m, h.x * c + h.y * z); if (k <= 0) continue; const d = Math.hypot(h.x - c * k, h.y - z * k); if (d < bd) { bd = d; bx = c * k; by = z * k; } } if (bd === 1.5) continue; const [x0, y0] = at(h.x, h.y), [x1, y1] = at(bx, by), l = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= l; k++) { const x = Math.round(x0 + (x1 - x0) * k / l) + H, y = Math.round(y0 + 2 + (y1 - y0 - 2) * k / l) + H; for (const q of [0, 1, w2]) if (x > 0 && y > 0 && x < w2 - 1 && y < w2 - 1) occ[y * w2 + x + q] = 3; } }
  const [G1, G2, G3] = grain(), gx = b.seed & 255, gy = b.seed >> 8 & 255, D4 = new Uint32Array(D.buffer), pack = c => (255 << 24 | Math.round(c[2]) << 16 | Math.round(c[1]) << 8 | Math.round(c[0])) >>> 0, tons = R => [mix(R[2], R[1], 0.5), mix(R[2], R[1], 0.13), R[2], mix(R[2], R[3], 0.4)].map(pack), SO = tons(soil), WA = tons(way), PA = tons(pave), full = 0.56 + thick * 0.4, bare = 0.74 + thick * 0.2;
  for (let y = -R1; y < R1; y++) for (let x = -R1; x < R1; x++) {
    const u = x / U, v = y / U, d = Math.sqrt(u * u + v * v / 0.8836), i = (y + H) * w2 + x + H, oc = occ[i]; if (d > rad * 1.2 + 0.6 || !dry(x, y) || t < 2 && p.bank(x, y) > 1) continue; const e = d / edge[(Math.atan2(v, u) * 40.7437 + 128) & 255], q = (y + gy & 255) << 8 | x + gx & 255, n1 = G1[q], n2 = G2[q], n3 = G3[(y * 0.8 - x * 0.6 + 512 + gy & 255) << 8 | x * 0.8 + y * 0.6 + 512 + gx & 255]; let c = 0;
    // terre battue : d'un seul tenant au cœur, mitée de verdure vers les bords
    if (oc > 1 || !D4[i] && e + (n2 - 0.5) * 0.13 + (n3 - 0.5) * 0.4 < full && (e < 0.3 || n3 * 0.8 + n2 * 0.3 < bare)) c = oc === 3 ? WA[n1 < 0.1 ? 1 : 2] : SO[n1 < 0.035 ? 0 : n2 + n3 > 1.24 ? 3 : n2 + n3 < 0.72 ? 1 : 2];
    let s = 9; for (const [a, z, m] of lim) { const k = u * a + v * z; if (k > 0 && k < m) { const w = Math.abs(-u * z + v * a); if (w < s) s = w; } } if (t > 1 && Math.abs(d - 2.02) + 0.06 < s) s = Math.abs(d - 2.02) + 0.06;
    const pl = Math.hypot(u / 0.95, (v - 0.25) / 0.62) / core, sq = pl < 1.02 + (n2 - 0.5) * 0.1;
    if (sq || s < 0.165) { const rim = sq ? pl > 0.92 : s > 0.13; if (t > (sq ? 1 : 2) && (sq || e + n2 * 0.3 < 1.05)) { const r = Math.floor((y + 600) / 3), joint = (y + 600) % 3 === 0 || (x + 600 + (r & 1) * 2) % 4 === 0; c = PA[rim ? 0 : joint ? 1 : hash(x + 600 + (r & 1) * 2 >> 2, r, 3) > 0.7 ? 3 : 2]; } else c = WA[rim ? 1 : n1 < 0.06 ? 0 : n2 > 0.68 ? 3 : 2]; }
    if (c) D4[i] = c;
  }
  for (const q of decks) { const [c, z] = lim[q.i]; deck(P, c * q.r * U, z * q.r * U, c * q.e * U, z * q.e * U, 3, ramp(st.stone)); }
  const port = p.quay && !o.core && (L.port || W && W.k === 'port') ? quay(P, W && W.k === 'port' && W.pr > 0.5 ? W.l : Math.max(1, L.port || 0), st, p.quay, sn) : [];
  // tout ce qui se dresse, trié du fond vers l'avant
  const I = port.map(([s, x, y]) => [y, s, x, {}]), sec = (x, y) => { const [u, v] = at(x, y); return dry(u - 4, v) && dry(u + 4, v) && dry(u, v - 3) && dry(u, v + 2); }, art = X.atlas.art, add = (y, s, x, q) => { const [u, v] = at(x, y), k = body(s); if (u + k.l >= -H && u + k.r < H && v + k.t >= -H && v + k.b < H) I.push([v, s, u, q || {}]); }, scaf = (x, y, w, h) => add(y + 0.02, X.scaffold(w, Math.round(h)), x, { flat: 1 }), rise = o.rise || [];
  for (let i = 0; i < n; i++) { const h = p.houses[i], r = rise.includes(i), H1 = X.dwelling(h, i < up, st, sn, place(h, b)); add(h.y, H1, h.x, r ? { top: 6 } : 0); if (r) scaf(h.x, h.y, 5, 9); }
  // arbres du pays, menues choses des rues, jardins et enclos sur les parcelles encore libres
  const wood = (x, y, r, s, k) => add(y, X.tree(r, st.isl && se === 3 ? 0 : se, s, k || st.trees[s & 3]), x), item = (k, x, y, s) => { if (k === 'arbre') wood(x, y, 3, s); else if (k === 'verger') { wood(x - 0.2, y - 0.12, 2, s, 'fruitier'); wood(x + 0.24, y - 0.05, 2, s + 1, 'fruitier'); } else add(y, X.prop(k, sn), x, { flat: k === 'potager' || k === 'poules' }); };
  for (const [x, y, r] of p.trees) if (!lim.some(([c, z]) => x * c + y * z > 0 && Math.abs(-x * z + y * c) < 0.55)) wood(x, y, Math.max(3, Math.round(r * U * 1.25)), Math.abs(x * 99 | 0)); for (const q of decor(b, p)) if (q.d < rs) item(q.k, q.x, q.y, q.s); const LT = LOTS[pays(b.cul)]; if (!o.core) for (const h of lots) { const s = place(h, b), k = s % 11; if (k < 8) item(LT[k], h.x, h.y, s); }
  const spot = p.lot, [mx, my] = spot.marche, [ex, ey] = spot.eglise, extra = (k, x, y, q) => { if (sec(x, y)) add(y, X.prop(k, sn), x, q); };
  if ((L.marche || 0) < 2) { extra(t > 2 ? 'fontaine' : 'puits', mx - 0.52, my + 0.64); extra('banc', mx + 0.5, my + 0.6); } if (L.eglise && L.eglise < 3 && !st.isl) extra('tombes', ex - (L.eglise === 1 ? 0.84 : 1.22), ey - 0.05, { flat: 1 });
  for (const k in spot) { if (k === 'donjon') continue; const now = L[k] || 0, w = W && W.k === k, l = w ? W.l : now; if (!l || k === 'camp' && o.core) continue; const [x, y] = spot[k], S = SIZE[k][l - 1], flat = k === 'camp'; if (!w) { add(y, BUILD[k](l, st, sn), x, { flat }); continue; }
    // l'ancien bâtiment sert jusqu'à mi-chantier ; le nouveau monte ensuite derrière ses perches
    if (flat) { add(y, BUILD[k](now && W.pr < 0.5 ? now : l, st, sn), x, { flat, top: now || W.pr > 0.8 ? 99 : 3 + S[1] * W.pr }); add(y + 0.4, X.prop('bois', sn), x + 0.9); add(y + 0.46, X.prop('caisses', sn), x + 0.35); continue; }
    if (now && W.pr < 0.5) { const Z = SIZE[k][now - 1]; add(y, BUILD[k](now, st, sn), x); scaf(x, y, Z[0], Math.max(5, Z[1] * (0.35 + W.pr))); } else { const h = Math.max(3, S[1] * W.pr); add(y, BUILD[k](l, st, sn), x, { top: h }); scaf(x, y, Math.min(S[0], 19), Math.min(S[1] + 1, h + 4)); } }
  if (o.cap) add(p.lot.donjon[1], BUILD.donjon(1, st, sn), p.lot.donjon[0]); if (!o.core && F.length) { if (L.ferme > 1) { const f = F[0][0], x = f.x * 0.98 + 0.2, y = f.y - f.h * 0.4; if (dry(Math.round(x * U) - 7, Math.round(y * U)) && dry(Math.round(x * U) + 9, Math.round(y * U))) add(y, BUILD.grange(1, st, sn), x); } if (L.ferme > 2 && F[1]) { add(F[1][0].y, BUILD.moulin(1, st, sn), F[1][0].x); if (o.still) add(F[1][0].y + 0.01, art.aile1, F[1][0].x, { flat: 1, up: 13 }); } }
  // la palissade tombe pan par pan à mesure que la pierre la remplace
  const nv = W && W.k === 'murailles' ? W.l : 0; if (L.murailles) enceinte(p, L.murailles === 3 ? 2 : L.murailles, st, I, 1, sn, nv === 2 ? W.pr : 0); if (L.murailles === 3) enceinte(p, 3, st, I, 1, sn); if (nv) enceinte(p, nv, st, I, W.pr, sn);
  // ombres portées au sud-est, une seule fois par pixel
  const dark = new Uint8Array(w2 * w2); for (const [v, s, u, q] of I) if (s.w && !q.flat) { const k = body(s), t0 = q.top == null ? -99 : -q.top, vy = Math.round(v) + H; for (let i = 0; i < k.n; i++) { const h = -k.y[i]; if (h <= 0 || -h < t0) continue; const x = u + k.x[i] + Math.round(h * 0.5) + H, y = vy + Math.round(h * 0.2); if (x >= 0 && y >= 0 && x < w2 && y < w2) dark[y * w2 + x] = 1; } }
  for (let i = 0; i < dark.length; i++) if (dark[i] && water[i] < 2) { const k = i * 4; if (D[k + 3] > 120) { D[k] *= 0.62; D[k + 1] *= 0.6; D[k + 2] *= 0.68; } else { D[k] = 30; D[k + 1] = 22; D[k + 2] = 44; D[k + 3] = 92; } }
  // base[] : la ligne de sol de ce qui est dessiné là ; un passant qui marche derrière une maison disparaît derrière elle
  const base = new Int16Array(w2 * w2).fill(-9999); I.sort((a, c) => a[0] - c[0]); for (const [v, s, u, q] of I) {
    const v0 = Math.round(v); if (typeof s === 'function') { P.set = (x, y, c, a) => { Pix.prototype.set.call(P, x, y, c, a); x = Math.round(x) + H; y = Math.round(y) + H; if (c && x >= 0 && y >= 0 && x < w2 && y < w2) base[y * w2 + x] = v0; }; s(P); delete P.set; continue; } const k = body(s), t0 = q.top == null ? -99 : -q.top, dy = v0 - (q.up || 0) + H, dx = u + H; for (let i = 0; i < k.n; i++) { if (k.y[i] < t0) continue; const x = dx + k.x[i], y = dy + k.y[i]; if (x < 0 || y < 0 || x >= w2 || y >= w2) continue; const j = y * w2 + x, c = k.c[i], a = c >>> 24; if (a > 250) D4[j] = c; else P.set(x - H, y - H, [c & 255, c >> 8 & 255, c >> 16 & 255], a); if (a > 200) base[j] = v0; } }
  P.walk = p.ax.map((a, i) => { const c = Math.cos(a), z = Math.sin(a), A = new Uint8Array(140); for (let r = 0; r < 140; r++) { const x = Math.round(c * r) + H, y = Math.round(z * r + 0.05 * U) + H; let ok = x > 1 && x < w2 - 1 && y > 8 && y < w2 && r < lim[i][2] * U && (!water[y * w2 + x] || decks.some(q => q.i === i && r > q.r * U - 3 && r < q.e * U + 3)); for (const j of [1, 4, 8]) if (ok && base[(y - j) * w2 + x] > y - H) ok = false; A[r] = ok ? 1 : 0; } return A; });
  return P;
}
/* L'enceinte s'élève par pans : pr va de 0 à 1 */
function enceinte(p, l, st, I, pr, sn, gone = 0) {
  const V = p.enc[l === 1 ? 2 : l], n = V.length, wood = l === 1, S = wood ? ramp(WOOD) : ramp(mix(st.stone, [158, 152, 144], 0.25)), h = wood ? 5 : l === 3 ? 9 : 7, pt = q => [Math.round(q[0] * U), Math.round(q[1] * U)], cap = l === 3 && !st.isl ? 'pyr' : 'cren', RF = ramp(st.lod ? st.church : st.byz ? st.roofs[0] : st.church), B0 = {};
  for (let i = 0; i < n * 2; i++) { const a = pt(V[i >> 1]), c = pt(V[((i >> 1) + 1) % n]), z = i % 2 / 2, k = p.bank(a[0] + (c[0] - a[0]) * z, a[1] + (c[1] - a[1]) * z); B0[k] = k === 1 ? 99 : (B0[k] || 0) + 1; }
  for (let i = 0; i < n; i++) {
    const a = V[i], c = V[(i + 1) % n]; if (pr * n < i || gone * n > i + 1) continue; const A = pt(a), C = pt(c), an = Math.atan2((a[1] + c[1]) / 2, (a[0] + c[0]) / 2), gate = p.ax.some(z => turn(z, an) < Math.PI / n), up = Math.min(1, pr * n - i), N = Math.max(Math.abs(C[0] - A[0]), Math.abs(C[1] - A[1]), 1), on = k => [Math.round(A[0] + (C[0] - A[0]) * k / N), Math.round(A[1] + (C[1] - A[1]) * k / N)], tour = q => { if (!wood) I.push([q[1] + 1.5, X.turret(l === 3 ? 7 : 5, h + 4, S), q[0], {}]); };
    // le mur s'interrompt au-dessus de l'eau, et une tour garde chaque rive ; ni mur ni porte sur un îlot
    const ok = q => p.wet(...q) < 2 && (B0[p.bank(...q)] || 0) > 5;
    for (let k = 0; k <= N; k++) { if (!ok(on(k))) continue; let e = k; while (e < N && ok(on(e + 1))) e++; if (e - k > 11 || e - k === N) { const B = on(k), D = on(e); I.push([(B[1] + D[1]) / 2 + 1, P => X.rampart(P, B, D, h, S, wood, pr >= 1 ? 1 : up * 0.98), 0, {}]); if (pr >= 1 || up >= 1) { if (k > 0) tour(B); if (e < N) tour(D); if (k === 0) tour(A); } } k = e; }
    if (pr < 1 && up < 1) continue; const G = on(N / 2); if (gate && [-6, 0, 6].every(u => ok([G[0] + u, G[1]]))) I.push([(A[1] + C[1]) / 2 + 2, X.gate(wood, S, cap, RF, sn), G[0], { flat: 1 }]);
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
  const shed = s => X.house({ w: 10, h: 5, rh: 6, wall: st.walls[1], roof: st.roofs[0], tex: 'planches', snow: sn, flat: st.flat === 1, s }), L = []; if (l > 1 && e[0]) L.push([shed(2), ...e[0]]); if (l > 2 && e[1]) L.push([shed(4), ...e[1]]); if (l > 2 && e[2]) L.push([X.lighthouse(), ...e[2]]); return L.sort((a, b) => a[2] - b[2]);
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
  let c = colds.get(b); if (c != null) return c; const I = g.map.imgs && g.map.imgs[0]; let alt = 0; if (I) { const q = look1 = look1 || document.createElement('canvas').getContext('2d', { willReadFrequently: true }); q.drawImage(I, -Math.floor((b.x + 0.5) / g.w * I.naturalWidth), -Math.floor((b.y + 0.5) / g.h * I.naturalHeight)); alt = Math.max(0, Math.min(1, (q.getImageData(0, 0, 1, 1).data[0] / 255 - 0.376) / 0.624)) ** 2; }
  let n = 0; for (const [u, v] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const x = b.x + 0.5 + u, y = b.y + 0.5 + v, k = Math.max(0, Math.min(1, (alt * 1.4 + (1 - y / g.h) * 0.62 + fb(x * 0.1, y * 0.1) * 0.4 - 0.295) / 0.47)); n += k * k * (3 - 2 * k) / 5; }
  colds.set(b, c = n > 0.4); return c;
}

/* ---------- Tuiles en mémoire, vie des rues, images de l'interface ---------- */
class Villages {
  constructor() { this.ways = 0; }
  scale(z) { return z * K; }
  radius(g, b) { return b.type !== 'ville' ? 1.7 : extent(b, plan(g, b)); }
  season(g) { return ((g.tick / R.season) | 0) % 4; }
  /* La saison telle qu'on la voit d'ici : là où la carte garde son herbe en hiver, la ville garde son automne */
  here(g, b) { const s = this.season(g); return s === 3 && !cold(g, b) ? 2 : s; }
  /* La fiche d'un lieu : l'image qu'il montre (key) et celle qu'il devrait montrer (veut). Une seule fiche par lieu, toujours la même : elle possède sa texture.
     Avec « peins », l'image P est peinte sur-le-champ ; peins = 2 : loin des yeux, on ne met pas en scène les maisons qui montent. */
  tile(g, b, now, peins) {
    const se = this.here(g, b), T = b.type !== 'ville', p = T ? null : plan(g, b), n = T ? 0 : shown(b, p), wk = b.work, pr = wk ? Math.min(1, (g.tick - wk.t0) / (wk.t1 - wk.t0)) : 0, cap = !!(b.owner && g.players[b.owner].capital === g.bAt[b.i]);
    // les échafaudages ne vont qu'aux maisons nées sous nos yeux, jamais à celles qu'on découvre en revenant
    if (p) { if (peins === 2) p.rise = []; else if (p.seen != null && now - p.look < 1500 && n > p.seen && n - p.seen < 5) for (let i = p.seen; i < n; i++) p.rise.push({ i, t: now }); p.seen = n; p.look = now; p.rise = p.rise.filter(q => now - q.t < 3600); }
    const e = b._px || (b._px = { key: '', tex: null }); e.veut = T ? `${b.lvl}|${se === 3}|${wk ? 1 : 0}` : `${n}|${Object.values(b.bld).join('')}|${se}|${cap}|${g.tier({ pop: b.vp })}|${wk ? wk.k + (pr * 5 | 0) : ''}|${p.rise.map(q => q.i).join()}`; if (!peins) return e;
    let P; if (T) { const lv = Math.max(1, b.lvl); P = X.castle(lv, b.cul, se === 3 && !STYLE[b.cul].isl); if (wk) P.put(X.atlas.art.ech1, 0, 4, { a: 0.95 }); const q = perch(g, b); P.ox -= q[0]; P.oy -= q[1]; } else P = paint(g, b, p, se, { cap, rise: p.rise.map(q => q.i), work: wk ? { k: wk.k, l: Math.min(3, b.bld[wk.k] + 1), pr: ((pr * 5 | 0) + 0.5) / 5 } : null });
    e.key = e.veut; e.se = se; e.P = P; e.walk = P.walk; return e;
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
    if (b.type !== 'ville') return [0, 1.35]; const p = plan(g, b), k = b.work.k, l = Math.min(3, b.bld[k] + 1), q = p.quay; if (k !== 'camp' && p.lot[k]) return p.lot[k];
    if (k === 'camp') return [p.camp[0], p.camp[1] + 0.4]; if (k === 'murailles') return [0, WALL[l]]; if (k === 'port') return q ? [q.x, q.y + 0.3] : [0, 1]; const f = farm(p, l, b.bld.murailles), e = f[nField(l - 1)] || f[0]; return e ? [e.x, e.y + e.h] : [0, 1];
  }
  /* Repère qui change quand les ponts d'une des deux villes changent */
  decks(g, r) { const f = k => { const p = g.blds[k] && plans.get(g.blds[k]); return p && p.dv || 0; }; return f(r.a) * 1000 + f(r.b); }
  /* Les ponts d'une route, de rive à rive. S'il y en a déjà un dans la ville au même endroit, on emprunte le sien. */
  spans(g, r) {
    const s = this.way(g, r), W = shore(g), wet = (x, y) => W.at(Math.floor(x * TX), Math.floor(y * TX)) > 1, L = [], S = []; let on = null, l = 0, dry = 9;
    for (let k = 1; k < s.length; k++) { const [x, y] = s[k - 1], [u, v] = s[k], d = Math.hypot(u - x, v - y), m = Math.max(1, Math.ceil(d * TX)); for (let i = 0; i < m; i++) { const q = [x + (u - x) * i / m, y + (v - y) * i / m, k]; l += d / m; if (wet(q[0], q[1])) { if (!on) { if (L.length && dry < 0.5) on = L.pop(); else on = []; } on.push(q); dry = 0; } else { dry += d / m; if (on) { L.push(on); on = null; } } } } if (on) L.push(on);
    const own = [r.a, r.b].flatMap(k => { const p = g.blds[k] && plans.get(g.blds[k]); return p && p.decks || []; });
    const cut = Q => { const p = Q[0], q = Q[Q.length - 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let far = 0, m = 0; Q.forEach((t, i) => { const e = Math.abs((t[0] - p[0]) * (q[1] - p[1]) - (t[1] - p[1]) * (q[0] - p[0])) / d; if (e > far) { far = e; m = i; } }); if (far > 0.3 && m > 3 && m < Q.length - 4) { cut(Q.slice(0, m + 1)); cut(Q.slice(m)); return; } S.push({ k: q[2], x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, a: Math.atan2(q[1] - p[1], q[0] - p[0]), l: d + 0.62 }); };
    for (const Q of L) { if (Q.length < 5) continue; const m = Q[Q.length >> 1]; if (own.some(q => Math.hypot(q[0] - m[0], q[1] - m[1]) < 1)) continue; cut(Q); } return S;
  }
  /* Ce qui bouge dans une ville : bannières, fumées, passants, soldats, moutons, ailes, barques */
  life(g, rd, b, now, ui) {
    const z = rd.cam.z, T = now / 1000, still = ui.still, col = b.owner ? rd.colors[b.owner] : [150, 140, 124], cx = b.x + 0.5, cy = b.y + 0.5, F = (f, s = 0) => still ? 0 : (T * f + s) % 4 | 0; const put = (n, x, y, o) => rd.put(n, cx + x * K, cy + y * K, o), px = v => v / U;
    if (b.type !== 'ville') { const o = perch(g, b); if (b.lvl) put('etendard' + F(5), px(o[0]), px((STYLE[b.cul].isl ? [0, -20, -23, -28] : [0, -20, -30, -38])[b.lvl] + o[1]), { col }); return; }
    const p = plan(g, b), L = b.bld, cap = b.owner && g.players[b.owner].capital === g.bAt[b.i], n = shown(b, p), [dx, dy] = p.lot.donjon, st = STYLE[b.cul], F0 = farm(p, L.ferme, L.murailles);
    if (cap) put('etendard' + F(5), dx, dy - px(st.isl || st.byz ? 28 : 35), { col }); else if (b.owner) put('etendard' + F(5, 1), dx + 0.17, dy - 0.15, { col }); if (L.camp) put('fanion' + F(5, 2), p.camp[0] - 1.1, p.camp[1] - 0.6, { col });
    const puff = (x, y, k, s) => { if (still) return; for (let i = 0; i < 3; i++) { const t = (T * 0.3 + i / 3 + s) % 1; put(k + (t * 4 | 0), x + t * 0.35, y - t * 1.1, { a: 0.9 * (1 - t * t) }); } };
    if (b.owner && (g.tick - b.sack < 160 || b.siege > 1)) for (let i = 0; i < 4; i++) { const h = p.houses[i * 2 + 1]; if (!h || i * 2 + 1 >= n) continue; put('feu' + (still ? 0 : (T * 9 + i) % 3 | 0), h.x, h.y - 0.35); puff(h.x, h.y - 0.8, 'suie', i * 0.23); }
    if (L.ferme > 2) { const f = F0[1]; if (f) put('aile' + (still ? 0 : (T * 5) % 3 | 0), f.x, f.y - px(13)); } if (z < 7) return;
    if (L.forge) puff(p.lot.forge[0] + px(3), p.lot.forge[1] - px(19), 'suie', 0.1); for (let i = 2; i < n; i += 9) { const h = p.houses[i]; puff(h.x + 0.15, h.y - 0.85, 'fumee', i * 0.37 % 1); }
    // passants : ils suivent les rues
    const walk = b._px && b._px.walk, w = Math.min(24, 3 + (b.pop / 300 | 0)), rad = extent(b, p) - 0.5; for (let i = 0; i < w; i++) { const a = p.ax[i % p.ax.length], q = rng(b.seed + i * 77), sp = 0.012 + q() * 0.02, ph = q() * 2, t = still ? ph % 1 : (T * sp + ph) % 2, u = t > 1 ? 2 - t : t, r = 0.35 + u * (rad - 0.35), o = (q() - 0.5) * 0.2, x = Math.cos(a) * r - Math.sin(a) * o, y = Math.sin(a) * r + Math.cos(a) * o + 0.05; if (walk && walk[i % p.ax.length] && walk[i % p.ax.length][r * U | 0]) put('gens' + i % 6 + (still ? 0 : (T * 5 + i) % 2 | 0), x, y, { flip: (t > 1) !== (Math.cos(a) < 0) }); }
    if (L.camp) for (let i = 0; i < 1 + L.camp * 2; i++) put('s' + (i % 3) + (still ? 1 : (T * 1.6 + i * 1.3) % 4 | 0), p.camp[0] - 0.8 + (i % 4) * 0.42, p.camp[1] + 0.02 + (i / 4 | 0) * 0.3, { col });
    if (L.ferme > 1 && F0[2]) for (let i = 0; i < 6; i++) { const f = F0[2], q = rng(b.seed + i), s = still ? 0 : Math.sin(T * 0.13 + i * 3); put('mouton', f.x + (q() - 0.5) * f.w * 1.5 + s * 0.12, f.y + (q() - 0.5) * f.h * 1.3, { flip: s > 0 }); }
    if (L.port && p.quay) p.quay.berths.slice(0, L.port).forEach((q, i) => put('cogue' + (still ? 0 : (T * 1.5 + i) % 2 | 0), px(q[0]), px(q[1]), { flip: i % 2 }));
  }
  /* Prairie, sable ou neige sous les images de l'interface */
  meadow(P, se, cul, sea) {
    const isl = STYLE[cul].isl, G = ramp(isl ? [[206, 184, 122], [216, 188, 124], [206, 176, 116], [198, 178, 130]][se] : [[142, 168, 82], [160, 172, 86], [184, 156, 88], [216, 220, 220]][se]), pale = mix(G[2], G[3], 0.5), herbe = mix(G[2], G[1], 0.55), E = ramp([62, 124, 146]), fleur = se < 1 ? [250, 236, 190] : null;
    for (let y = -P.oy; y < P.h - P.oy; y++) for (let x = -P.ox; x < P.w - P.ox; x++) { const n = hash(x, y, 3), s = soft(x / 9 + 50, y / 9 + 50, 4), w = sea && sea(x, y); if (w) { P.set(x, y, w > 1 ? tone(ramp([214, 198, 148]), 2) : hash(x >> 2, y, 6) < 0.07 ? mix(E[2], E[3], 0.6) : s > 0.6 ? E[2] : mix(E[2], E[1], 0.35)); continue; } P.set(x, y, s > 0.62 ? pale : G[2]); if (hash(x, y - 1, 3) < 0.014 || n < 0.014 || hash(x - 1, y - 1, 3) < 0.014) P.set(x, y, herbe); else if (fleur && !isl && n > 0.995) P.set(x, y, fleur); }
  }
  /* Un tableau de pixels sur un canevas, agrandi sans flou */
  show(cv, P, w, h, k, col) { const d = 2, c = cv.getContext('2d'); cv.width = w * d; cv.height = h * d; c.imageSmoothingEnabled = false; const s = P.canvas(col); c.drawImage(s, Math.round(w * d / 2 - P.ox * k * d), Math.round(h * d / 2 - P.oy * k * d), P.w * k * d, P.h * k * d); return cv; }
  portrait(cv, g, b, w, h) {
    const p = plan(g, b), se = this.here(g, b), e = extent(b, p), k = Math.max(1, Math.min(3, Math.floor(h / (e * 1.45 * U)))), W = Math.ceil(w / k / 2) + 2, H = Math.ceil(h / k / 2) + 2, S = new Pix(W * 2, H * 2, W, H), sh = shore(g), sea = (x, y) => [0, 2, 1, 1][sh.at(b.x * TX + 6 + x, b.y * TX + 6 + y)];
    this.meadow(S, se, b.cul, sea); const cap = !!(b.owner && g.players[b.owner].capital === g.bAt[b.i]), wk = b.work, V = paint(g, b, p, se, { cap, core: k > 1 && e < 5 ? 0 : 0, work: wk ? { k: wk.k, l: Math.min(3, b.bld[wk.k] + 1), pr: 0.5 } : null, still: 1 }), st = STYLE[b.cul], libre = (x, y) => [[-5, 0], [0, 0], [5, 0], [0, -7]].every(([i, j]) => !V.full(Math.round(x) + i, Math.round(y) + j) && !sea(x + i | 0, y + j | 0));
    // un bois clair tout autour, sans jamais mordre sur la ville
    const q = rng(b.seed + 5), L = []; for (let i = 0; i < 90; i++) { const x = (q() * 2 - 1) * W, y = (q() * 2 - 1) * H, s = (q() * 99) | 0, r = 3 + (q() * 2 | 0); if (Math.hypot(x, y) > (e + 0.5) * U && libre(x, y)) L.push([y, X.tree(r, st.isl && se === 3 ? 0 : se, s, st.trees[s & 3]), x]); } L.sort((a, c) => a[0] - c[0]); for (const [y, s, x] of L) S.put(s, x, y);
    S.put(V, 0, 0); if (b.owner) S.put(X.atlas.art.etendard0, p.lot.donjon[0] * U + (cap ? 0 : 3), p.lot.donjon[1] * U - (cap ? st.isl || st.byz ? 28 : 35 : 2), { col: this.dye || [178, 52, 42] }); return this.show(cv, S, w, h, k);
  }
  /* Vignette d'un bâtiment, au niveau l */
  thumb(k, l, cul, w, h) {
    const cv = document.createElement('canvas'), st = STYLE[cul]; l = Math.max(1, l); const P = new Pix(240, 160, 120, 100), W = 120, base = 3; let seul = 1;
    if (k === 'fort') { P.put(X.castle(l, cul, 0), 0, 0); seul = 0; } else if (k === 'ferme') { [[-10, -5], [10, -7], [3, 7]].forEach(([x, y], i) => X.field(P, { x, y, w: 10, h: 5.5, a: -0.12, t: i, n: 4 }, 1, 0)); P.put(X.prop('meule'), 17, 8); if (l > 1) P.put(BUILD.grange(1, st, 0), -10, 4); if (l > 2) P.put(BUILD.moulin(1, st, 0), 10, 3).put(X.atlas.art.aile1, 10, -10); seul = 0; }
    else if (k === 'port') { for (const q of quay(P, l, st, { x: -0.1, y: 0, a: Math.PI / 2 }, 0)) P.put(...q); P.put(X.atlas.art.cogue0, l === 1 ? 10 : 6, 13); } else if (k === 'murailles') { const S = l === 1 ? ramp(WOOD) : ramp(mix(st.stone, [158, 152, 144], 0.25)), hh = l === 1 ? 5 : l === 3 ? 9 : 7; X.rampart(P, [-W, base - 3], [W, base - 3], hh, S, l === 1); P.put(X.gate(l === 1, S, l === 3 && !st.isl ? 'pyr' : 'cren', ramp(st.byz ? st.roofs[0] : st.church), 0), 0, base - 2); if (l > 1) for (const x of [-15, 15]) P.put(X.turret(l === 3 ? 7 : 5, hh + 4, S), x, base - 1); }
    else if (k === 'ville') { const q = rng(4); [[-14, -9], [1, -13], [14, -8], [-9, 0], [10, 1], [-17, 7], [-1, 11], [16, 11]].forEach(([x, y], i) => P.put(X.dwelling({ w: 0.45 + q() * 0.17, o: i % 2, a: q(), c: q(), f: i % 3 ? 0.9 : 0.1 }, i === 1 || i === 4 || i === 6, st, 0, i * 5 + 1), x, y + 5)); P.put(X.prop('puits'), 0, 4); P.put(X.tree(3, 1, 2, st.trees[0]), -21, 0); P.put(X.tree(3, 1, 1, st.trees[1]), 23, 4); seul = 0; } else { P.put(BUILD[k](l, st, 0), 0, 0); seul = k !== 'camp' && k !== 'marche'; }
    // on cadre au plus juste sur ce qui est dessiné, puis on pose le tout sur l'herbe avec son ombre
    const B = k === 'port' ? { l: -22, r: 22, t: -27, b: 24 } : k === 'murailles' ? { l: -20, r: 21, t: l === 3 && !st.isl ? -23 : -19, b: 6 } : k === 'ville' ? { l: -21, r: 22, t: -24, b: 17 } : body(P), f = Math.max(0.5, Math.min(4, Math.floor(Math.min(w * 0.96 / (B.r - B.l + 3), h * 0.94 / (B.b - B.t + 3)) * 2 + 0.3) / 2)), S = new Pix(2 * Math.ceil(w / f / 2) + 2, 2 * Math.ceil(h / f / 2) + 2, Math.ceil(w / f / 2) + 1, Math.ceil(h / f / 2) + 1), x0 = -Math.round((B.l + B.r) / 2), y0 = -Math.round((B.t + B.b) / 2);
    this.meadow(S, 1, cul, k === 'port' ? (x, y) => y - y0 > -2 ? y - y0 > 0 ? 1 : 2 : 0 : null); if (seul && k !== 'port') { const D = new Set(); for (let y = -P.oy; y < 0; y++) for (let x = -W; x < W; x++) if (P.full(x, y)) D.add(Math.round(y * -0.2) * 999 + x + Math.round(y * -0.5)); for (const v of D) { const y = Math.round(v / 999), x = v - y * 999; S.set(x + x0, y + y0 + (k === 'murailles' ? 1 : 0), [30, 22, 44], 92); } }
    S.put(P, x0, y0); return this.show(cv, S, w, h, f);
  }
  /* Ce qu'on va bâtir, posé sur la carte à sa vraie taille : un canevas d'un pixel par pixel de terrain */
  ghost(type, cul) { const P = new Pix(80, 80, 40, 46); if (type === 'fort') P.put(X.castle(1, cul, 0), 0, 0); else { const st = STYLE[cul]; P.put(X.tree(3, 1, 1, st.trees[0]), -19, -7); [[-10, -8], [6, -11], [13, 0], [-13, 5], [2, 12]].forEach(([x, y], i) => P.put(X.dwelling({ w: 0.5, o: i % 2, a: i / 5, c: i / 5, f: 0.9 }, 0, st, 0, i), x, y)); P.put(X.prop('puits'), 0, 1); P.put(X.tree(3, 1, 2, st.trees[1]), 15, 11); } return { cv: P.canvas(), ox: 40, oy: 46 }; }
}
root.FeodalisVillages = { Villages, shore, moat, plan, paint, extent, housesFor, shown, bed, BANK, STYLE, K, U, rgb };
})(self);
