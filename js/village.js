/* Féodalis — les villes, en pixel art.
   Le plan de chaque ville naît de sa graine et de son terrain ; ce qu'on en voit dépend de ses habitants et de ses bâtiments.
   Une ville est peinte en une tuile de pixels à l'échelle du terrain, que la carte absorbe avec sa lumière, sa neige et sa brume. */
(function (root) {
'use strict';
const { R } = root.Feodalis, X = root.FeodalisPixel, { TX, Pix, ramp, tone, mix, rng, hash, SNOW, WOOD, STYLE, SIZE, BUILD } = X;
const K = 1.35, U = K * TX;                       // une unité de plan : K cases, soit U pixels
const rgb = c => `rgb(${c.map(v => Math.max(0, Math.min(255, v)) | 0).join(',')})`;

/* ---------- Plan d'une ville ---------- */
const WALL = [0, 2.35, 2.7, 4.25], plans = new WeakMap();
/* Combien de maisons pour tant d'habitants */
const housesFor = pop => Math.min(118, Math.round(0.27 * Math.pow(pop, 0.625)));
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/* Directions dans lesquelles les routes ouvertes quittent la ville */
function bearings(g, b, k) { const L = []; for (const q of g.roads) if (q.lv && (q.a === k || q.b === k)) { const n = q.path.length, c = q.a === k ? q.path[Math.min(n - 1, 6)] : q.path[Math.max(0, n - 7)]; L.push(Math.atan2(((c / g.w) | 0) - b.y, c % g.w - b.x)); } return L; }
/* Une route de plus : la rue s'ouvre, les quelques maisons qui gênent disparaissent, le reste de la ville ne bouge pas */
function reroad(g, b, p) { p.links = b.links || 0; for (const a of bearings(g, b, g.bAt[b.i])) { if (p.ax.some(z => turn(z, a) < 0.4)) continue; p.ax.splice(p.roads, 0, a); p.roads++; const off = (x, y) => x * Math.cos(a) + y * Math.sin(a) < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); p.houses = p.houses.filter(h => off(h.x, h.y) > 0.3); p.trees = p.trees.filter(t => off(t[0], t[1]) > 0.25); p.fields = p.fields.filter((f, i) => i < 2 || off(f.x, f.y) > f.h + 0.2); p.seen = null; p.rise = []; } }
function plan(g, b) {
  let p = plans.get(b); if (p) { if (p.links !== (b.links || 0)) reroad(g, b, p); return p; } const r = rng(b.seed), land = (x, y) => { const u = Math.floor(b.x + 0.5 + x * K), v = Math.floor(b.y + 0.5 + y * K); if (u < 0 || v < 0 || u >= g.w || v >= g.h) return false; const i = v * g.w + u; return g.ter[i] >= 2; };
  const ax = []; const k = g.bAt[b.i]; for (const a of bearings(g, b, k)) if (!ax.some(z => turn(z, a) < 0.4)) ax.push(a);
  const roads = ax.length; const a0 = r() * 6.28; for (let i = 0; ax.length < 3 && i < 12; i++) { const a = a0 + i * 2.1; if (!ax.some(z => Math.abs(Math.atan2(Math.sin(z - a), Math.cos(z - a))) < 1)) ax.push(a); }
  let quay = null; if (b.dock >= 0) { const dx = (b.dock % g.w - b.x) / K, dy = (((b.dock / g.w) | 0) - b.y) / K, d = Math.hypot(dx, dy) || 1; let t = 0; while (t < d && land(dx / d * t, dy / d * t)) t += 0.15; quay = { x: dx / d * t, y: dy / d * t, a: Math.atan2(dy, dx) }; ax.push(quay.a); }
  // parcelles réservées
  const res = [[-0.95, 0.95, -0.35, 0.85], [-1.15, 1.0, -1.75, -0.5], [0.95, 1.95, -0.45, 0.5], [-2.1, -1.0, -0.55, 0.6], [0.6, 1.85, 0.95, 1.7]], used = [], hit = (x, y, m) => res.some(q => x > q[0] - m && x < q[1] + m && y > q[2] - m * 0.4 && y < q[3] + m);
  const near = (x, y, d) => used.some(u => Math.abs(u[0] - x) < d && Math.abs(u[1] - y) < d * 0.82), offRoad = (x, y) => Math.min(...ax.map(a => { const t = x * Math.cos(a) + y * Math.sin(a); return t < 0 ? 9 : Math.abs(-x * Math.sin(a) + y * Math.cos(a)); }));
  // camp et champs, hors les murs, à l'écart des routes
  const wide = (x, y, w, h) => land(x, y) && land(x - w, y - h) && land(x + w, y - h) && land(x - w, y + h * 0.5) && land(x + w, y + h * 0.5); let camp = null; for (let i = 0; i < 40 && !camp; i++) { const a = r() * 6.28, d = 5.5 + (i > 20 ? r() * 1.4 : r() * 0.5), x = Math.cos(a) * d, y = Math.sin(a) * d; if (wide(x, y - 0.2, 1, 0.7) && offRoad(x, y) > 1.2) camp = [x, y]; } if (!camp) camp = [r() < 0.5 ? 5.2 : -5.2, 0.6];
  const fields = []; for (let i = 0; i < 260 && fields.length < 11; i++) { const d = 3.5 + Math.sqrt(r()) * 3.9, a = r() * 6.28, x = Math.cos(a) * d, y = Math.sin(a) * d, w = 0.85 + r() * 0.5, h = 0.55 + r() * 0.35; if (!wide(x, y, w, h) || offRoad(x, y) < h + 0.35 || Math.hypot(x - camp[0], y - camp[1]) < 2.3 || fields.some(f => Math.hypot((f.x - x), (f.y - y) * 1.25) < 1.95)) continue; const na = ax.slice().sort((p, q) => Math.abs(Math.sin(p - a)) - Math.abs(Math.sin(q - a)))[0]; fields.push({ x, y, w, h, a: Math.atan(Math.tan(na)) * 0.55 + (r() - 0.5) * 0.3, t: (r() * 4) | 0, n: 4 + (r() * 4 | 0) }); } fields.sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
  // maisons : le long des rues d'abord, puis en anneaux
  const cand = []; for (const a of ax) for (let t = 1.05; t < 7; t += 0.5) for (const s of [-1, 1]) cand.push([Math.cos(a) * t - Math.sin(a) * s * 0.5, Math.sin(a) * t + Math.cos(a) * s * 0.46 + 0.1, -0.55]); for (let d = 0.95; d < 6.7; d += 0.5) { const n = Math.round(6.28 * d / 0.58); for (let i = 0; i < n; i++) { const a = 6.28 * (i + (r() - 0.5) * 0.3) / n; cand.push([Math.cos(a) * d + (r() - 0.5) * 0.12, Math.sin(a) * d * 0.94 + (r() - 0.5) * 0.12, 0]); } }
  cand.forEach(q => { q[3] = Math.hypot(q[0], q[1]) + q[2] + r() * 0.55; }); cand.sort((p, q) => p[3] - q[3]); const houses = [], ring = (d, w) => Math.abs(d - w) < 0.36;
  for (const [x, y] of cand) { const d = Math.hypot(x, y); if (houses.length >= 118) break; if (!land(x, y) || !land(x, y - 0.3) || hit(x, y, 0.22) || near(x, y, 0.58) || ring(d, WALL[2]) || ring(d, WALL[3]) || offRoad(x, y) < 0.3) continue; if (d > 3.3 && fields.slice(0, 8).some(f => d > 4.6 && Math.abs(f.x - x) < f.w + 0.25 && Math.abs(f.y - y) < f.h + 0.25)) continue; if (Math.hypot(x - camp[0], y - camp[1]) < 1.5) continue; used.push([x, y]); houses.push({ x, y, w: 0.45 + r() * 0.17, d: 0.42 + r() * 0.15, h: 0.22 + r() * 0.08, o: r() < 0.5 ? 1 : 0, a: r(), c: r(), f: r() }); }
  const enc = [0, 1, 2, 3].map(l => { if (!l) return null; const R0 = WALL[l], n = l === 3 ? 16 : 11, v = []; for (let i = 0; i < n; i++) { const a = 6.283 * (i + 0.5) / n, d = R0 * (1 + (r() - 0.5) * 0.06), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.95; v.push([x, y, land(x, y) && land(x * 0.93, y * 0.93)]); } return v; });
  const trees = []; for (let i = 0; i < 60 && trees.length < 16; i++) { const a = r() * 6.28, d = 1.3 + r() * 5, x = Math.cos(a) * d, y = Math.sin(a) * d; if (land(x, y) && !near(x, y, 0.45) && !hit(x, y, 0) && offRoad(x, y) > 0.35 && !fields.some(f => Math.abs(f.x - x) < f.w && Math.abs(f.y - y) < f.h)) trees.push([x, y, 0.13 + r() * 0.08]); }
  const river = []; for (let v = -12; v <= 12; v++) for (let u = -12; u <= 12; u++) { const x = b.x + u, y = b.y + v, i = y * g.w + x; if (x < 1 || y < 1 || x >= g.w - 1 || y >= g.h - 1 || !g.riv[i]) continue; let n = 0; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (g.riv[i + dx + dy * g.w] && (dx * dy === 0 || !g.riv[i + dx] && !g.riv[i + dy * g.w])) { river.push([u / K, v / K, (u + dx) / K, (v + dy) / K]); n++; } if (!n) river.push([u / K, v / K, u / K + 0.01, v / K]); }
  p = { river, ax, roads, houses, fields, camp, enc, trees, quay, land, links: b.links || 0, seen: p ? p.seen : null, rise: p ? p.rise : [], cv: null }; plans.set(b, p); return p;
}
const nField = l => [0, 4, 7, 10][l];
function extent(b, p) { const n = housesFor(b.pop); let m = 1.9; for (let i = 0; i < Math.min(n, p.houses.length); i++) m = Math.max(m, Math.hypot(p.houses[i].x, p.houses[i].y) + 0.5); if (b.bld.murailles) m = Math.max(m, WALL[b.bld.murailles] + 0.3); return m; }
/* Bruit doux, pour les taches de terre et d'herbe */
const soft = (x, y, s) => { const u = Math.floor(x), v = Math.floor(y), f = x - u, g = y - v, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(u, v, s) * (1 - a) + hash(u + 1, v, s) * a) * (1 - b) + (hash(u, v + 1, s) * (1 - a) + hash(u + 1, v + 1, s) * a) * b; };
/* Ouvrage de pierre ou de bois jeté sur l'eau, d'un point à l'autre */
function deck(P, x0, y0, x1, y1, w, R) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l; for (const pass of [0, 1]) for (let t = -2; t <= l + 2; t += 0.5) for (let o = -w; o <= w; o += 0.5) { const x = Math.round(x0 + ux * t - uy * o), y = Math.round(y0 + uy * t + ux * o); if (!pass) { P.set(x, y + 2, [24, 26, 44], 130); continue; } const e = Math.abs(o) > w - 0.8; P.set(x, y - (e ? 1 : 0), tone(R, e ? (o < 0 ? 4 : 2) : Math.floor(t + 50) % 3 ? 3 : 2)); if (e) P.set(x, y, tone(R, 1)); } }

/* ---------- Une ville entière dans une tuile ----------
   o.cap : capitale ; o.rise : maisons qu'on élève ; o.work : chantier { k, l, pr } ; o.core : sans les champs */
function paint(g, b, p, se, o = {}) {
  const st = STYLE[b.cul], sn = se === 3 && !st.isl, n = Math.min(housesFor(b.pop), p.houses.length), t = g.tier(b), up = Math.round(n * [0, 0.12, 0.4, 0.68, 0.9][t]), L = Object.assign({}, b.bld), W = o.work, rad = Math.max(1.3, extent(b, p) - 0.35);
  // étendue utile de la tuile
  const F = []; if (!o.core) { const k = nField(L.ferme), k2 = W && W.k === 'ferme' ? nField(W.l) : k; for (const f of p.fields) { if (F.length >= k2) break; if (L.murailles === 3 && Math.hypot(f.x, f.y) < 5.4) continue; F.push([f, F.length < k ? 1 : Math.max(0, Math.min(1, W.pr * (k2 - k) - (F.length - k)))]); } }
  let ext = rad + 1.2; for (const [f] of F) ext = Math.max(ext, Math.abs(f.x) + f.w + 0.4, Math.abs(f.y) + f.w + 0.4); const camp = !o.core && (L.camp || W && W.k === 'camp'); if (camp) ext = Math.max(ext, Math.abs(p.camp[0]) + 1.4, Math.abs(p.camp[1]) + 1.4); if (p.quay && (L.port || W && W.k === 'port') && !o.core) ext = Math.max(ext, Math.abs(p.quay.x) + 2.6, Math.abs(p.quay.y) + 2.6); if (L.eglise > 1) ext = Math.max(ext, 3.7);
  const H = Math.ceil(Math.min(9.4, ext) * U), P = new Pix(H * 2, H * 2, H, H), D = P.d, w2 = H * 2, at = (x, y) => [Math.round(x * U), Math.round(y * U)];
  // l'eau : la rivière garde son lit
  const water = new Uint8Array(w2 * w2), rw = 0.5 * TX; for (const q of p.river) { const [x0, y0] = at(q[0], q[1]), [x1, y1] = at(q[2], q[3]), l = Math.max(1, Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= l; k += 3) { const cx = x0 + (x1 - x0) * k / l + H, cy = y0 + (y1 - y0) * k / l + H; for (let y = Math.max(0, cy - rw | 0); y < Math.min(w2, cy + rw + 1); y++) for (let x = Math.max(0, cx - rw | 0); x < Math.min(w2, cx + rw + 1); x++) if (Math.hypot(x - cx, y - cy) < rw) water[y * w2 + x] = 1; } }
  const cn = Math.ceil(H / TX) + 2, cw = cn * 2 + 1, cells = new Uint8Array(cw * cw); for (let v = -cn; v <= cn; v++) for (let u = -cn; u <= cn; u++) { const X1 = b.x + u, Y1 = b.y + v; if (X1 >= 0 && Y1 >= 0 && X1 < g.w && Y1 < g.h && g.ter[Y1 * g.w + X1] >= 2) cells[(v + cn) * cw + u + cn] = 1; }
  const land = (x, y) => cells[(Math.floor(y / TX + 0.5) + cn) * cw + Math.floor(x / TX + 0.5) + cn] === 1, dry = (x, y) => land(x, y) && !water[(y + H) * w2 + x + H];
  for (const [f, part] of F) if (part > 0) X.field(P, { x: f.x * U, y: f.y * U, w: f.w * U, h: f.h * U, a: f.a, t: f.t, n: f.n }, se, sn, dry, part);
  // sol battu, rues et place : le bord se perd dans l'herbe, pixel après pixel
  const soil = ramp(sn ? [206, 200, 192] : st.isl ? [206, 172, 118] : [176, 142, 96]), way = ramp(sn ? [224, 220, 212] : st.isl ? [226, 196, 142] : [206, 174, 122]), pave = ramp(sn ? [216, 216, 216] : mix(st.stone, [196, 186, 166], 0.4)), R1 = Math.ceil((rad + 1) * U), thick = [0.34, 0.5, 0.72, 0.86, 0.95][t], core = [0.55, 0.62, 0.8, 0.95, 1][t];
  const lim = p.ax.map((a, i) => { let m = (i < p.roads || p.quay && i === p.ax.length - 1) ? rad + 0.55 : rad * 0.85; while (m > 1 && !p.land(Math.cos(a) * m, Math.sin(a) * m)) m -= 0.2; if (t < 2) for (let r = 0.4; r < m; r += 0.1) if (!p.land(Math.cos(a) * r, Math.sin(a) * r)) m = r; return [Math.cos(a), Math.sin(a), m]; });
  const edge = Float32Array.from({ length: 256 }, (_, i) => { const q = (i - 128) / 40.7437, k = b.seed % 628 / 100; return rad * (1 + 0.09 * Math.sin(q * 3 + k) + 0.05 * Math.sin(q * 7 + k * 2)); });
  for (let y = -R1; y <= R1; y++) for (let x = -R1; x <= R1; x++) {
    const u = x / U, v = y / U, d = Math.sqrt(u * u + v * v / 0.8836); if (d > rad * 1.2 + 0.4 || !dry(x, y)) continue; const e = d / edge[(Math.atan2(v, u) * 40.7437 + 128) & 255], n1 = hash(x, y, b.seed); let col = null, a = 255;
    if (e < 1.12 && n1 > (e - 0.72) * 2.4 && soft(x / 11 + 90, y / 11 + 90, b.seed) < thick * (1.45 - 0.75 * e) + (e < 0.35 ? 0.3 : 0)) { col = tone(soil, n1 < 0.1 ? 1 : n1 > 0.93 ? 3 : 2); a = e < 0.75 ? 236 : 196; }
    let s = 9; for (const [c, z, m] of lim) { const k = u * c + v * z; if (k > 0 && k < m) s = Math.min(s, Math.abs(-u * z + v * c)); } if (t > 1) s = Math.min(s, Math.abs(d - 2.02) + 0.06);
    if (s < 0.16 + (n1 - 0.5) * 0.09) { col = t > 2 && e + n1 * 0.25 < 1.02 ? tone(pave, (x + (y & 1) * 2) % 4 === 0 || y % 3 === 0 && n1 < 0.4 ? 1 : n1 > 0.85 ? 3 : 2) : tone(way, n1 < 0.14 ? 1 : n1 > 0.88 ? 3 : 2); a = 250; }
    const p1 = u / 0.95, p2 = (v - 0.25) / 0.62, pl = Math.sqrt(p1 * p1 + p2 * p2) / core; if (pl < 1 + (n1 - 0.5) * 0.12) { col = t > 1 ? tone(pave, pl > 0.93 ? 1 : (x + (((y / 3) | 0) & 1) * 2 + 400) % 5 === 0 || (y + 400) % 3 === 0 ? 1 : n1 > 0.88 ? 3 : 2) : tone(way, n1 < 0.12 ? 1 : n1 > 0.88 ? 3 : 2); a = 252; }
    if (col) { const i = ((y + H) * w2 + x + H) * 4; if (D[i + 3] && a < 255) P.set(x, y, col, a); else { D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = a; } }
  }
  // les ponts des rues, à partir du bourg
  if (p.river.length && t > 1) for (const a of p.ax) { const ux = Math.cos(a) * U, uy = Math.sin(a) * U; let on = -1; for (let r = 0; r < rad + 0.6; r += 0.04) { const x = Math.round(ux * r), y = Math.round(uy * r), w = Math.abs(x) < H && Math.abs(y) < H && water[(y + H) * w2 + x + H]; if (w && on < 0) on = r; if (!w && on >= 0) { if (r - on < 2.4) deck(P, ux * on, uy * on, ux * r, uy * r, 3, ramp(st.stone)); on = -1; } } }
  // tout ce qui se dresse, trié du fond vers l'avant
  const I = [], art = X.atlas.art, add = (y, s, x, q) => { const [u, v] = at(x, y); if (Math.abs(u) < H - 4) I.push([v, s, u, q || {}]); }, scaf = (x, y, w, q) => add(y + 0.02, art[w < 8 ? 'ech0' : w < 13 ? 'ech1' : 'ech2'], x, Object.assign({ flat: 1 }, q)), rise = o.rise || [];
  for (let i = 0; i < n; i++) { const h = p.houses[i], r = rise.includes(i), H1 = X.dwelling(h, i < up, st, sn, b.seed + i * 7); add(h.y, H1, h.x, r ? { top: 6 } : 0); if (r) scaf(h.x, h.y, 5, { top: 11 }); }
  for (const [x, y, r] of p.trees) if (Math.hypot(x, y) > rad * 0.55 || t < 3) add(y, X.tree(Math.max(2, Math.round(r * U * 1.25)), st.isl && se === 3 ? 0 : se, (x * 99) | 0), x);
  const spot = { eglise: [-0.08, -0.62], marche: [0, 0.12], guilde: [1.42, 0.42], forge: [1.2, 1.55], camp: p.camp };
  for (const k in spot) { const now = L[k] || 0, w = W && W.k === k, l = w ? W.l : now; if (!l || k === 'camp' && o.core) continue; const [x, y] = spot[k], S = SIZE[k][l - 1]; if (w) { if (now && W.pr < 0.2) add(y, BUILD[k](now, st, sn), x); else add(y, BUILD[k](l, st, sn), x, { top: Math.max(2, S[1] * W.pr), flat: k === 'camp' }); scaf(x, y, S[0], { top: Math.max(6, S[1] * Math.min(1, W.pr + 0.35)) }); } else add(y, BUILD[k](l, st, sn), x, { flat: k === 'camp' }); }
  if (o.cap) add(0.5, BUILD.donjon(1, st, sn), -1.52); if (!o.core && F.length) { if (L.ferme > 1) { const f = F[0][0]; add(f.y - f.h * 0.4, BUILD.grange(1, st, sn), f.x * 0.98 + 0.2); } if (L.ferme > 2 && F[1]) add(F[1][0].y, BUILD.moulin(1, st, sn), F[1][0].x); }
  const enc = W && W.k === 'murailles' ? [L.murailles, W.l] : [L.murailles, 0]; for (const l of enc[0] === 3 ? [2, 3] : enc[0] ? [enc[0]] : []) if (!(enc[1] && enc[1] < 3 && W.pr > 0.02)) enceinte(p, l, st, I, 1); if (enc[1]) enceinte(p, enc[1], st, I, W.pr);
  // ombres portées au sud-est, une seule fois par pixel
  const dark = new Uint8Array(w2 * w2); for (const [v, s, u, q] of I) if (s.w && !q.flat) for (let j = 0; j < s.oy; j++) { const h = s.oy - j; if (q.top != null && h > q.top) continue; for (let i = 0; i < s.w; i++) if (s.d[(j * s.w + i) * 4 + 3] > 200) { const x = u + i - s.ox + Math.round(h * 0.5) + H, y = Math.round(v) + Math.round(h * 0.2) + H; if (x >= 0 && y >= 0 && x < w2 && y < w2) dark[y * w2 + x] = 1; } }
  for (let i = 0; i < dark.length; i++) if (dark[i] && !water[i]) { const k = i * 4; if (D[k + 3] > 120) { D[k] *= 0.62; D[k + 1] *= 0.6; D[k + 2] *= 0.68; } else { D[k] = 30; D[k + 1] = 22; D[k + 2] = 44; D[k + 3] = 92; } }
  // base[] : la ligne de sol de ce qui est dessiné là ; un passant qui marche derrière une maison disparaît derrière elle
  const base = new Int16Array(w2 * w2).fill(-9999); I.sort((a, c) => a[0] - c[0]); for (const [v, s, u, q] of I) { if (typeof s === 'function') { s(P); continue; } P.put(s, u, v, q); for (let j = 0; j < s.h; j++) { const y = Math.round(v) + j - s.oy + H; if (y < 0 || y >= w2) continue; for (let i = 0; i < s.w; i++) if (s.d[(j * s.w + i) * 4 + 3] > 200) { const x = Math.round(u) + i - s.ox + H; if (x >= 0 && x < w2) base[y * w2 + x] = Math.round(v); } } }
  P.walk = p.ax.map(a => { const c = Math.cos(a), z = Math.sin(a), A = new Uint8Array(140); for (let r = 0; r < 140; r++) { const x = Math.round(c * r) + H, y = Math.round(z * r + 0.05 * U) + H; let ok = x > 1 && x < w2 - 1 && y > 8 && y < w2; for (const j of [1, 4, 8]) if (ok && base[(y - j) * w2 + x] > y - H) ok = false; A[r] = ok ? 1 : 0; } return A; });
  if (p.quay && !o.core && (L.port || W && W.k === 'port')) quay(P, W && W.k === 'port' && W.pr > 0.5 ? W.l : Math.max(1, L.port || 0), st, p.quay, sn);
  return P;
}
/* L'enceinte s'élève par pans : pr va de 0 à 1 */
function enceinte(p, l, st, I, pr) {
  const V = p.enc[l], n = V.length, wood = l === 1, S = wood ? ramp(WOOD) : ramp(mix(st.stone, [158, 152, 144], 0.25)), h = wood ? 5 : l === 3 ? 9 : 7, pt = q => [Math.round(q[0] * U), Math.round(q[1] * U)];
  for (let i = 0; i < n; i++) { const a = V[i], c = V[(i + 1) % n]; if (!a[2] || !c[2] || pr * n < i) continue; const A = pt(a), C = pt(c), an = Math.atan2((a[1] + c[1]) / 2, (a[0] + c[0]) / 2), gate = p.ax.some(z => turn(z, an) < Math.PI / n), up = Math.min(1, pr * n - i);
    I.push([(A[1] + C[1]) / 2 + 1, P => X.rampart(P, A, C, h, S, wood, pr >= 1 ? 1 : up * 0.98), 0, {}]); if (pr < 1 && up < 1) continue; if (gate) I.push([(A[1] + C[1]) / 2 + 2, X.gate(wood, S), Math.round((A[0] + C[0]) / 2), { flat: 1 }]); if (!wood) I.push([A[1] + 1.5, X.turret(l === 3 ? 7 : 5, h + 4, S), A[0], {}]); }
}
function quay(P, l, st, q, sn) {
  const ux = Math.cos(q.a), uy = Math.sin(q.a), px = -uy, py = ux, x = q.x * U, y = q.y * U, at = (o, d) => [x + px * o * U + ux * d * U, y + py * o * U + uy * d * U], S = ramp(st.stone);
  if (l > 2) for (let o = -1.2 * U; o <= 1.2 * U; o += 0.5) for (let d = -4; d <= 2; d += 0.5) { const X1 = Math.round(x + px * o + ux * d), Y1 = Math.round(y + py * o + uy * d), n = hash(X1, Y1, 5); P.set(X1, Y1, tone(S, d > 1.4 ? 1 : n < 0.15 ? 1 : n > 0.85 ? 3 : 2)); }
  X.pier(P, x, y, ux, uy, (1.1 + l * 0.15) * U, 3); if (l > 1) X.pier(P, ...at(0.78, 0), ux, uy, 0.95 * U, 3); if (l > 2) X.pier(P, ...at(-0.78, 0), ux, uy, 0.95 * U, 3);
  const shed = (o, s) => X.house({ w: 10, h: 5, rh: 6, wall: st.walls[1], roof: st.roofs[0], tex: 'planches', snow: sn, flat: st.flat === 1, s }), L = []; if (l > 1) L.push([at(0.75, -0.6), shed(1, 2)]); if (l > 2) { L.push([at(-0.8, -0.6), shed(1, 4)]); L.push([at(1.4, 0), X.lighthouse()]); } L.sort((a, b) => a[0][1] - b[0][1]); for (const [c, s] of L) P.put(s, ...c); if (l === 1) for (const [u, v] of [[0.3, -0.4], [0.42, -0.28]]) { const [a, c] = at(u, v); P.rect(Math.round(a), Math.round(c) - 2, 3, 3, tone(ramp(WOOD), 2)); P.rect(Math.round(a), Math.round(c) - 2, 3, 1, tone(ramp(WOOD), 4)); }
}

/* ---------- Tuiles en mémoire, vie des rues, images de l'interface ---------- */
class Villages {
  constructor() { this.budget = 0; }
  scale(z) { return z * K; }
  radius(g, b) { return b.type !== 'ville' ? 1.7 : extent(b, plan(g, b)); }
  season(g) { return ((g.tick / R.season) | 0) % 4; }
  /* La tuile d'une ville, repeinte quand quelque chose y change */
  tile(g, b, now) {
    const se = this.season(g), T = b.type !== 'ville', p = T ? null : plan(g, b), n = T ? 0 : housesFor(b.pop), wk = b.work, pr = wk ? Math.min(1, (g.tick - wk.t0) / (wk.t1 - wk.t0)) : 0, cap = !!(b.owner && g.players[b.owner].capital === g.bAt[b.i]);
    if (p) { if (p.seen != null && n > p.seen && n - p.seen < 5) for (let i = p.seen; i < n; i++) p.rise.push({ i, t: now }); p.seen = n; p.rise = p.rise.filter(q => now - q.t < 3600); }
    const key = T ? `${b.lvl}|${se === 3}|${wk ? 1 : 0}` : `${n}|${Object.values(b.bld).join('')}|${se}|${cap}|${g.tier(b)}|${p.links}|${wk ? wk.k + (pr * 5 | 0) : ''}|${p.rise.map(q => q.i).join()}`; let e = b._px;
    if (e && (e.key === key || this.budget <= 0)) { e.t = now; return e; } if (!e && this.budget <= -6) return null; this.budget -= n > 40 ? 2 : 1;
    let P; if (T) { const lv = Math.max(1, b.lvl); P = X.castle(lv, b.cul, se === 3 && !STYLE[b.cul].isl); if (wk) P.put(X.atlas.art.ech1, 0, 4, { a: 0.95 }); } else P = paint(g, b, p, se, { cap, rise: p.rise.map(q => q.i), work: wk ? { k: wk.k, l: Math.min(3, b.bld[wk.k] + 1), pr: ((pr * 5 | 0) + 0.5) / 5 } : null });
    // une seule fiche par lieu, toujours la même : elle possède sa texture. Deux fiches pour une texture, et le ménage de l'une effacerait l'image de l'autre.
    const q = e || (b._px = { ver: 0, tex: null }); q.key = key; q.P = P; q.walk = P.walk; q.t = now; q.ver++; return q;
  }
  /* rd : Renderer. Tracé adouci des routes. */
  smooth(g, r) {
    if (r.sm) return r.sm; let a = r.path.map(i => [i % g.w + 0.5, ((i / g.w) | 0) + 0.5]); const e = a.length - 1;
    for (let n = 0; n < 4; n++) a = a.map((t, k) => { if (!k || k === e) return t; const [p, q, u, v] = [a[Math.max(0, k - 2)], a[k - 1], a[k + 1], a[Math.min(e, k + 2)]]; return [(p[0] + 2 * q[0] + 2 * t[0] + 2 * u[0] + v[0]) / 8, (p[1] + 2 * q[1] + 2 * t[1] + 2 * u[1] + v[1]) / 8]; }); return r.sm = a;
  }
  spans(g, r) { const s = this.smooth(g, r), L = [], w = g.w; for (let k = 2; k < s.length - 2; k++) { const i0 = r.path[k], i1 = r.path[k - 1], dg = i0 % w !== i1 % w && ((i0 / w) | 0) !== ((i1 / w) | 0), wet = g.riv[i0] || dg && g.riv[((i0 / w) | 0) * w + i1 % w] && g.riv[((i1 / w) | 0) * w + i0 % w]; if (!wet) continue; const q = L[L.length - 1]; if (q && k - q[1] < 3) q[1] = k; else L.push([k, k]); } return L.map(([a, b]) => { const p = s[a - 1], q = s[Math.min(s.length - 1, b + 1)]; return { k: b, x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, a: Math.atan2(q[1] - p[1], q[0] - p[0]), l: Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.7 }; }); }
  /* Ce qui bouge dans une ville : bannières, fumées, passants, soldats, moutons, ailes, barques */
  life(g, rd, b, now, ui) {
    const z = rd.cam.z, T = now / 1000, still = ui.still, col = b.owner ? rd.colors[b.owner] : [150, 140, 124], cx = b.x + 0.5, cy = b.y + 0.5, F = (f, s = 0) => still ? 0 : (T * f + s) % 4 | 0; const put = (n, x, y, o) => rd.put(n, cx + x * K, cy + y * K, o), px = v => v / U;
    if (b.type !== 'ville') { if (b.lvl) put('etendard' + F(5), 0, px([0, -20, -30, -38][b.lvl]), { col }); return; }
    const p = plan(g, b), L = b.bld, cap = b.owner && g.players[b.owner].capital === g.bAt[b.i], n = Math.min(p.houses.length, housesFor(b.pop));
    if (cap) put('etendard' + F(5), -1.52, 0.5 - px(35), { col }); else if (b.owner) put('etendard' + F(5, 1), -1.35, 0.35, { col }); if (L.camp) put('fanion' + F(5, 2), p.camp[0] - 1.1, p.camp[1] - 0.6, { col });
    const puff = (x, y, k, s) => { if (still) return; for (let i = 0; i < 3; i++) { const t = (T * 0.3 + i / 3 + s) % 1; put(k + (t * 4 | 0), x + t * 0.35, y - t * 1.1, { a: 0.9 * (1 - t * t) }); } };
    if (b.owner && (g.tick - b.sack < 160 || b.siege > 1)) for (let i = 0; i < 4; i++) { const h = p.houses[(i * 7 + 3) % Math.max(1, n)]; if (!h) continue; put('feu' + (still ? 0 : (T * 9 + i) % 3 | 0), h.x, h.y - 0.35); puff(h.x, h.y - 0.8, 'suie', i * 0.23); }
    if (L.ferme > 2) { const f = p.fields[1]; if (f && !(L.murailles === 3)) put('aile' + (still ? 0 : (T * 5) % 3 | 0), f.x, f.y - px(13)); } if (z < 7) return;
    if (L.forge) puff(1.2 + px(3), 1.55 - px(19), 'suie', 0.1); for (let i = 2; i < n; i += 9) { const h = p.houses[i]; puff(h.x + 0.15, h.y - 0.85, 'fumee', i * 0.37 % 1); }
    // passants : ils suivent les rues
    const walk = b._px && b._px.walk, w = Math.min(24, 3 + (b.pop / 300 | 0)), rad = extent(b, p) - 0.5; for (let i = 0; i < w; i++) { const a = p.ax[i % p.ax.length], q = rng(b.seed + i * 77), sp = 0.012 + q() * 0.02, ph = q() * 2, t = still ? ph % 1 : (T * sp + ph) % 2, u = t > 1 ? 2 - t : t, r = 0.35 + u * (rad - 0.35), o = (q() - 0.5) * 0.2, x = Math.cos(a) * r - Math.sin(a) * o, y = Math.sin(a) * r + Math.cos(a) * o + 0.05; if (p.land(x, y) && (!walk || !walk[i % p.ax.length] || walk[i % p.ax.length][r * U | 0])) put('gens' + i % 6 + (still ? 0 : (T * 5 + i) % 2 | 0), x, y, { flip: (t > 1) !== (Math.cos(a) < 0) }); }
    if (L.camp) for (let i = 0; i < 1 + L.camp * 2; i++) put('s' + (i % 3) + (still ? 1 : (T * 1.6 + i * 1.3) % 4 | 0), p.camp[0] - 0.8 + (i % 4) * 0.42, p.camp[1] + 0.02 + (i / 4 | 0) * 0.3, { col });
    if (L.ferme > 1 && p.fields[2]) for (let i = 0; i < 6; i++) { const f = p.fields[2], q = rng(b.seed + i), s = still ? 0 : Math.sin(T * 0.13 + i * 3); put('mouton', f.x + (q() - 0.5) * f.w * 1.5 + s * 0.12, f.y + (q() - 0.5) * f.h * 1.3, { flip: s > 0 }); }
    if (L.port && p.quay) { const q = p.quay; for (let i = 0; i < L.port; i++) { const o = [0.36, 1.16, -1.12][i], d = 0.85; put('cogue' + (still ? 0 : (T * 1.5 + i) % 2 | 0), q.x + Math.cos(q.a) * d - Math.sin(q.a) * o, q.y + Math.sin(q.a) * d + Math.cos(q.a) * o, { flip: i % 2 }); } }
  }
  /* Prairie, sable ou neige sous les images de l'interface */
  meadow(P, se, cul, sea) { const isl = STYLE[cul].isl, G = ramp(isl ? [[206, 184, 122], [216, 188, 124], [206, 176, 116], [198, 178, 130]][se] : [[142, 168, 82], [160, 172, 86], [184, 156, 88], [216, 220, 220]][se]); for (let y = -P.oy; y < P.h - P.oy; y++) for (let x = -P.ox; x < P.w - P.ox; x++) { const n = hash(x, y, 3), s = soft(x / 9 + 50, y / 9 + 50, 4), w = sea && sea(x, y); if (w) P.set(x, y, w > 1 ? tone(ramp([214, 198, 148]), 2) : tone(ramp([62, 124, 146]), n < 0.06 ? 3 : s > 0.6 ? 2 : 1)); else P.set(x, y, tone(G, n < 0.05 ? 1 : n > 0.965 ? 3 : s > 0.62 ? 3 : 2)); } }
  /* Un tableau de pixels sur un canevas, agrandi sans flou */
  show(cv, P, w, h, k, col) { const d = 2, c = cv.getContext('2d'); cv.width = w * d; cv.height = h * d; c.imageSmoothingEnabled = false; const s = P.canvas(col); c.drawImage(s, Math.round(w * d / 2 - P.ox * k * d), Math.round(h * d / 2 - P.oy * k * d), P.w * k * d, P.h * k * d); return cv; }
  portrait(cv, g, b, w, h) {
    const p = plan(g, b), se = this.season(g), e = extent(b, p), k = Math.max(1, Math.min(3, Math.floor(h / (e * 1.75 * U)))), W = Math.ceil(w / k / 2) + 2, H = Math.ceil(h / k / 2) + 2, S = new Pix(W * 2, H * 2, W, H), sea = (x, y) => { const u = Math.floor(b.x + 0.5 + x / TX), v = Math.floor(b.y + 0.5 + y / TX); if (u < 0 || v < 0 || u >= g.w || v >= g.h) return 1; if (g.ter[v * g.w + u] >= 2) return 0; const m = 3; for (const [i, j] of [[m, 0], [-m, 0], [0, m], [0, -m]]) { const a = Math.floor(b.x + 0.5 + (x + i) / TX), c = Math.floor(b.y + 0.5 + (y + j) / TX); if (a >= 0 && c >= 0 && a < g.w && c < g.h && g.ter[c * g.w + a] >= 2) return 2; } return 1; };
    this.meadow(S, se, b.cul, sea); const q = rng(b.seed + 5), L = []; for (let i = 0; i < 60; i++) { const x = (q() * 2 - 1) * W, y = (q() * 2 - 1) * H, s = (q() * 99) | 0, r = 3 + (q() * 3 | 0); if (Math.hypot(x, y) > (e + 0.5) * U && !sea(x | 0, y | 0)) L.push([y, X.tree(r, STYLE[b.cul].isl ? 0 : se, s), x]); } L.sort((a, c) => a[0] - c[0]); for (const [y, s, x] of L) S.put(s, x, y);
    const cap = !!(b.owner && g.players[b.owner].capital === g.bAt[b.i]), wk = b.work; S.put(paint(g, b, p, se, { cap, core: k > 1 && e < 5 ? 0 : 0, work: wk ? { k: wk.k, l: Math.min(3, b.bld[wk.k] + 1), pr: 0.5 } : null }), 0, 0); if (b.owner) S.put(X.atlas.art.etendard0, -1.52 * U + (cap ? 0 : 3), cap ? 0.5 * U - 35 : 0.35 * U, { col: this.dye || [178, 52, 42] }); return this.show(cv, S, w, h, k);
  }
  /* Vignette d'un bâtiment, au niveau l */
  thumb(k, l, cul, w, h) {
    const cv = document.createElement('canvas'), st = STYLE[cul]; l = Math.max(1, l); const D = k === 'ville' ? [22, 30] : k === 'port' ? [21, 27] : SIZE[k][l - 1], f = Math.max(0.5, Math.floor(Math.min(w * 0.94 / (D[0] * 2 + 2), h * 0.9 / (D[1] + 6)) * 2) / 2), W = Math.ceil(w / f / 2) + 1, H = Math.ceil(h / f / 2) + 1, P = new Pix(W * 2, H * 2, W, H), base = Math.min(H - 5, Math.round(D[1] / 2));
    this.meadow(P, 1, cul, k === 'port' ? (x, y) => y > -2 ? y > 0 ? 1 : 2 : 0 : null);
    if (k === 'fort') P.put(X.castle(l, cul, 0), 0, base - 14); else if (k === 'ferme') { [[-11, -5], [10, -8], [4, 6]].forEach(([x, y], i) => X.field(P, { x, y, w: 11, h: 6, a: -0.12, t: i, n: 4 }, 1, 0)); if (l > 1) P.put(BUILD.grange(1, st, 0), -8, 3); if (l > 2) P.put(BUILD.moulin(1, st, 0), 9, 4).put(X.atlas.art.aile1, 9, -9); }
    else if (k === 'port') { quay(P, l, st, { x: -0.1, y: 0, a: Math.PI / 2 }, 0); P.put(X.atlas.art.cogue0, l === 1 ? 10 : 6, 13); } else if (k === 'murailles') { const S = l === 1 ? ramp(WOOD) : ramp(mix(st.stone, [158, 152, 144], 0.25)), hh = l === 1 ? 5 : l === 3 ? 9 : 7; X.rampart(P, [-W, base - 3], [W, base - 3], hh, S, l === 1); P.put(X.gate(l === 1, S), 0, base - 2); if (l > 1) for (const x of [-15, 15]) P.put(X.turret(l === 3 ? 7 : 5, hh + 4, S), x, base - 1); }
    else if (k === 'ville') { const q = rng(4); [[-14, -9], [1, -13], [14, -8], [-7, 0], [8, 1], [-17, 4], [0, 9], [16, 10]].forEach(([x, y], i) => P.put(X.dwelling({ w: 0.45 + q() * 0.17, o: i % 2, a: q(), c: q(), f: i % 3 ? 0.9 : 0.1 }, i === 1 || i === 6, st, 0, i), x, y + 5)); } else P.put(BUILD[k](l, st, 0), 0, k === 'camp' ? Math.round(base / 2) + 3 : k === 'marche' && l === 3 ? base - 8 : base); return this.show(cv, P, w, h, f);
  }
  /* Ce qu'on va bâtir, posé sur la carte à sa vraie taille : un canevas d'un pixel par pixel de terrain */
  ghost(type, cul) { const P = new Pix(80, 80, 40, 46); if (type === 'fort') P.put(X.castle(1, cul, 0), 0, 0); else [[-10, -8], [6, -11], [-1, 1], [12, 1], [-13, 6]].forEach(([x, y], i) => P.put(X.dwelling({ w: 0.5, o: i % 2, a: i / 5, c: i / 5, f: 0.9 }, 0, STYLE[cul], 0, i), x, y)); return { cv: P.canvas(), ox: 40, oy: 46 }; }
}
root.FeodalisVillages = { Villages, plan, paint, extent, housesFor, STYLE, K, U, rgb };
})(self);
