/* Féodalis — l'atelier de pixel art.
   Tous les sprites du jeu sont peints ici, pixel par pixel, avec une palette courte, une lumière venue du nord-ouest
   et un contour sombre. Un pixel de sprite = un pixel de terrain : TX pixels par case de carte. */
(function (root) {
'use strict';
const TX = 12;                                    // pixels par case de carte
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/* Cinq tons par matière, les ombres tirant vers le violet et les lumières vers l'or : 0 creux, 1 ombre, 2 ton, 3 clair, 4 éclat */
const ramps = new Map();
const ramp = c => { const k = c.join(); let r = ramps.get(k); if (!r) { const m = (f, t, a) => mix(c.map(v => Math.min(255, v * f)), t, a).map(Math.round); ramps.set(k, r = [m(0.42, [34, 22, 52], 0.35), m(0.72, [58, 40, 74], 0.16), c.map(Math.round), m(1.13, [255, 232, 176], 0.16), m(1.24, [255, 246, 214], 0.34)]); } return r; };
const tone = (r, t) => r[t < 0 ? 0 : t > 4 ? 4 : t | 0];
const SNOW = [234, 240, 247], WOOD = [128, 86, 50], INK = [36, 24, 26];

class Pix {
  constructor(w, h, ox = 0, oy = 0) { this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.d = new Uint8ClampedArray(w * h * 4); this.m = null; }
  at(x, y) { x += this.ox; y += this.oy; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : (y * this.w + x) * 4; }
  set(x, y, c, a = 255) {
    const i = this.at(Math.round(x), Math.round(y)); if (i < 0 || !c) return; const d = this.d; if (this.m) this.m[i >> 2] = 0;
    if (a >= 255 || !d[i + 3]) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; return; }
    const k = a / 255, b = d[i + 3] / 255 * (1 - k), t = k + b; for (let j = 0; j < 3; j++) d[i + j] = (c[j] * k + d[i + j] * b) / t; d[i + 3] = t * 255;
  }
  /* Drap aux couleurs du royaume : la teinte vient plus tard, seule l'ombre est retenue (1 = ton plein) */
  cloth(x, y, k = 1) { const i = this.at(x, y); if (i < 0) return; if (!this.m) this.m = new Uint8Array(this.w * this.h); this.d[i] = this.d[i + 1] = this.d[i + 2] = 0; this.d[i + 3] = 255; this.m[i >> 2] = Math.round(k * 160); }
  rect(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  line(x0, y0, x1, y1, c, a) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) this.set(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), c, a); }
  full(x, y) { const i = this.at(x, y); return i >= 0 && this.d[i + 3] > 200; }
  /* Contour : chaque pixel vide au bord du dessin prend le ton creux de son voisin */
  ink(k = 0.36, a = 235) {
    const { w, h, d } = this, L = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 60) continue; let r = 0, g = 0, b = 0, n = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = (Y * w + X) * 4; if (d[j + 3] < 200) continue; const M = this.m && this.m[j >> 2]; r += M ? 90 : d[j]; g += M ? 70 : d[j + 1]; b += M ? 60 : d[j + 2]; n++; } if (n) L.push(i, r / n * k + 8, g / n * k + 4, b / n * k + 8); }
    for (let q = 0; q < L.length; q += 4) { d[L[q]] = L[q + 1]; d[L[q] + 1] = L[q + 2]; d[L[q] + 2] = L[q + 3]; d[L[q] + 3] = a; } return this;
  }
  put(s, x, y, o = {}) { // coller un sprite, son origine en (x, y)
    x = Math.round(x); y = Math.round(y); for (let j = 0; j < s.h; j++) { if (o.top != null && j - s.oy < -o.top) continue; for (let i = 0; i < s.w; i++) { const k = (j * s.w + i) * 4, a = s.d[k + 3]; if (!a) continue; const X = x + (o.flip ? s.ox - i : i - s.ox), Y = y + j - s.oy, M = s.m && s.m[k >> 2]; if (M && !o.col) this.cloth(X, Y, M / 160); else this.set(X, Y, M ? o.col.map(v => Math.min(255, v * M / 160)) : [s.d[k], s.d[k + 1], s.d[k + 2]], a * (o.a ?? 1)); } } return this;
  }
  canvas(col) { const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h; let d = this.d; if (this.m && col) { d = new Uint8ClampedArray(d); this.m.forEach((k, i) => { if (k) for (let j = 0; j < 3; j++) d[i * 4 + j] = col[j] * k / 160; }); } cv.getContext('2d').putImageData(new ImageData(d, this.w, this.h), 0, 0); return cv; }
}
/* Dessin codé en texte : une lettre par pixel */
const LET = { k: INK, s: [232, 186, 144], S: [190, 134, 100], m: [138, 146, 158], M: [184, 192, 202], d: [92, 98, 114], i: [234, 240, 244], w: [112, 74, 44], W: [158, 112, 68], b: [66, 44, 34], h: [92, 58, 36], g: [226, 178, 74], y: [240, 226, 188], e: [204, 186, 146], r: [176, 56, 44], n: [104, 70, 46], N: [138, 96, 62], t: [70, 46, 32] };
const CLOTH = { c: 1, C: 1.3, K: 0.66 };
function text(rows, ox, oy, extra) { const w = Math.max(...rows.map(r => r.length)), P = new Pix(w + 2, rows.length + 2, ox + 1, oy + 1); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.' || ch === ' ') return; if (CLOTH[ch]) P.cloth(x - ox, y - oy, CLOTH[ch]); else P.set(x - ox, y - oy, (extra && extra[ch]) || LET[ch]); })); return P; }

/* ---------- Maçonnerie, charpente, toits ---------- */
/* Façade, du coin bas gauche (x, y) vers le haut. tex : pierre, colombages, crépi, brique, planches */
function face(P, x, y, w, h, R, tex, seed = 1) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let t = i === 0 && w > 3 ? 3 : i === w - 1 && w > 2 ? 1 : 2, c = null; const n = hash(x + i, y - j, seed);
    if (tex === 'pierre') { if ((j % 3 === 2 && n < 0.45) || (j % 3 !== 2 && (i + (j / 3 | 0) * 2) % 5 === 0 && n < 0.6)) t--; else if (n > 0.86) t++; }
    else if (tex === 'brique') { if (j % 2) t = n < 0.5 ? 1 : t; else if (n > 0.8) t++; if (j % 4 === 3) c = mix(tone(R, 3), [240, 220, 190], 0.4); }
    else if (tex === 'planches') { if (i % 2) t--; if (n > 0.85) t++; }
    else { if (n < 0.08) t--; else if (n > 0.93) t++; if (tex === 'bois' && (i === 0 || i === w - 1 || j === h - 1 || (w > 7 && i === (w >> 1)) || (h > 6 && j === (h >> 1)))) c = [104, 68, 44]; }
    P.set(x + i, y - j, c || tone(R, t));
  }
}
const eave = (P, x, y, w) => { for (let i = 0; i < w; i++) P.set(x + i, y, [30, 18, 30], 110); };
function door(P, x, y, w = 2, h = 3) { P.rect(x, y - h + 1, w, h, [58, 36, 28]); P.set(x, y - h + 1, [92, 60, 40]); }
function arch(P, x, y, w, h, c = [48, 30, 30]) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!(j === h - 1 && w > 2 && (i === 0 || i === w - 1))) P.set(x + i, y - j, c); }
const pane = (P, x, y, w = 1, h = 2, c = [62, 68, 96]) => { P.rect(x, y - h + 1, w, h, c); if (h > 1) P.set(x, y - h + 1, mix(c, [190, 210, 230], 0.45)); };
/* Pan de toit vu de face, égout en (x, y) */
function slope(P, x, y, w, h, R, o = {}) {
  for (let r = 0; r < h; r++) { const Y = y - h + 1 + r, cut = o.hip ? Math.max(0, Math.round((1 - (r + 1) / h) * o.hip)) : 0; for (let i = cut; i < w - cut; i++) {
    const n = hash(x + i, Y, 3); let t = r === 0 ? 4 : r < h * 0.4 ? 3 : r === h - 1 ? 1 : 2;
    if (o.thatch) { if (hash(x + i, 0, 5) < 0.35 && r) t--; if (n > 0.85) t++; if (r === h - 1 && n < 0.3) continue; } else if (r && (i + (r & 1) * 2) % 4 === 0) t--; else if (n > 0.92) t++;
    if (i === cut && r) t++; if (i === w - cut - 1) t--; let c = tone(R, t); if (o.snow && !(r === h - 1) && !(r > h * 0.5 && n < 0.3)) c = tone(ramp(SNOW), r === 0 ? 4 : i > w * 0.7 ? 1 : 2); P.set(x + i, Y, c); } }
}
/* Pignon en façade : le toit fuit vers l'arrière sur « dep » pixels */
function gable(P, x, y, w, dep, WR, RR, o = {}) {
  const W = w + 2, up = i => Math.floor(Math.min(i, W - 1 - i) * (o.k || 1)); let peak = 0; for (let i = 0; i < W; i++) peak = Math.max(peak, up(i));
  for (let i = 0; i < W; i++) { const Y = y - up(i), left = i < W / 2; for (let k = dep; k >= 0; k--) { const n = hash(x + i, Y - k, 9); let t = left ? 3 : 1; if (k === 0) t = left ? 4 : 2; else if (o.thatch ? hash(i, 1, 4) < 0.35 : (k + (i & 1)) % 3 === 0) t--; else if (n > 0.92) t++; let c = tone(RR, t); if (o.snow && k && !(n < 0.12)) c = tone(ramp(SNOW), left ? 3 : 1); P.set(x - 1 + i, Y - k, c); } }
  for (let i = 1; i <= w; i++) for (let j = 0; j < up(i); j++) { const n = hash(x + i, y - j, 6); let c = tone(WR, i === 1 ? 3 : i >= w - 1 ? 1 : n < 0.1 ? 1 : 2); if (o.beam && (j === 0 || i === Math.ceil(w / 2))) c = [104, 68, 44]; P.set(x - 1 + i, y - j, c); }
  return peak + dep;
}
/* Tour, centrée en x, pied en y */
function tower(P, x, y, w, h, R, cap, C, o = {}) {
  const x0 = x - (w >> 1); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = hash(x0 + i, y - j, 11), f = w < 3 ? 0.5 : i / (w - 1); let t = f < 0.2 ? 3 : f < 0.45 ? (o.round ? 3 : 2) : f < 0.75 ? 2 : 1; if (o.tex !== 'lisse') { if (j % 3 === 2 && n < 0.4) t--; else if (n > 0.9) t++; } let c = tone(R, t); if (o.tex === 'planches') c = tone(R, i % 2 ? 1 : 2); if (o.band && j % o.band === o.band - 1) c = tone(R, 3); P.set(x0 + i, y - j, c); }
  if (h > 7 && w > 2) for (let j = 5; j < h - 3; j += 6) P.rect(x0 + (w >> 1), y - j - 1, 1, 2, [44, 32, 40]);
  const top = y - h; if (cap === 'cren') { for (let i = -1; i <= w; i++) { P.set(x0 + i, top + 1, tone(R, i < w * 0.4 ? 2 : 0)); P.set(x0 + i, top, tone(R, i < w * 0.4 ? 4 : 2)); if ((i & 1)) { P.set(x0 + i, top - 1, tone(R, i < w * 0.5 ? 4 : 2)); if (w > 6) P.set(x0 + i, top - 2, tone(R, i < w * 0.5 ? 4 : 2)); } } return top - 2; }
  if (cap === 'dome') return cupola(P, x, top, (w + 2) >> 1, C, o.fin);
  if (cap) { const H = cap === 'fleche' ? Math.round(w * 2.1) + 1 : cap === 'pyr' ? Math.round(w * 0.95) + 1 : w; for (let r = 0; r < H; r++) { const hw = (w + 2) * (r + 1) / H / 2, c0 = x0 + w / 2 - 0.5; for (let i = Math.ceil(c0 - hw); i <= Math.floor(c0 + hw); i++) { const f = (i - c0 + hw) / (2 * hw + 0.01); let t = r === H - 1 ? 0 : f < 0.34 ? 4 : f < 0.58 ? 3 : f < 0.8 ? 2 : 1; if ((r + i) % 3 === 0) t--; let c = tone(C, t); if (o.snow && r < H - 1) c = tone(ramp(SNOW), f < 0.6 ? 3 : 1); P.set(i, top - H + 1 + r, c); } } const px = Math.floor(x0 + w / 2 - 0.5); P.set(px, top - H, tone(C, 2)); if (cap === 'fleche') { P.rect(px, top - H - 2, 1, 2, LET.g); if (w > 4) { P.set(px - 1, top - H - 2, LET.g); P.set(px + 1, top - H - 2, LET.g); } } return top - H - 2; }
  return top;
}
function cupola(P, x, y, r, C, fin) { for (let j = 0; j <= r * 1.05; j++) { const hw = r * Math.sqrt(Math.max(0, 1 - (j / (r * 1.1)) ** 2)); for (let i = -Math.round(hw); i <= Math.round(hw); i++) { const a = (i / r + 0.35) ** 2 + (j / r - 0.55) ** 2, t = a < 0.06 ? 4 : a < 0.3 ? 3 : i > r * 0.45 ? 1 : 2; P.set(x + i, y - j, tone(C, j === 0 ? t - 1 : t)); } } const t = y - Math.round(r * 1.1); if (fin) { P.rect(x, t - 2, 1, 3, LET.g); if (r > 4) P.set(x + 1, t - 3, LET.g); } return t - 2; }
/* Maison à terrasse des pays chauds */
function terrace(P, x, y, w, h, R, o = {}) { const top = y - h + 1, d = o.d || 4; face(P, x, y, w, h, R, 'crépi', 2); const F = ramp(mix(R[2], [176, 140, 108], 0.55)); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const rim = j === 0 || i === 0 || i === w - 1 || j === d - 1; P.set(x + i, top - 1 - j, rim ? tone(R, i === w - 1 ? 2 : 4) : tone(F, j === d - 2 || i === 1 ? 1 : hash(x + i, j, 8) < 0.2 ? 1 : 2)); } if (o.ladder) P.rect(x + w - 3, top - 2, 1, 4, [104, 68, 44]); }

/* Une maison. o : largeur, étages, sens, matériaux. Renvoie un sprite dont l'origine est au milieu du seuil */
function house(o) {
  const w = o.w, h = o.h, P = new Pix(w + 10, h + 26, (w >> 1) + 4, h + 21), x = -(w >> 1), WR = ramp(o.wall), RR = ramp(o.roof), top = -h, tex = o.tex || 'crépi';
  if (o.flat) { terrace(P, x, 0, w, h, WR, { d: o.dep || 5, ladder: o.s % 3 === 0 }); if (o.dome) cupola(P, 0, top - 2, Math.max(2, (w >> 1) - 1), ramp([246, 240, 226])); }
  else if (o.side) { face(P, x, 0, w, h, WR, tex, o.s); const p = gable(P, x, top, w, o.dep || 4, WR, RR, { k: o.k || 1, thatch: o.thatch, snow: o.snow, beam: tex === 'bois' }); if (o.chim) { P.rect(x + w - 2, top - p + 1, 2, 4, tone(ramp([150, 128, 116]), 2)); P.set(x + w - 2, top - p + 1, tone(ramp([150, 128, 116]), 4)); } }
  else { face(P, x, 0, w, h, WR, tex, o.s); slope(P, x - 1, top, w + 2, o.rh || 6, RR, { thatch: o.thatch, snow: o.snow, hip: o.hip }); eave(P, x, top + 1, w); if (o.chim) { const X = x + (o.s % 2 ? 1 : w - 3), Y = top - (o.rh || 6); P.rect(X, Y - 1, 2, 4, tone(ramp([150, 128, 116]), 2)); P.set(X, Y - 1, tone(ramp([150, 128, 116]), 4)); P.set(X + 1, Y + 1, tone(ramp([150, 128, 116]), 1)); } }
  const dx = o.side ? -1 : x + 1 + (o.s % 3 ? (w >> 1) - 1 : 1); if (h > 2) door(P, dx, 0, 2, 3); const lit = o.s % 5 === 0 ? [240, 188, 96] : [62, 68, 96];
  if (h > 3) for (const u of o.side ? [x + 1, x + w - 2] : [x + 1, x + w - 3]) if (Math.abs(u - dx) > 1) pane(P, u, -1, 1, 2, lit); if (h > 6) for (let u = x + 1; u < x + w - 1; u += 3) pane(P, u, -5, 1, 2, lit);
  return P.ink();
}

/* Matériaux par culture */
const STYLE = {
  nord:    { walls: [[222, 204, 168], [206, 180, 140], [232, 222, 198]], roofs: [[164, 74, 48], [134, 66, 48], [94, 100, 118], [184, 92, 54]], poor: [[204, 168, 92], [184, 148, 78], [160, 132, 80]], tex: 'bois', stone: [174, 166, 152], church: [88, 98, 122], lod: 1 },
  sud:     { walls: [[232, 208, 166], [222, 188, 140], [240, 226, 196]], roofs: [[204, 102, 58], [216, 122, 68], [186, 86, 52], [224, 138, 82]], poor: [[206, 146, 88], [194, 132, 78]], stone: [208, 188, 148], church: [196, 96, 58] },
  andalou: { walls: [[246, 240, 226], [238, 224, 198], [248, 244, 234]], roofs: [[206, 110, 64], [218, 130, 78], [190, 96, 58]], poor: [[212, 174, 118]], stone: [212, 176, 126], church: [58, 126, 118], flat: 0.3, isl: 1 },
  maghreb: { walls: [[236, 206, 152], [220, 182, 124], [246, 228, 188]], roofs: [[206, 110, 64], [190, 150, 96]], poor: [[212, 174, 118]], stone: [216, 176, 120], church: [62, 132, 116], flat: 1, dome: 0.12, isl: 1 },
  orient:  { walls: [[232, 204, 158], [214, 180, 130], [242, 226, 192]], roofs: [[190, 150, 96]], poor: [[200, 162, 108]], stone: [212, 180, 134], church: [70, 140, 160], flat: 1, dome: 0.3, isl: 1 },
  byzance: { walls: [[236, 212, 178], [224, 184, 150], [242, 228, 204]], roofs: [[200, 88, 56], [212, 106, 68], [182, 76, 52]], poor: [[204, 152, 100]], stone: [208, 178, 144], church: [184, 78, 54], byz: 1 } };
const cottage = (w, h, side, rh, dep, wall, roof, tex, thatch, snow, flat, dome, chim, s) => { const k = [w, h, side, rh, dep, wall, roof, tex, thatch, snow, flat, dome, chim, s].join('|'); let P = homes.get(k); if (!P) { if (homes.size > 3000) homes.clear(); homes.set(k, P = house({ w, h, side, rh, dep, k: w > 9 ? 0.85 : 1, wall: wall.split(',').map(Number), roof: roof.split(',').map(Number), tex: tex || undefined, thatch, snow, flat, dome, chim, s })); } return P; }, homes = new Map();
/* La maison d'un plan de ville : h.w, h.o, h.a, h.c, h.f viennent du plan ; rich : ceux qui ont réussi */
function dwelling(h, rich, st, snow, s) {
  const poor = !rich && h.f > 0.25, w = Math.round(7 + (h.w - 0.45) * 17) + (rich ? 1 : 0), wall = st.walls[(h.c * st.walls.length) | 0], flat = st.flat && h.f < st.flat, R = poor ? st.poor : st.roofs;
  return cottage(w, flat ? (rich ? 9 : 5) : rich ? 8 : 5, h.o ? 1 : 0, rich ? 6 : 5 + (h.a > 0.6 ? 1 : 0), h.a > 0.5 ? 5 : 4, (poor ? mix(wall, [170, 130, 92], 0.42) : wall).map(Math.round).join(), R[(h.a * R.length) | 0].join(), st.tex || '', poor && st.lod ? 1 : 0, snow ? 1 : 0, flat ? 1 : 0, st.dome && h.a < st.dome ? 1 : 0, !poor && !st.isl ? 1 : 0, s % 15);
}

/* ---------- Bâtiments de ville, trois niveaux chacun ---------- */
const AWN = [[190, 58, 46], [226, 176, 72], [62, 108, 148], [98, 132, 66], [208, 126, 62]];
const finish = P => P.ink();
const BUILD = {
  eglise(l, st, sn) {
    const S = ramp(st.stone), rf = ramp(st.church), W = ramp([246, 238, 222]);
    if (st.isl) {
      if (l === 1) { const P = new Pix(20, 26, 9, 23); terrace(P, -6, 0, 12, 6, W, { d: 6 }); cupola(P, 0, -8, 4, W, 1); arch(P, -1, 0, 3, 4); return finish(P); }
      const k = l === 2 ? 1 : 1.45, w = Math.round(18 * k), P = new Pix(w + 26, 62, (w >> 1) + 12, 58), X = -(w >> 1), minar = (x, y, h) => { tower(P, x, y, 4, h, S, 'cren', null, { band: 7 }); tower(P, x, y - h - 1, 2, 4, S, 'dome', rf, { fin: 1, tex: 'lisse' }); };
      minar(X + w, -9, l === 2 ? 22 : 34); if (l > 2) minar(X - 1, -9, 27); terrace(P, X, -8, w, Math.round(8 * k), W, { d: 5 }); cupola(P, 0, -8 - Math.round(8 * k) - 1, Math.round(5 * k), rf, 1); if (l > 2) { cupola(P, X + 4, -22, 3, W, 1); cupola(P, X + w - 5, -22, 3, W, 1); }
      P.rect(X, -7, w, 7, tone(ramp([230, 210, 172]), 2)); for (let i = 0; i < w; i++) if (hash(i, 3) < 0.25) P.set(X + i, -1 - (hash(i, 7) * 5 | 0), tone(ramp([230, 210, 172]), 3)); face(P, X, 0, w, 4, W, 'crépi'); for (let i = 2; i < w - 2; i += 3) arch(P, X + i, 0, 2, 3, [92, 62, 52]); for (let i = 0; i < w; i++) P.set(X + i, -4, tone(W, 4)); return finish(P);
    }
    if (st.byz) {
      const k = [0.72, 1, 1.4][l - 1], B = ramp([208, 146, 108]), n = Math.round, P = new Pix(n(34 * k) + 8, n(40 * k) + 12, n(17 * k) + 4, n(40 * k) + 8); if (l > 1) for (const d of [-1, 1]) { const x = n(d * 10 * k) - n(3 * k); face(P, x, 0, n(7 * k), n(6 * k), B, 'brique'); gable(P, x, -n(6 * k), n(7 * k), n(6 * k), B, rf, { k: 0.8, snow: sn }); arch(P, x + n(2.5 * k), -1, 2, 4); }
      const w = n(11 * k); face(P, -(w >> 1), 0, w, n(9 * k), B, 'brique'); gable(P, -(w >> 1), -n(9 * k), w, n(8 * k), B, rf, { k: 0.7, snow: sn }); arch(P, -1, 0, 3, n(5 * k)); const dy = -n(17 * k); tower(P, 0, dy, n(8 * k) | 1, n(5 * k), B, null); for (let i = -n(3 * k); i <= n(3 * k); i += 2) P.rect(i, dy - n(3 * k), 1, 2, [52, 40, 60]); cupola(P, 0, dy - n(5 * k), n(5 * k), rf, 1); if (l > 2) for (const d of [-1, 1]) cupola(P, d * 14, -n(12 * k) - 2, 4, rf, 1); return finish(P);
    }
    if (l === 1) { const P = new Pix(18, 34, 8, 31), w = 8; face(P, -4, 0, w, 7, ramp(st.walls[2]), st.lod ? 'crépi' : 'pierre'); const t = gable(P, -4, -7, w, 7, ramp(st.walls[2]), rf, { snow: sn }); P.rect(-1, -7 - t - 2, 3, 5, tone(S, 2)); P.rect(-1, -7 - t - 3, 3, 1, tone(rf, 3)); P.set(0, -7 - t, INK); P.rect(0, -7 - t - 6, 1, 3, LET.g); door(P, -1, 0, 2, 4); pane(P, -1, -7, 2, 2, [92, 120, 176]); return finish(P); }
    if (l === 2) { const P = new Pix(34, 46, 15, 42); face(P, -5, -1, 17, 9, S, 'pierre', 4); slope(P, -6, -10, 19, 8, rf, { snow: sn }); eave(P, -5, -9, 17); for (let i = 0; i < 4; i++) arch(P, -3 + i * 4, -3, 2, 4, [84, 108, 166]); tower(P, -8, 0, 8, 20, S, 'fleche', rf, { snow: sn }); arch(P, -9, 0, 3, 5); arch(P, -9, -13, 2, 4, [44, 32, 40]); return finish(P); }
    const P = new Pix(48, 64, 22, 60); face(P, -18, -5, 37, 12, S, 'pierre', 4); slope(P, -19, -17, 39, 10, rf, { snow: sn }); eave(P, -18, -16, 37); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) { arch(P, -16 + i * 4, -7, 2, 6, [84, 108, 166]); P.rect(-18 + i * 4, -12, 1, 8, tone(S, 1)); P.set(-18 + i * 4, -13, tone(S, 4)); }
    face(P, -5, -1, 11, 17, S, 'pierre', 7); gable(P, -5, -18, 11, 11, S, rf, { k: 1.25, snow: sn }); tower(P, -9, 0, 7, 28, S, 'fleche', rf, { snow: sn }); tower(P, 10, 0, 7, 28, S, 'fleche', rf, { snow: sn }); for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) P.set(u, -13 + v, u && v ? [66, 90, 156] : u || v ? [104, 140, 206] : [232, 128, 84]); P.set(0, -15, [66, 90, 156]); P.set(0, -11, [66, 90, 156]); P.set(-2, -13, [66, 90, 156]); P.set(2, -13, [66, 90, 156]); arch(P, -2, -1, 5, 7); P.rect(0, -6, 1, 6, [88, 58, 42]); for (const x of [-10, 9]) arch(P, x, -18, 3, 5, [44, 32, 40]); return finish(P);
  },
  marche(l, st, sn) {
    const P = new Pix(44, 34, 21, 24); if (l === 3) { const w = 26, R = ramp(st.flat === 1 ? [200, 150, 96] : st.roofs[0]); P.rect(-13, -7, w, 7, [70, 46, 38]); for (let i = 0; i < 6; i++) { P.rect(-13 + i * 5, -7, 1, 7, tone(ramp(WOOD), 3)); if (i < 5) P.rect(-11 + i * 5, -2, 2, 2, [[214, 150, 70], [150, 64, 52], [110, 140, 70], [226, 196, 120], [120, 90, 150]][i]); } slope(P, -15, -7, w + 4, 11, R, { hip: 5, snow: sn }); eave(P, -13, -6, w); }
    const y0 = l === 3 ? 7 : 0; [[-9, -2], [0, 0], [9, -3], [-13, 4], [13, 5], [-4, 6], [5, 7]].slice(l === 3 ? 3 : 0, [3, 6, 7][l - 1]).forEach(([u, v], i) => { const y = v + (l === 3 ? 2 : y0), a = ramp(AWN[(i * 2 + l) % 5]), c = ramp([244, 234, 208]); P.rect(u - 3, y - 2, 7, 3, tone(ramp(WOOD), 2)); P.rect(u - 3, y, 7, 1, tone(ramp(WOOD), 0)); [[214, 150, 70], [168, 66, 52], [122, 150, 70]].forEach((q, k) => P.rect(u - 2 + k * 2, y - 3, 1, 1, q)); P.set(u - 3, y - 3, tone(ramp(WOOD), 1)); P.set(u + 3, y - 3, tone(ramp(WOOD), 1)); for (let k = 0; k < 8; k++) for (let r = 0; r < 3; r++) P.set(u - 4 + k + (r === 0 && k === 0 ? 1 : 0), y - 6 + r, tone(k % 4 < 2 ? a : c, r === 0 ? 4 : r === 1 ? 2 : 1)); });
    if (l === 2) { const S = ramp(st.stone); for (let i = -3; i <= 3; i++) for (let j = -2; j <= 1; j++) if (Math.abs(i) + Math.abs(j) < 5) P.set(i, j - 8, tone(S, Math.abs(i) === 3 || j === 1 ? 1 : j === -2 ? 4 : 3)); P.rect(-2, -9, 5, 2, [96, 150, 186]); P.set(-1, -9, [190, 224, 236]); P.rect(0, -12, 1, 3, tone(S, 3)); } return finish(P);
  },
  guilde(l, st, sn) { const rf = ramp([132, 40, 50]), W = ramp(st.walls[0]), P = new Pix(34, 52, 15, 48), w = [9, 14, 17][l - 1], x = -(w >> 1); if (l > 2) tower(P, 1, -6, 6, 26, ramp(st.stone), st.isl ? 'cren' : 'fleche', rf, { snow: sn }); if (st.flat === 1) terrace(P, x, 0, w, 11, W, { d: 6 }); else { face(P, x, 0, w, 10, W, st.tex || 'crépi', 5); if (l === 1) gable(P, x, -10, w, 7, W, rf, { snow: sn, beam: st.lod }); else { slope(P, x - 1, -10, w + 2, 8, rf, { snow: sn }); eave(P, x, -9, w); for (let u = x + 2; u < x + w - 2; u += 5) { P.rect(u, -13, 3, 3, tone(W, 2)); P.set(u + 1, -12, INK); P.rect(u, -14, 3, 1, tone(rf, 4)); } } } for (let u = x + 1; u < x + w - 1; u += 3) { arch(P, u, 0, 2, 4, [70, 44, 38]); pane(P, u, -6, 1, 2, [236, 186, 98]); } P.rect(x - 2, -8, 2, 3, LET.g); P.set(x - 1, -9, INK); return finish(P); },
  forge(l, st, sn) { const S = ramp(st.stone), rf = ramp([92, 80, 84]), P = new Pix(42, 34, 19, 30); if (l > 1) { face(P, -14, -1, 8, 5, S, 'pierre'); gable(P, -14, -6, 8, 5, S, rf, { snow: sn }); pane(P, -11, -2, 2, 2); } if (l > 2) { face(P, 7, -1, 8, 6, S, 'pierre'); gable(P, 7, -7, 8, 5, S, rf, { snow: sn }); pane(P, 10, -2, 2, 2); } face(P, -5, 0, 11, 6, S, 'pierre', 3); slope(P, -6, -6, 13, 7, rf, { snow: sn }); eave(P, -5, -5, 11); P.rect(2, -17, 3, 7, tone(S, 1)); P.rect(2, -17, 1, 7, tone(S, 2)); P.rect(1, -18, 5, 1, tone(S, 3)); P.rect(-3, -3, 4, 4, [54, 30, 30]); P.rect(-2, -1, 3, 2, [255, 150, 48]); P.set(-1, -2, [255, 214, 110]); P.set(0, -2, [255, 120, 40]); P.rect(-8, 1, 3, 1, [70, 74, 86]); P.set(-7, 2, [48, 50, 62]); return finish(P); },
  camp(l, st, sn) {
    const P = new Pix(46, 38, 22, 28), W = ramp(WOOD), tent = (u, v, k) => { for (let r = 0; r < k; r++) for (let i = -r; i <= r; i++) P.set(u + i, v - k + 1 + r, tone(ramp([226, 208, 166]), i === -r ? 4 : i < 0 ? 3 : i === 0 ? 1 : 1 + (i < r ? 0 : 1))); P.rect(u, v - 2, 1, 3, [70, 46, 40]); P.set(u, v - k, LET.w); };
    for (let y = -13; y <= 5; y++) for (let x = -19; x <= 19; x++) { const e = Math.max(Math.abs(x) / 19, Math.abs(y + 4) / 9.5), n = hash(x, y, 21); if (e < 0.8 + n * 0.22) P.set(x, y, tone(ramp([176, 138, 92]), n < 0.12 ? 1 : n > 0.9 ? 3 : 2)); }
    for (let i = -18; i <= 18; i++) if (i % 4 === 0) P.rect(i, -17, 1, 4, tone(W, 1)); P.rect(-18, -15, 37, 1, tone(W, 3)); const Q = P; if (l === 1) { tent(-11, -6, 6); tent(-2, -8, 6); } else if (l === 2) { face(Q, -15, -6, 17, 5, W, 'planches'); slope(Q, -16, -11, 19, 5, ramp([126, 98, 66]), { thatch: 1, snow: sn }); door(Q, -8, -6); tent(8, -7, 6); } else { face(Q, -14, -6, 22, 7, ramp(st.stone), 'pierre'); slope(Q, -15, -13, 24, 5, ramp(st.flat === 1 ? [198, 152, 98] : [138, 70, 54]), { snow: sn }); eave(Q, -14, -12, 22); for (const u of [-11, -4, 3]) { pane(Q, u, -8, 1, 2); } door(Q, -7, -6, 3, 4); tower(Q, -17, -4, 5, 12, ramp(st.stone), 'cren'); }
    for (const v of l > 1 ? [-10, -4, 2] : [-8, -1]) { Q.rect(14, v - 1, 1, 3, tone(W, 1)); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 4) Q.set(14 + i, v - 3 + j, Math.abs(i) + Math.abs(j) === 0 ? LET.y : Math.max(Math.abs(i), Math.abs(j)) === 1 ? LET.r : LET.y); } return Q;
  },
  donjon(l, st, sn) { const S = ramp(mix(st.stone, [192, 186, 176], 0.4)), rf = ramp(st.isl ? st.church : [104, 66, 78]), P = new Pix(34, 48, 16, 44), k = st.isl || st.byz ? 'cren' : 'pyr'; tower(P, -7, -5, 5, 14, S, 'cren'); tower(P, 7, -5, 5, 14, S, 'cren'); tower(P, 0, -4, 9, 22, S, k, rf, { snow: sn }); for (const u of [-2, 2]) arch(P, u, -17, 1, 3, [44, 32, 40]); face(P, -9, 0, 19, 8, S, 'pierre', 6); for (let i = 0; i < 19; i++) { P.set(-9 + i, -8, tone(S, 4)); if (i % 2 === 0) P.set(-9 + i, -9, tone(S, 3)); } tower(P, -9, 1, 5, 11, S, 'cren', null, { round: 1 }); tower(P, 9, 1, 5, 11, S, 'cren', null, { round: 1 }); arch(P, -2, 0, 5, 6); for (let i = -1; i < 2; i += 2) P.rect(i, -4, 1, 4, [96, 70, 56]); return finish(P); },
  grange(l, st, sn) { const P = new Pix(32, 26, 11, 22); face(P, -6, 0, 12, 6, ramp([168, 112, 70]), 'planches'); slope(P, -7, -6, 14, 7, ramp([206, 166, 88]), { thatch: 1, snow: sn }); P.rect(-2, -4, 4, 5, [70, 44, 34]); P.line(-2, -4, 1, 0, tone(ramp(WOOD), 3)); for (const [u, v] of [[11, 1], [15, -1]]) for (let j = 0; j < 6; j++) for (let i = -2; i <= 2; i++) if (!(j === 5 && Math.abs(i) > 1)) P.set(u + i, v - j, tone(ramp([224, 184, 92]), i < 0 ? 3 : i === 2 ? 1 : hash(i, j, 3) < 0.3 ? 1 : 2)); return finish(P); },
  moulin(l, st, sn) { const P = new Pix(16, 28, 7, 24), W = ramp(st.walls[2]); for (let j = 0; j < 12; j++) { const hw = 4 - (j > 7 ? 1 : 0); for (let i = -hw; i <= hw; i++) P.set(i, -j, tone(W, i < -hw / 2 ? 3 : i > hw / 2 ? 1 : hash(i, j, 2) < 0.12 ? 1 : 2)); } for (let r = 0; r < 5; r++) for (let i = -r; i <= r; i++) P.set(i, -16 + r, sn ? tone(ramp(SNOW), i < 0 ? 3 : 1) : tone(ramp([140, 82, 54]), i < 0 ? 3 : 1)); door(P, -1, 0, 2, 4); pane(P, 1, -7, 1, 2); return finish(P); } };
const works = new Map(); for (const k in BUILD) { const f = BUILD[k]; BUILD[k] = (l, st, sn) => { const q = k + l + (sn ? 1 : 0) + Object.keys(STYLE).find(c => STYLE[c] === st); let P = works.get(q); if (!P) works.set(q, P = f(l, st, sn)); return P; }; }
/* Encombrement [demi-largeur, hauteur] des bâtiments, pour les échafaudages et les vignettes */
const SIZE = { eglise: [[6, 20], [12, 36], [20, 46]], marche: [[14, 9], [16, 13], [17, 20]], guilde: [[6, 20], [9, 19], [11, 38]], forge: [[7, 17], [15, 17], [17, 17]], camp: [[19, 18], [19, 18], [19, 20]], ferme: [[16, 8], [16, 14], [16, 18]], port: [[14, 10], [16, 14], [18, 22]], donjon: [[12, 32]], murailles: [[16, 9], [18, 15], [18, 18]], fort: [[18, 20], [22, 30], [26, 38]] };

/* ---------- Murailles : on élève chaque pixel de leur tracé ---------- */
function rampart(P, a, b, h, S, wood, up = 1) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1), flat = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) * 0.7, H = Math.max(1, Math.round(h * up));
  for (let k = 0; k <= n; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n); for (const e of flat ? [0] : wood ? [0, 1] : [-1, 0, 1]) {
    for (let j = 0; j < H; j++) { const q = hash(x + e, y - j, 13); let t = flat ? 2 : e < 0 ? 3 : e > 0 ? 1 : 2; if (wood) t = (x + (flat ? 0 : y)) % 2 ? 1 : 2; else if (j % 3 === 2 && q < 0.45) t--; else if (q > 0.88) t++; if (j === 0) t = 0; P.set(x + e, y - j, tone(S, t)); }
    if (up < 1) continue; if (wood) { P.set(x + e, y - H, (x + y) % 2 ? null : tone(S, 3)); } else { P.set(x + e, y - H, tone(S, e > 0 ? 2 : 4)); if (flat) { P.set(x, y - H - 1, tone(S, 3)); if (k % 3 !== 2) P.set(x, y - H - 2, tone(S, 4)); } else if (e && k % 3 !== 2) P.set(x + e, y - H - 1, tone(S, e < 0 ? 4 : 2)); } } }
}
/* Porte fortifiée */
function gate(wood, S) { const P = new Pix(24, 26, 11, 23); if (wood) { P.rect(-3, -8, 2, 9, tone(ramp(WOOD), 2)); P.rect(3, -8, 2, 9, tone(ramp(WOOD), 1)); P.rect(-4, -9, 10, 2, tone(ramp(WOOD), 3)); P.rect(-1, -6, 4, 7, [48, 30, 26]); return P.ink(); } face(P, -3, 0, 7, 11, S, 'pierre'); for (let i = -3; i <= 3; i++) P.set(i, -11, tone(S, i % 2 ? 4 : 3)); tower(P, -5, 1, 5, 14, S, 'cren', null, { round: 1 }); tower(P, 5, 1, 5, 14, S, 'cren', null, { round: 1 }); arch(P, -1, 0, 3, 6); P.rect(0, -4, 1, 4, [96, 66, 50]); return P.ink(); }
const turrets = new Map(), turret = (w, h, S, cap, C, o) => { const k = [w, h, S[2], cap, C && C[2], o && o.snow, o && o.tex, o && o.round].join('|'); let P = turrets.get(k); if (!P) turrets.set(k, P = turret0(w, h, S, cap, C, o)); return P; };
const turret0 = (w, h, S, cap, C, o) => { const P = new Pix(w + 8, h + w * 3 + 8, (w >> 1) + 3, h + w * 3 + 5); tower(P, 0, 0, w, h, S, cap || 'cren', C, Object.assign({ round: 1 }, o)); return P.ink(); };

/* ---------- Champs, arbres, sol ---------- */
const FIELD = [[[122, 158, 66], [148, 174, 76], [104, 142, 60], [172, 146, 86]], [[230, 192, 84], [212, 174, 70], [148, 164, 68], [238, 208, 112]], [[178, 128, 72], [156, 110, 64], [200, 158, 88], [138, 98, 60]], [[158, 138, 106], [170, 152, 120], [146, 128, 98], [182, 166, 136]]];
/* f : centre, demi-côtés et angle, en pixels */
function field(P, f, se, sn, ok, part = 1) {
  const q = FIELD[se].map(ramp), hedge = ramp(sn ? [150, 150, 140] : [92, 112, 58]), c = Math.cos(f.a), s = Math.sin(f.a), r = Math.ceil(Math.hypot(f.w, f.h)) + 1, X = Math.round(f.x), Y = Math.round(f.y);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const u = x * c + y * s, v = -x * s + y * c, k = Math.max(Math.abs(u) - f.w, Math.abs(v) - f.h), n = hash(X + x, Y + y, 17); if (k > 0.6 + n * 0.7 || (u + f.w) / (2 * f.w) > part || ok && !ok(X + x, Y + y)) continue;
    const b = Math.min(f.n - 1, Math.max(0, Math.floor((v + f.h) / (2 * f.h) * f.n))), R = q[(f.t + b * (b % 3 ? 1 : 2)) % 4]; let t = Math.floor(v + 99.5) % 2 ? 2 : 1; if (n > 0.86) t++; else if (n < 0.08) t--; if (Math.abs(((v + f.h) / (2 * f.h) * f.n) % 1) * f.h * 2 / f.n < 0.9) t = 1;
    let col = tone(R, t); if (sn) col = mix(col, SNOW, n > 0.12 ? 0.74 : 0.4); if (k > -0.6) { if (n < 0.3) continue; col = tone(hedge, n > 0.7 ? 3 : 1); } P.set(X + x, Y + y, col, 238); }
}
const LEAF = [[92, 142, 66], [82, 128, 58], [204, 122, 46], [128, 118, 104]];
const woods = new Map(), tree = (r, se, s) => { const k = r * 100 + se * 10 + s % 5; let P = woods.get(k); if (!P) woods.set(k, P = tree0(r, se, s % 5)); return P; };
function tree0(r, se, s) { const P = new Pix(r * 2 + 6, r * 2 + 10, r + 2, r * 2 + 5), R = ramp(LEAF[se]); P.rect(0, -3, r > 3 ? 2 : 1, 4, tone(ramp(WOOD), 1)); const cy = -r - 2; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const n = hash(x, y, s), d = Math.hypot(x, y * 1.08) - r + (hash((Math.atan2(y, x) * 2.2 + 9) | 0, 1, s) - 0.35) * 1.4; if (d > 0 || se === 3 && n < 0.25) continue; const L = -(x * 0.55 + y * 0.85) / r + (n - 0.5) * 0.55; P.set(x, cy + y, tone(R, L > 0.62 ? 4 : L > 0.18 ? 3 : L > -0.35 ? 2 : 1)); } return P.ink(0.42); }

/* ---------- Quais et navires ---------- */
function pier(P, x, y, ux, uy, len, w) { const W = ramp([168, 122, 76]); for (let t = -3; t <= len; t += 0.5) for (let o = -w / 2; o <= w / 2; o += 0.5) { const X = Math.round(x + ux * t - uy * o), Y = Math.round(y + uy * t + ux * o); P.set(X, Y + 1, [36, 40, 56], 150); } for (let t = -3; t <= len; t += 0.5) for (let o = -w / 2; o <= w / 2; o += 0.5) { const X = Math.round(x + ux * t - uy * o), Y = Math.round(y + uy * t + ux * o), k = Math.floor(t + 40); P.set(X, Y, tone(W, Math.abs(o) > w / 2 - 0.6 ? 1 : k % 2 ? 2 : 3)); } for (let t = 2; t <= len; t += 5) for (const o of [-1, 1]) P.rect(Math.round(x + ux * t - uy * o * (w / 2 + 0.6)), Math.round(y + uy * t + ux * o * (w / 2 + 0.6)) - 1, 1, 3, [70, 46, 36]); }
const lighthouse = () => { const P = new Pix(14, 34, 6, 31), W = ramp([240, 230, 208]); tower(P, 0, 0, 5, 18, W, null, null, { tex: 'lisse' }); for (const j of [5, 11]) P.rect(-2, -j - 1, 5, 2, tone(ramp([190, 58, 46]), 2)); P.rect(-3, -19, 7, 1, tone(W, 1)); P.rect(-1, -22, 3, 3, [255, 220, 120]); for (let r = 0; r < 3; r++) for (let i = -r; i <= r; i++) P.set(i, -25 + r, tone(ramp([190, 58, 46]), i < 0 ? 3 : 1)); return P.ink(); };

/* ---------- Château, trois niveaux ---------- */
function castle(l, cul, sn, U = 16) {
  const st = STYLE[cul], S = ramp(mix(st.stone, [172, 168, 160], 0.4)), W = l === 1, P = new Pix(76, 78, 38, 50), m = (l > 2 ? 1.5 : 1.15) * U, n = l > 2 ? 9 : 7, w = [], I = [], G = ramp(sn ? [222, 222, 220] : st.isl ? [198, 168, 114] : [126, 142, 78]);
  for (let y = -20; y <= 22; y++) for (let x = -32; x <= 32; x++) { const e = Math.hypot(x / (m * 1.22), (y - 1) / (m * 0.88)), k = hash(x, y, 31); if (e < 0.86 + k * 0.2) P.set(x, y, tone(W ? G : ramp(sn ? [214, 210, 204] : [170, 146, 104]), k < 0.12 ? 1 : k > 0.88 ? 3 : 2), 225); }
  for (let i = 0; i < n; i++) { const a = 6.283 * (i + 0.25) / n; w.push([Math.round(Math.cos(a) * m), Math.round(Math.sin(a) * m * 0.68)]); }
  if (W) for (let y = -12; y <= 6; y++) for (let x = -11; x <= 11; x++) { const e = Math.hypot(x / 11, (y + 1) / 7); if (e < 1) P.set(x, y, tone(G, y < -3 && x < 3 ? 3 : x > 5 || y > 3 ? 1 : 2)); }
  for (let i = 0; i < n; i++) { const a = w[i], d = w[(i + 1) % n]; I.push([(a[1] + d[1]) / 2, () => rampart(P, a, d, W ? 5 : 7, W ? ramp(WOOD) : S, W)]); if (!W) I.push([a[1] + 0.5, () => P.put(turret(5, l > 2 ? 13 : 11, S), a[0], a[1] + 1)]); }
  I.push([-1, () => { if (W) return P.put(turret(7, 13, ramp([156, 110, 66]), 'pyr', ramp([128, 86, 54]), { snow: sn, tex: 'planches', round: 0 }), 0, -2); const k = st.isl ? 'cren' : 'pyr', C = ramp([84, 92, 116]); P.put(turret(l > 2 ? 11 : 9, l > 2 ? 24 : 18, S, k, C, { snow: sn, round: 0 }), 0, 0); if (l > 2) { P.put(turret(5, 26, S, st.isl ? 'cren' : 'fleche', C, { snow: sn }), -7, 1); P.put(house({ w: 9, h: 6, rh: 5, wall: st.stone, roof: st.roofs[0], tex: 'pierre', snow: sn, s: 3 }), 13, 3); } }]);
  I.push([m * 0.68 + 1, () => P.put(gate(W, S), 0, Math.round(m * 0.67))]); I.sort((a, b) => a[0] - b[0]); for (const q of I) q[1](); return P;
}

/* ---------- Figurines : soldats, gens, bêtes, chariots, navires ---------- */
const atlas = (() => {
  const L = {}; const add = (n, P, noInk) => { L[n] = noInk ? P : P.ink(0.3, 245); };
  const BODY = ['..cCc..', '.cCccK.', '.cCccK.', '.eCccKs', '.tttttt', '.cCccK.', '.cC.cK.'], ARCH = ['..NNn..', '.NNnnn.', '.cCccK.', '.sCccKs', '.tttttt', '.cCccK.', '.cC.cK.'];
  const HELM = ['..iMm..', '.iMMmd.', '.MMmmd.', '.dsskS.', '..ssS..'], HOOD = ['..CCc..', '.CcccK.', '.CcccK.', '.KsskS.', '..ssS..'], CHAP = ['...iM..', '..iMmd.', '.iMMmmd', '..sskS.', '..ssS..'];
  const LEGS = [['..b..b.', '..b..b.', '..bb.bb'], ['..bbb..', '.b...b.', 'bb...bb'], ['..bb...', '..b.b..', '..bbbb.']];
  const T = (P, rows, x, y) => { const S = text(rows, 0, 0); P.put(S, x, y); }; const cl = (P, x, y, w, h, k) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P.cloth(x + i, y + j, k); };
  const shield = (P, x, y) => { ['CcccK', 'CycyK', 'cyyyK', 'ccycK', '.ccK.', '..K..'].forEach((r, j) => [...r].forEach((q, i) => { if (q === '.') return; if (q === 'y') P.set(x + i, y + j, LET.y); else P.cloth(x + i, y + j, CLOTH[q]); })); };
  for (let k = 0; k < 5; k++) for (let f = 0; f < 4; f++) {
    const P = new Pix(40, 34, 14, 28), fin = [], end = () => { const Q = P.ink(0.3, 245); for (const q of fin) q(Q); L['s' + k + f] = Q; }, hit = f === 3, b = f === 1 ? -1 : 0, leg = hit ? 1 : f;
    if (k === 3) { // cavalier
      const g = [[[-7, 0], [-4, 1], [4, 0], [6, 1]], [[-9, 0], [-5, 0], [3, 0], [8, 0]], [[-6, 1], [-5, 0], [5, 0], [4, 1]]][leg]; for (const [x, y] of g) { P.rect(x, -4, 2, 4 - y, [84, 56, 40]); P.set(x + 1, -y, [40, 28, 26]); }
      cl(P, -8, -10 + b, 15, 6, 1); cl(P, -8, -10 + b, 13, 1, 1.3); cl(P, -8, -5 + b, 15, 2, 0.66); for (let i = -8; i < 7; i += 3) P.set(i, -4 + b, LET.y); T(P, ['..kn..', '.nNNn.', 'nNNkNN', 'nNn.nN', 'Cc....', 'cc....'], 6, -17 + b); P.rect(-10, -9 + b, 2, 5, [58, 38, 32]); P.set(7, -10 + b, [58, 38, 32]);
      T(P, ['..iMm.', '.iMMmd', '.MMmmd', '.dsskS', '.cCcK.', 'cCccKs', 'cCccK.', '.tttt.'], -4, -22 + b); if (hit) fin.push(Q => { Q.line(-6, -13, 17, -11, LET.b); Q.line(-6, -14, 17, -12, LET.W); Q.rect(17, -13, 3, 1, LET.i); Q.set(18, -12, LET.d); }); else { cl(P, 6, -27, 5, 3, 1); P.cloth(11, -26, 0.8); fin.push(Q => { Q.line(3, -11 + b, 5, -28, LET.w); Q.set(5, -28, LET.i); Q.set(5, -29, LET.i); }); } shield(P, -5, -16 + b); end(); continue; }
    T(P, LEGS[leg], -4, -3); const y = -10 + b; T(P, k === 2 ? ARCH : BODY, -4, y); T(P, k === 2 ? HOOD : k === 0 ? CHAP : HELM, -4, y - 5);
    if (k === 0) { fin.push(hit ? Q => { Q.line(2, -7, 13, -8, LET.b); Q.line(-7, -8, 13, -9, LET.W); Q.rect(13, -10, 3, 1, LET.i); Q.rect(13, -9, 2, 1, LET.d); } : Q => { Q.line(4, 0 + b, 4, -19 + b, LET.w); Q.set(4, -20 + b, LET.d); Q.set(4, -21 + b, LET.i); Q.set(4, -22 + b, LET.i); }); shield(P, -5, -10 + b); }
    if (k === 1) { if (hit) { P.line(4, -8, 11, -10, LET.i); P.set(4, -7, LET.g); P.set(3, -8, LET.g); } else { P.line(4, -8 + b, 7, -15 + b, LET.M); P.set(7, -15 + b, LET.i); P.set(3, -8 + b, LET.g); P.set(5, -7 + b, LET.g); } shield(P, -5, -10 + b); }
    if (k === 2) { const X = 4; for (const [u, v] of [[0, -6], [1, -5], [2, -4], [2, -3], [2, -2], [2, -1], [2, 0], [2, 1], [2, 2], [1, 3], [0, 4]]) fin.push(Q => Q.set(X + u, -7 + v + b, v > 0 ? LET.w : LET.W)); fin.push(Q => { if (hit) { Q.line(X, -13, X - 3, -8, LET.y); Q.line(X - 3, -8, X, -3, LET.y); Q.line(X - 3, -8, X + 5, -8, LET.e); Q.set(X + 6, -8, LET.i); } }); P.line(-4, -7 + b, -3, -11 + b, LET.n); fin.push(Q => { Q.set(-4, -12 + b, LET.y); Q.set(-3, -13 + b, LET.i); }); }
    if (k === 4) { fin.push(Q => { Q.line(4, 0 + b, 4, -26 + b, LET.w); Q.set(4, -27 + b, LET.g); }); for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) { if (i > 8 && j > 1 && j < 5) continue; const v = -26 + b + j + ((i + f * 2) % 6 < 3 ? 0 : 1); if (j === 3 || i === 3) P.set(5 + i, v, LET.y); else P.cloth(5 + i, v, (i + f * 2) % 6 < 3 ? 1.12 : 0.82); } }
    end();
  }
  add('mort', text(['....cCc.....', '.sscCccKtcc.', 'iMscccKKtcKb', 'dm.sKKK.tKbb'], 6, 3));
  // flèches en vol
  add('trait0', text(['yWWWWi'], 3, 0), 1); add('trait1', text(['y....', '.WW..', '...Wi'], 2, 1), 1); add('trait2', text(['...Wi', '.WW..', 'y....'], 2, 1), 1);
  // chariot bâché tiré par un cheval, trois temps
  for (let f = 0; f < 3; f++) { const P = new Pix(34, 18, 17, 14); P.rect(-13, -4, 13, 2, tone(ramp(WOOD), 1)); for (let i = 0; i < 12; i++) { const h = Math.round(5 * Math.sqrt(Math.max(0, 1 - ((i - 5.5) / 6.4) ** 2))) + 1; for (let j = 0; j < h; j++) { const X = -13 + i, Y = -5 - j; if (i > 3 && i < 7) P.cloth(X, Y, j === h - 1 ? 1.25 : 0.95); else P.set(X, Y, tone(ramp([238, 224, 190]), j === h - 1 ? 4 : i > 8 ? 1 : 2)); } } for (const x of [-10, -3]) for (let j = -2; j <= 1; j++) for (let i = -2; i <= 1; i++) if (!((i === -2 || i === 1) && (j === -2 || j === 1))) P.set(x + i, -1 + j, (i + j + f + 8) % 3 === 0 ? LET.W : [66, 42, 32]); P.line(0, -4, 4, -4, LET.w); T(P, [['..........kn.', '..nNNNNNnnNNn', '.nNNNNNNnn.nN', '.nNNNNNnn....', '.k.n...n.n...', 'k..n...n..n..'], ['..........kn.', '..nNNNNNnnNNn', '.nNNNNNNnn.nN', '.nNNNNNnn....', '..kn...nn....', '..kn...nn....'], ['..........kn.', '..nNNNNNnnNNn', '.nNNNNNNnn.nN', '.nNNNNNnn....', '..n.k.n..n...', '..n..kn...n..']][f], 2, -7); add('cart' + f, P); }
  // gens et terrassiers
  [[156, 62, 50], [72, 100, 140], [204, 162, 88], [98, 118, 70], [222, 208, 178], [112, 70, 100]].forEach((c, k) => { for (let f = 0; f < 2; f++) { const R = ramp(c), P = new Pix(8, 11, 3, 8); P.rect(-1, -4, 3, 4, tone(R, 2)); P.rect(-1, -4, 1, 4, tone(R, 3)); P.set(1, -1, tone(R, 1)); P.set(f ? -1 : 0, 0, LET.b); P.set(f ? 1 : 0, 0, LET.b); P.rect(-1, -6, 2, 2, LET.s); P.set(-1, -7, LET.h); P.set(0, -7, LET.h); add('gens' + k + f, P); } });
  for (let f = 0; f < 3; f++) { const P = new Pix(18, 18, 8, 14); T(P, ['.hh..', '.ss..', 'NNN..', 'NyNs.', 'NyN..', 'tt...', 'b.b..', 'b.b..'], -3, -8); const q = [[2, -6, 1, -12, -1, 3], [2, -6, 6, -9, 0, 2], [2, -5, 6, -1, -1, 1]][f]; P.line(q[0], q[1], q[2], q[3], LET.W); if (f === 0) P.rect(-1, -13, 5, 1, LET.M); else if (f === 1) { P.line(5, -11, 8, -8, LET.M); } else { P.rect(6, -2, 1, 4, LET.M); P.set(8, 0, [196, 166, 116]); P.set(7, -3, [196, 166, 116]); } add('pioche' + f, P); }
  add('mouton', text(['.yyyy..', 'yyyyybb', 'yyyyyb.', '.b..b..'], 3, 3));
  // bannières au vent, petite et grande
  for (let f = 0; f < 4; f++) for (const [n, w, h, H] of [['fanion', 7, 5, 12], ['etendard', 11, 7, 18]]) { const P = new Pix(w + 6, H + 6, 2, H + 3); P.rect(0, -H, 1, H + 1, LET.w); P.set(0, -H - 1, LET.g); for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { if (i > w - 3 && j > 0 && j < h - 1 && !(i === w - 2 && (j === 1 || j === h - 2))) continue; const v = Math.round(Math.sin((i / w * 1.6 - f / 4) * 6.28) * 0.8 * Math.min(1, i / 3)); P.cloth(1 + i, -H + j + v, 1 + 0.22 * Math.cos((i / w * 1.6 - f / 4) * 6.28)); } add(n + f, P); }
  // fumées, flammes, éclaboussures
  for (let f = 0; f < 4; f++) for (const [n, c] of [['fumee', [226, 222, 216]], ['suie', [70, 62, 62]]]) { const r = 1.3 + f * 0.75, P = new Pix(12, 12, 5, 5); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < r + hash(x, y, f) * 0.6) P.set(x, y, tone(ramp(c), x + y < -r * 0.6 ? 3 : x + y > r * 0.7 ? 1 : 2), [215, 170, 115, 60][f]); add(n + f, P, 1); }
  for (let f = 0; f < 3; f++) { const O = { O: [255, 146, 44], Y: [255, 226, 120], r: [206, 64, 34] }; add('feu' + f, text([['..r...', '..Or..', '.rOO..', '.OYOr.', 'rOYYOr', '.OYYO.'], ['...r..', '.r.Or.', '.OrOO.', 'rOYYO.', 'OYYYOr', '.OYYO.'], ['.r....', '.Or.r.', '.OO.O.', '.OYOOr', 'rOYYYO', '.OYYO.']][f], 3, 5, O), 1); }
  // ailes de moulin
  for (let f = 0; f < 3; f++) { const P = new Pix(26, 26, 13, 13), a0 = f / 3 * 1.5708; for (let q = 0; q < 4; q++) { const a = a0 + q * 1.5708, u = Math.cos(a), v = Math.sin(a); for (let t = 1; t < 10; t += 0.5) { if (t > 2.5) for (let o = 1; o < 3.2; o += 0.5) P.set(Math.round(u * t - v * o), Math.round(v * t + u * o), (Math.round(t) % 3) ? [240, 228, 198] : [198, 176, 138]); P.set(Math.round(u * t), Math.round(v * t), [92, 60, 40]); } } P.set(0, 0, INK); add('aile' + f, P, 1); }
  // navires : coque, mât, voile au vent, écume
  const ship = (n, L0, big, war) => { for (let f = 0; f < 2; f++) { const P = new Pix(L0 + 18, 40, (L0 >> 1) + 8, 32), H = ramp([146, 96, 56]), hl = L0 >> 1, sail = ramp([238, 224, 192]); for (let i = -hl - 3; i <= hl + 3; i++) if (hash(i, f, 7) < 0.62) P.set(i, 3 + (Math.abs(i) > hl ? -1 : 0), [232, 242, 244], 170);
    for (let i = -hl; i <= hl; i++) { const e = Math.abs(i) / hl, top = -Math.round(Math.pow(e, 3) * (i > 0 ? 6 : 5)) - (big && i < -hl * 0.55 ? 3 : 0), bot = Math.round(3 * (1 - Math.pow(e, 4))); for (let y = top; y <= bot; y++) P.set(i, y, tone(H, y === top ? 4 : (y - top) % 2 ? 1 : y > bot - 1 ? 0 : 2)); if (war && Math.abs(i) < hl * 0.7 && (i + 40) % 4 < 3) { P.cloth(i, top + 1, (i + 40) % 4 === 0 ? 1.3 : 1); P.cloth(i, top + 2, 0.75); } }
    const mast = (x, h, w) => { P.rect(x, -h, 1, h, LET.w); const sh = Math.round(h * 0.66); for (let j = 0; j < sh; j++) { const u = j / (sh - 1), b = Math.round(Math.sin(u * 3.1416) * 2.4 + (f ? 0.4 : 0)); for (let i = -w; i <= w; i++) { const X = x + i + b, Y = -h + 1 + j, sd = i === -w ? 4 : i > w * 0.55 ? 1 : j % 4 === 3 ? 1 : 2; if (war && (j % 6 < 3)) P.cloth(X, Y, [0.6, 0.78, 1, 1.12, 1.3][sd]); else P.set(X, Y, tone(sail, sd)); } } P.rect(x - w - 1, -h, w * 2 + 3, 1, LET.w); if (war) for (let i = 0; i < 6; i++) for (let j = 0; j < 3 - (i > 3); j++) P.cloth(x + 1 + i, -h - 4 + j + ((i + f) % 4 > 1 ? 1 : 0), 1.1); }; if (big) { mast(-Math.round(hl * 0.42), 20, 4); mast(Math.round(hl * 0.3), 24, 5); } else mast(0, 17, 4); add(n + f, P); } };
  ship('cogue', 17, 0, 0); ship('nef', 27, 1, 1);
  { const P = new Pix(24, 9, 11, 5); for (let i = -9; i <= 9; i++) { for (let j = -2; j <= 1; j++) P.set(i, j, tone(ramp([156, 108, 66]), j === -2 ? 4 : j === 1 ? 0 : (i + 30) % 6 === 0 ? 1 : 2)); if (hash(i, 3) < 0.6) P.set(i, 3, [228, 240, 242], 160); } add('radeau', P); }
  // échafaudages
  for (const [n, w, h] of [['ech0', 11, 13], ['ech1', 19, 21], ['ech2', 31, 31]]) { const P = new Pix(w + 4, h + 4, (w >> 1) + 2, h + 1), a = -(w >> 1); for (let i = 0; i < w; i += (w - 1) / Math.round((w - 1) / 5)) P.rect(Math.round(a + i), -h + 1, 1, h, tone(ramp([170, 122, 70]), 2)); for (let j = 4; j < h; j += 5) P.rect(a - 1, -j, w + 2, 1, tone(ramp([196, 150, 92]), 3)); P.line(a, 0, a + Math.min(w - 1, 9), -Math.min(h - 1, 9), tone(ramp([170, 122, 70]), 1)); add(n, P); }
  // rangement dans une seule image
  const names = Object.keys(L).sort((a, b) => L[b].h - L[a].h), W = 512, R = {}; let x = 0, y = 0, rh = 0; for (const n of names) { const s = L[n]; if (x + s.w + 2 > W) { x = 0; y += rh; rh = 0; } R[n] = [x + 1, y + 1, s.w, s.h, s.ox, s.oy]; x += s.w + 2; rh = Math.max(rh, s.h + 2); } const Hh = y + rh, base = new Uint8Array(W * Hh * 4), mask = new Uint8Array(W * Hh);
  for (const n of names) { const s = L[n], [u, v] = R[n]; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const a = (j * s.w + i) * 4, b = ((v + j) * W + u + i) * 4, k = s.d[a + 3] / 255; for (let q = 0; q < 3; q++) base[b + q] = s.d[a + q] * k; base[b + 3] = s.d[a + 3]; if (s.m) mask[b >> 2] = s.m[a >> 2]; } }
  return { at: R, w: W, h: Hh, base, mask, art: L };
})();

root.FeodalisPixel = { TX, Pix, ramp, tone, mix, rng, hash, text, LET, SNOW, WOOD, STYLE, SIZE, FIELD, BUILD, dwelling, house, rampart, gate, turret, field, tree, pier, lighthouse, castle, tower, face, slope, atlas };
})(typeof self !== 'undefined' ? self : globalThis);
