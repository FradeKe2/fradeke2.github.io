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
    if (tex === 'pierre') { if ((j % 3 === 2 && n < 0.36) || (j % 3 !== 2 && (i + (j / 3 | 0) * 2) % 5 === 0 && n < 0.42)) t--; else if (n > 0.9) t++; }
    else if (tex === 'brique') { if (j % 2) t = n < 0.5 ? 1 : t; else if (n > 0.8) t++; if (j % 4 === 3) c = mix(tone(R, 3), [240, 220, 190], 0.4); }
    else if (tex === 'planches') { if (i % 2) t--; if (n > 0.85) t++; }
    else if (tex === 'bandes' && j % 3 === 2) c = tone(ramp([190, 112, 80]), i === w - 1 ? 1 : n < 0.25 ? 3 : 2);
    else { if (n < 0.03) t--; else if (n > 0.95) t++; if (tex === 'bois' && (i === 0 || i === w - 1 || j === h - 1 || (w > 7 && i === (w >> 1)) || (h > 6 && j === (h >> 1)))) c = [104, 68, 44]; }
    P.set(x + i, y - j, c || tone(R, t));
  }
}
const eave = (P, x, y, w) => { for (let i = 0; i < w; i++) P.set(x + i, y, [30, 18, 30], 110); };
function door(P, x, y, w = 2, h = 3, c = [58, 36, 28]) { P.rect(x, y - h + 1, w, h, c); P.set(x, y - h + 1, mix(c, [178, 132, 92], 0.4)); if (w > 1) P.set(x + w - 1, y, mix(c, INK, 0.45)); }
function arch(P, x, y, w, h, c = [48, 30, 30]) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!(j === h - 1 && w > 2 && (i === 0 || i === w - 1))) P.set(x + i, y - j, c); }
const pane = (P, x, y, w = 1, h = 2, c = [62, 68, 96]) => { P.rect(x, y - h + 1, w, h, c); if (h > 1) P.set(x, y - h + 1, mix(c, [190, 210, 230], 0.45)); };
/* Pan de toit vu de face, égout en (x, y) */
function slope(P, x, y, w, h, R, o = {}) {
  for (let r = 0; r < h; r++) { const Y = y - h + 1 + r, cut = o.hip ? Math.max(0, Math.round((1 - (r + 1) / h) * o.hip)) : 0; for (let i = cut; i < w - cut; i++) {
    const n = hash(x + i, Y, 3); let t = r === 0 ? 4 : r < h * 0.4 ? 3 : r === h - 1 ? 1 : 2;
    if (o.thatch) { if (hash(x + i, 0, 5) < 0.35 && r) t--; if (n > 0.85) t++; if (r === h - 1 && n < 0.3) continue; } else if (r && (i + (r & 1) * 2) % 4 === 0) t--; else if (n > 0.92) t++;
    if (i === cut && r) t++; if (i === w - cut - 1) t--; let c = tone(R, t); if (o.snow && r < Math.max(2, h * 0.62 + hash((x + i) >> 1, 7, 5) * 2 - 1)) c = tone(ramp(SNOW), r === 0 ? 4 : i > w * 0.72 ? 1 : 2); P.set(x + i, Y, c); } }
}
/* Pignon en façade : le toit fuit vers l'arrière sur « dep » pixels */
function gable(P, x, y, w, dep, WR, RR, o = {}) {
  const W = w + 2, up = i => Math.floor(Math.min(i, W - 1 - i) * (o.k || 1)); let peak = 0; for (let i = 0; i < W; i++) peak = Math.max(peak, up(i));
  for (let i = 0; i < W; i++) { const Y = y - up(i), left = i < W / 2; for (let k = dep; k >= 0; k--) { const n = hash(x + i, Y - k, 9); let t = left ? 3 : 1; if (k === 0) t = left ? 4 : 2; else if (o.thatch ? hash(i, 1, 4) < 0.35 : (k + (i & 1)) % 3 === 0) t--; else if (n > 0.92) t++; let c = tone(RR, t); if (o.snow && k > 1 && i > 0 && i < W - 1 && (up(i) > 1 || hash(i, k >> 1, 5) < 0.35)) c = tone(ramp(SNOW), left ? 3 : 1); P.set(x - 1 + i, Y - k, c); } }
  for (let i = 1; i <= w; i++) for (let j = 0; j < up(i); j++) { const n = hash(x + i, y - j, 6); let c = tone(WR, i === 1 ? 3 : i >= w - 1 ? 1 : n < 0.1 ? 1 : 2); if (o.beam && (j === 0 || i === Math.ceil(w / 2))) c = [104, 68, 44]; P.set(x - 1 + i, y - j, c); }
  return peak + dep;
}
/* Tour, centrée en x, pied en y */
function tower(P, x, y, w, h, R, cap, C, o = {}) {
  const x0 = x - (w >> 1); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = hash(x0 + i, y - j, 11), f = w < 3 ? 0.5 : i / (w - 1); let t = f < 0.2 ? 3 : f < 0.45 ? (o.round ? 3 : 2) : f < 0.75 ? 2 : 1; if (o.tex !== 'lisse') { if (j % 3 === 2 && n < 0.32) t--; else if (n > 0.92) t++; } let c = tone(R, t); if (o.tex === 'planches') c = tone(R, i % 2 ? 1 : 2); if (o.band && j % o.band === o.band - 1) c = tone(R, 3); P.set(x0 + i, y - j, c); }
  if (h > 7 && w > 2) for (let j = 5; j < h - 3; j += 6) P.rect(x0 + (w >> 1), y - j - 1, 1, 2, [44, 32, 40]);
  const top = y - h; if (cap === 'cren') { for (let i = -1; i <= w; i++) { P.set(x0 + i, top + 1, tone(R, i < w * 0.4 ? 2 : 0)); P.set(x0 + i, top, tone(R, i < w * 0.4 ? 4 : 2)); if ((i & 1)) { P.set(x0 + i, top - 1, tone(R, i < w * 0.5 ? 4 : 2)); if (w > 6) P.set(x0 + i, top - 2, tone(R, i < w * 0.5 ? 4 : 2)); } } return top - 2; }
  if (cap === 'dome') return cupola(P, x, top, (w + 2) >> 1, C, o.fin);
  if (cap) { const H = cap === 'fleche' ? Math.round(w * 2.1) + 1 : cap === 'pyr' ? Math.round(w * 0.95) + 1 : w; for (let r = 0; r < H; r++) { const hw = (w + 2) * (r + 1) / H / 2, c0 = x0 + w / 2 - 0.5; for (let i = Math.ceil(c0 - hw); i <= Math.floor(c0 + hw); i++) { const f = (i - c0 + hw) / (2 * hw + 0.01); let t = r === H - 1 ? 1 : f < 0.34 ? 4 : f < 0.58 ? 3 : f < 0.8 ? 2 : 1; if ((r + i) % 3 === 0) t--; let c = tone(C, t); if (o.snow && r < H * 0.72 + hash(i, 3, 5) * 2 - 1) c = tone(ramp(SNOW), f < 0.6 ? 3 : 1); P.set(i, top - H + 1 + r, c); } } const px = Math.floor(x0 + w / 2 - 0.5); P.set(px, top - H, tone(C, 2)); if (cap === 'fleche') { P.rect(px, top - H - 2, 1, 2, LET.g); if (w > 4) { P.set(px - 1, top - H - 2, LET.g); P.set(px + 1, top - H - 2, LET.g); } } return top - H - 2; }
  return top;
}
function cupola(P, x, y, r, C, fin) { for (let j = 0; j <= r * 1.05; j++) { const hw = r * Math.sqrt(Math.max(0, 1 - (j / (r * 1.1)) ** 2)); for (let i = -Math.round(hw); i <= Math.round(hw); i++) { const a = (i / r + 0.35) ** 2 + (j / r - 0.55) ** 2, t = a < 0.06 ? 4 : a < 0.3 ? 3 : i > r * 0.45 ? 1 : 2; P.set(x + i, y - j, tone(C, j === 0 ? t - 1 : t)); } } const t = y - Math.round(r * 1.1); if (fin) { P.rect(x, t - 2, 1, 3, LET.g); if (r > 4) P.set(x + 1, t - 3, LET.g); } return t - 2; }
/* Maison à terrasse des pays chauds. o.top : ce qui se passe sur le toit */
function terrace(P, x, y, w, h, R, o = {}) {
  const top = y - h + 1, d = o.d || 4; face(P, x, y, w, h, R, o.tex || 'crépi', 2); const F = ramp(mix(R[2], [190, 152, 116], 0.42));
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const rim = j === 0 || i === 0 || i === w - 1 || j === d - 1; P.set(x + i, top - 1 - j, rim ? tone(R, i === w - 1 ? 2 : j === d - 1 ? 4 : 3) : tone(F, j === d - 2 || i === 1 ? 1 : 2)); }
  for (let i = 1; i < w - 1; i++) P.set(x + i, top, tone(R, 1)); const T = o.top | 0, X = x + w - 5, Y = top - 2; if (!T) return;
  if (T === 1) { face(P, X, Y, 4, 4, R, 'crépi'); P.rect(X, Y - 5, 4, 2, tone(R, 4)); P.rect(X + 1, Y - 4, 2, 1, tone(F, 1)); P.rect(X + 1, Y - 1, 1, 2, [70, 44, 38]); }          // chambre haute
  else if (T === 2) { P.rect(x + 1, Y - 3, 1, 4, [96, 64, 46]); P.rect(x + w - 2, Y - 3, 1, 4, [96, 64, 46]); for (let i = 2; i < w - 2; i++) { const c = [[240, 236, 226], [196, 74, 58], [84, 126, 168], [232, 190, 92]][((i - 2) >> 1) % 4]; P.set(x + i, Y - 3, c); P.set(x + i, Y - 2, mix(c, INK, 0.2)); } } // linge
  else if (T === 3) for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) P.set(x + 2 + i, Y - j, tone(ramp(j === 1 && i % 4 ? [244, 232, 204] : o.awn || [196, 74, 58]), j === 2 ? 3 : i === 4 ? 1 : 2)); // vélum
  else if (T === 4) for (const i of [2, 4, w - 3]) { P.set(x + i, Y, [178, 92, 58]); P.set(x + i, Y - 1, [92, 140, 66]); if (i !== 4) P.set(x + i, Y - 2, [124, 168, 78]); }                          // jardin en pots
  else if (T === 5) { P.rect(X, Y - 1, 3, 2, [52, 34, 36]); P.rect(X, Y - 1, 1, 2, [104, 70, 48]); P.set(x + 2, Y, [178, 92, 58]); }                                                                      // trappe et jarre
}
/* Auvent rayé d'une échoppe */
function awning(P, x, y, w, c) { const A = ramp(c), B = ramp([244, 234, 208]); for (let i = 0; i < w; i++) { P.set(x + i, y - 1, tone(i % 4 < 2 ? A : B, 3)); P.set(x + i, y, tone(i % 4 < 2 ? A : B, 1)); } }

/* Une maison. o : largeur, étages, sens, matériaux, genre (o.g). Renvoie un sprite dont l'origine est au milieu du seuil */
function house(o) {
  if (o.st && o.st.corps) { const P = new Pix(o.w + 18, 34, (o.w >> 1) + 8, 29); o.st.corps(P, -(o.w >> 1), 0, o.w, 1, { sn: o.snow, s: o.s }); return P.ink(); }
  const w = o.w, h = o.h, P = new Pix(w + 18, h + 26, (w >> 1) + 8, h + 21), x = -(w >> 1), WR = ramp(o.wall), RR = ramp(o.roof), top = -h, tex = o.tex || 'crépi', g = o.g || '', CH = ramp([150, 128, 116]), dc = o.door;
  if (g === 'appentis') { const d = o.s % 2 ? 1 : -1, X = d > 0 ? x + w : x - 4; face(P, X, 0, 4, 3, WR, tex === 'bois' ? 'planches' : tex, 2); slope(P, X - (d < 0 ? 1 : 0), -3, 5, 3, RR, { thatch: o.thatch, snow: o.snow }); }
  if (o.flat) { terrace(P, x, 0, w, h, WR, { d: o.dep || 5, top: o.top, awn: o.awn, tex: o.tex }); if (o.dome) { const D = ramp([246, 240, 226]), X = o.s % 2 ? 1 : -2; P.rect(X - 3, top - 3, 7, 2, tone(D, 2)); P.rect(X + 2, top - 3, 2, 2, tone(D, 1)); cupola(P, X, top - 4, 3, D); } }
  else if (o.side) { face(P, x, 0, w, h, WR, tex, o.s); const p = gable(P, x, top, w, o.dep || 4, WR, RR, { k: o.k || 1, thatch: o.thatch, snow: o.snow, beam: tex === 'bois' }); if (h > 6 && tex !== 'bois') P.set(0, top - 1, [62, 48, 56]); if (o.chim) { P.rect(x + w - 2, top - p + 1, 2, 4, tone(CH, 2)); P.set(x + w - 2, top - p + 1, tone(CH, 4)); } }
  else {
    face(P, x, 0, w, h, WR, tex, o.s); slope(P, x - 1, top, w + 2, o.rh || 6, RR, { thatch: o.thatch, snow: o.snow, hip: o.hip }); eave(P, x, top + 1, w);
    if (g === 'lucarne') { const X = x + (w >> 1) - 1; P.rect(X, top - 3, 3, 3, tone(WR, 2)); P.set(X + 1, top - 2, [62, 68, 96]); P.rect(X - 1, top - 4, 5, 1, tone(RR, 1)); P.rect(X, top - 5, 3, 1, o.snow ? tone(ramp(SNOW), 3) : tone(RR, 4)); }
    if (o.chim) { const X = x + (o.s % 2 ? 1 : w - 3), Y = top - (o.rh || 6); P.rect(X, Y - 1, 2, 4, tone(CH, 2)); P.set(X, Y - 1, tone(CH, 4)); P.set(X + 1, Y + 1, tone(CH, 1)); }
  }
  if (g === 'pierre') { for (let i = 0; i < w; i++) for (let j = 0; j < 3; j++) P.set(x + i, -j, tone(ramp([156, 146, 134]), i === 0 ? 3 : i === w - 1 || (i + j * 2) % 4 === 0 ? 1 : 2)); }
  const dx = o.side ? -1 : x + 1 + (o.s % 3 ? (w >> 1) - 1 : 1); if (h > 2) door(P, dx, 0, 2, 3, dc); const lit = o.s % 5 === 0 ? [240, 188, 96] : [62, 68, 96];
  if (h > 3) for (const u of o.side ? [x + 1, x + w - 2] : [x + 1, x + w - 3]) if (Math.abs(u - dx) > 1) pane(P, u, -1, 1, 2, lit); if (h > 6) for (let u = x + 1; u < x + w - 1; u += 3) pane(P, u, -5, 1, 2, lit);
  if (g === 'auvent') awning(P, x - 1, -3, w + 2, o.awn); if (g === 'enseigne') { P.rect(x + w, -5, 2, 1, [70, 46, 36]); P.rect(x + w, -4, 2, 2, o.awn); }
  return P.ink();
}

/* Matériaux par culture */
const BLEU = [58, 108, 140], VERT = [62, 116, 88], BOIS = [104, 64, 42], ROUGE = [150, 62, 48];
const STYLE = {
  nord:    { walls: [[222, 204, 168], [206, 180, 140], [232, 222, 198]], roofs: [[164, 74, 48], [134, 66, 48], [94, 100, 118], [184, 92, 54]], poor: [[204, 168, 92], [184, 148, 78], [160, 132, 80]], tex: 'bois', stone: [174, 166, 152], church: [88, 98, 122], lod: 1, doors: [BOIS, ROUGE, VERT, BOIS], trees: ['rond', 'rond', 'sapin', 'fruitier'] },
  sud:     { walls: [[232, 208, 166], [222, 188, 140], [240, 226, 196], [226, 176, 128]], roofs: [[204, 102, 58], [216, 122, 68], [186, 86, 52], [224, 138, 82]], poor: [[206, 146, 88], [194, 132, 78]], stone: [208, 188, 148], church: [196, 96, 58], doors: [BOIS, VERT, BLEU, BOIS], trees: ['cypres', 'olivier', 'rond', 'cypres'] },
  andalou: { walls: [[246, 240, 226], [238, 224, 198], [248, 244, 234], [236, 206, 160]], roofs: [[206, 110, 64], [218, 130, 78], [190, 96, 58]], poor: [[212, 174, 118]], stone: [212, 176, 126], church: [58, 126, 118], flat: 0.3, isl: 1, doors: [VERT, BLEU, BOIS, VERT], trees: ['cypres', 'fruitier', 'palmier', 'olivier'] },
  maghreb: { walls: [[236, 206, 152], [214, 156, 108], [246, 232, 204], [226, 182, 126]], roofs: [[206, 110, 64], [190, 150, 96]], poor: [[212, 174, 118]], stone: [216, 176, 120], church: [62, 132, 116], flat: 1, dome: 0.12, isl: 1, doors: [BLEU, VERT, BOIS, BLEU], trees: ['palmier', 'olivier', 'palmier', 'fruitier'] },
  levant:  { walls: [[232, 204, 158], [214, 180, 130], [244, 232, 206], [230, 192, 156]], roofs: [[190, 150, 96]], poor: [[200, 162, 108]], stone: [212, 180, 134], church: [70, 140, 160], flat: 1, dome: 0.3, isl: 1, doors: [BLEU, BOIS, BLEU, VERT], trees: ['palmier', 'palmier', 'cypres', 'rond'] },
  byzance: { walls: [[236, 212, 178], [224, 184, 150], [242, 228, 204]], roofs: [[200, 88, 56], [212, 106, 68], [182, 76, 52]], poor: [[204, 152, 100]], stone: [208, 178, 144], church: [92, 118, 138], byz: 1, doors: [BOIS, BLEU, ROUGE, BOIS], trees: ['cypres', 'olivier', 'rond', 'cypres'] } };
/* La maison d'un plan de ville : h.w, h.o, h.a, h.c, h.f viennent du plan ; rich : ceux qui ont réussi ; s : une graine tirée du lieu */
const homes = new Map();
function dwelling(h, rich, st, snow, s) {
  s = Math.abs(s | 0) % 24; const poor = !rich && h.f > 0.25, w = Math.round(7 + (h.w - 0.45) * 17) + (rich ? 1 : 0), ci = (h.c * st.walls.length) | 0, flat = st.flat && h.f < st.flat, R = poor ? st.poor : st.roofs, ri = (h.a * R.length) | 0, a = (h.a > 0.5 ? 1 : 0) + (h.a > 0.6 ? 1 : 0) + (st.dome && h.a < st.dome ? 4 : 0);
  let S = homes.get(st); if (!S) homes.set(st, S = new Map()); const k = ((((((w * 2 + (h.o ? 1 : 0)) * 4 + ci) * 4 + ri) * 8 + a) * 24 + s) * 8) + (flat ? 4 : 0) + (rich ? 2 : 0) + (poor ? 1 : 0) + (snow ? 0.5 : 0); let P = S.get(k); if (P) return P;
  const wall = poor ? mix(st.walls[ci], [170, 130, 92], flat ? 0.26 : 0.42).map(Math.round) : st.walls[ci], side = !flat && h.o, awn = AWN[s % 5];
  const g = flat ? (rich && s % 4 === 1 ? 'auvent' : '') : rich ? (s % 6 === 1 ? 'auvent' : s % 6 === 3 && !side ? 'lucarne' : s % 6 === 4 ? 'enseigne' : s % 6 === 5 && st.lod ? 'pierre' : '') : s % 4 === 1 && w < 9 ? 'appentis' : '';
  P = st.maison ? st.maison({ w, side: h.o, rich, poor, sn: snow, s, a, ci, ri }) : house({ w: flat ? w + 2 : w, h: flat ? (rich ? 7 + (s % 5 === 0 ? 1 : 0) : 5) : rich ? 7 + (s % 3 ? 1 : 0) : 5, side, rh: rich ? 6 : a & 2 ? 6 : 5, hip: !side && s % 5 === 2 ? 3 : 0, dep: flat ? 6 : a & 1 || a & 2 ? 5 : 4, k: w > 9 ? 0.85 : 1, wall, roof: R[ri], tex: st.byz && !poor && s % 3 === 0 ? 'bandes' : st.tex, thatch: poor && st.lod, snow, flat, dome: flat && (a & 4), top: h.a < (st.dome || 0) ? 0 : s % 6, chim: !poor && !st.isl, g, awn, door: poor ? undefined : st.doors[s % 4], s });
  S.set(k, P); return P;
}

/* ---------- Bâtiments de ville, trois niveaux chacun ---------- */
const AWN = [[190, 58, 46], [226, 176, 72], [62, 108, 148], [98, 132, 66], [208, 126, 62]];
const finish = P => P.ink(), FEU = text(['..O..', '.OY..', 'rOYO.', 'wWbWw'], 2, 3, { O: [255, 146, 44], Y: [255, 226, 120], r: [206, 64, 34] });
const DALLE = [230, 210, 172], OR = LET.g;
/* Les étals d'un marché */
const etals = (P, l) => (l === 3 ? [[-14, 5], [-5, 7], [4, 6], [13, 5]] : [[-9, -2], [0, 0], [9, -3], [-13, 4], [13, 5], [-4, 6]].slice(0, l * 3)).forEach(([u, v], i) => { const y = v, a = ramp(AWN[(i * 2 + l) % 5]), c = ramp([244, 234, 208]); P.rect(u - 3, y - 2, 7, 3, tone(ramp(WOOD), 2)); P.rect(u - 3, y, 7, 1, tone(ramp(WOOD), 0)); [[214, 150, 70], [168, 66, 52], [122, 150, 70]].forEach((q, k) => P.rect(u - 2 + k * 2, y - 3, 1, 1, q)); P.set(u - 3, y - 3, tone(ramp(WOOD), 1)); P.set(u + 3, y - 3, tone(ramp(WOOD), 1)); for (let k = 0; k < 8; k++) for (let r = 0; r < 3; r++) P.set(u - 4 + k + (r === 0 && k === 0 ? 1 : 0), y - 6 + r, tone(k % 4 < 2 ? a : c, r === 0 ? 4 : r === 1 ? 2 : 1)); });
const BUILD = {
  eglise(l, st, sn) {
    const S = ramp(st.stone), rf = ramp(st.church), W = ramp([246, 238, 222]), D = ramp(DALLE), dark = [92, 62, 52];
    if (st.isl) {
      const rond = st === STYLE.levant, tuile = st === STYLE.andalou, minaret = (P, x, y, h) => { // carré au couchant, rond et effilé au levant
        if (rond) { tower(P, x, y, 3, h, S, null, null, { band: 6 }); P.rect(x - 2, y - h, 5, 1, tone(S, 4)); P.rect(x - 2, y - h + 1, 5, 1, tone(S, 0)); tower(P, x, y - h - 1, 3, 4, S, 'fleche', rf, { tex: 'lisse' }); }
        else { tower(P, x, y, 5, h, S, 'cren', null, { band: 7 }); for (let j = 4; j < h - 3; j += 7) P.rect(x - 1, y - j - 3, 3, 2, tone(rf, 2)); tower(P, x, y - h - 1, 3, 4, S, 'dome', rf, { fin: 1, tex: 'lisse' }); } };
      const portail = (P, x, y, w, h) => { face(P, x - (w >> 1), y, w, h, W, 'crépi'); P.rect(x - (w >> 1) + 1, y - h + 2, w - 2, h - 2, tone(rf, 2)); arch(P, x - (w >> 1) + 2, y, w - 4, h - 3, [58, 40, 46]); P.rect(x - (w >> 1), y - h, w, 1, tone(W, 4)); };
      const salle = (P, x, y, w, h, d) => { if (tuile) { face(P, x, y, w, h, W, 'crépi'); const n = Math.round(w / 7), q = Math.round(w / n); for (let i = 0; i < n; i++) gable(P, x + i * q, y - h, Math.min(q, w - i * q) - (i === n - 1 ? 0 : 1), d, W, ramp(st.roofs[0]), { k: 0.8 }); } else terrace(P, x, y, w, h, W, { d }); };
      if (l === 1) { const P = new Pix(22, 28, 10, 24); terrace(P, -7, 0, 14, 6, W, { d: 6 }); P.rect(-4, -10, 9, 2, tone(W, 2)); P.rect(3, -10, 2, 2, tone(W, 1)); cupola(P, 0, -10, 4, tuile || rond ? rf : W, 1); P.rect(-2, -5, 5, 6, tone(rf, 2)); arch(P, -1, 0, 3, 5, [58, 40, 46]); return P.ink(0.3); }
      if (l === 2) { const P = new Pix(42, 48, 18, 44); if (!tuile) minaret(P, 14, -2, 24); salle(P, -12, 0, 24, 8, 9); if (tuile) minaret(P, 13, 0, 24); else { P.rect(-6, -15, 13, 3, tone(W, 2)); P.rect(4, -15, 3, 3, tone(W, 1)); cupola(P, 0, -15, 6, rf, 1); } for (let i = -11; i < 11; i += 3) if (Math.abs(i + 0.5) > 4) arch(P, i, 0, 2, 5, dark); portail(P, 0, 0, 7, 11); return P.ink(0.3); }
      const P = new Pix(52, 70, 25, 66); for (const x of tuile ? [-16] : [-17, 17]) minaret(P, x, -13, x > 0 ? 30 : 34); salle(P, -15, -12, 31, 9, 9); if (tuile) { P.rect(-3, -29, 7, 5, tone(W, 2)); P.rect(2, -29, 2, 5, tone(W, 1)); cupola(P, 0, -29, 4, rf, 1); } else { for (const x of [-11, 11]) cupola(P, x, -23, 3, W, 1); P.rect(-8, -25, 17, 4, tone(W, 2)); P.rect(5, -25, 4, 4, tone(W, 1)); for (let i = -7; i < 8; i += 3) P.rect(i, -24, 1, 2, [62, 68, 96]); cupola(P, 0, -25, 8, rf, 1); }
      P.rect(-16, -11, 33, 11, tone(D, 2)); for (let y = -10; y < 0; y++) for (let x = -15; x < 17; x++) if ((x + 30) % 4 === 0 && y % 3 === 0) P.set(x, y, tone(D, 1)); for (let i = -13; i < 14; i += 3) if (Math.abs(i + 0.5) > 4) arch(P, i, -12, 2, 5, dark); portail(P, 0, -12, 9, 13);                                    // la cour, ses galeries et sa vasque
      for (const x of [-18, 14]) { P.rect(x, -13, 5, 13, tone(W, x < 0 ? 4 : 3)); P.rect(x + 4, -13, 1, 13, tone(W, 1)); for (let j = -11; j < -1; j += 3) P.rect(x + 1, j, 3, 1, tone(W, 2)); } P.rect(-2, -8, 5, 3, tone(S, 3)); P.rect(-1, -8, 3, 2, [96, 158, 190]); P.set(0, -9, [214, 238, 244]); for (const x of [-8, 8]) { P.rect(x, -6, 1, 2, tone(ramp(WOOD), 1)); P.rect(x - 1, -9, 3, 3, [82, 132, 62]); P.set(x - 1, -9, [122, 168, 78]); }
      face(P, -18, 0, 37, 4, W, 'crépi'); P.rect(-18, -4, 37, 1, tone(W, 4)); for (let i = -16; i < 17; i += 3) if (Math.abs(i + 0.5) > 4) P.rect(i, -2, 1, 2, dark); portail(P, 0, 0, 7, 8); return P.ink(0.3);
    }
    if (st.byz) {
      const n = Math.round, k = [0.72, 1, 1.4][l - 1], B = ramp([222, 176, 138]), tu = ramp(st.roofs[1]), P = new Pix(n(34 * k) + 8, n(40 * k) + 14, n(17 * k) + 4, n(40 * k) + 9); if (l > 1) for (const d of [-1, 1]) { const x = n(d * 10 * k) - n(3 * k); face(P, x, 0, n(7 * k), n(6 * k), B, 'bandes'); gable(P, x, -n(6 * k), n(7 * k), n(6 * k), B, tu, { k: 0.8, snow: sn }); arch(P, x + n(2.5 * k), -1, 2, 4, [62, 52, 78]); }
      const w = n(11 * k), dy = -n(17 * k), r = n(3 * k); face(P, -(w >> 1), 0, w, n(9 * k), B, 'bandes'); gable(P, -(w >> 1), -n(9 * k), w, n(8 * k), B, tu, { k: 0.7, snow: sn }); arch(P, -1, 0, 3, n(5 * k)); P.set(0, -n(9 * k) - 1, OR); tower(P, 0, dy, n(8 * k) | 1, n(5 * k), B, null, null, { tex: 'lisse' }); for (let i = -r; i <= r; i += 2) P.rect(i, dy - r, 1, 2, [62, 52, 78]); const dome = (x, y, q) => { cupola(P, x, y, q, rf, 1); if (sn) for (let i = -q + 1; i < q - 1; i++) for (let j = 0; j < 2 + (q > 5); j++) if (P.full(x + i, y - n(q * 0.8) - j)) P.set(x + i, y - n(q * 0.8) - j, tone(ramp(SNOW), i < q * 0.3 ? 3 : 1)); };
      dome(0, dy - n(5 * k), n(5 * k)); if (l > 2) for (const d of [-1, 1]) { tower(P, d * 14, -n(9 * k), 7, 5, B, null, null, { tex: 'lisse' }); for (const u of [-2, 0, 2]) P.rect(d * 14 + u, -n(9 * k) - 3, 1, 2, [62, 52, 78]); dome(d * 14, -n(9 * k) - 5, 4); } return finish(P);
    }
    if (l === 1) { const P = new Pix(18, 34, 8, 31), w = 8; face(P, -4, 0, w, 7, ramp(st.walls[2]), st.lod ? 'crépi' : 'pierre'); const t = gable(P, -4, -7, w, 7, ramp(st.walls[2]), rf, { snow: sn }); P.rect(-1, -7 - t - 2, 3, 5, tone(S, 2)); P.rect(-1, -7 - t - 3, 3, 1, tone(rf, 3)); P.set(0, -7 - t, INK); P.rect(0, -7 - t - 6, 1, 3, LET.g); door(P, -1, 0, 2, 4); pane(P, -1, -7, 2, 2, [92, 120, 176]); return finish(P); }
    if (l === 2) { const P = new Pix(34, 46, 15, 42); face(P, -5, -1, 17, 9, S, 'pierre', 4); slope(P, -6, -10, 19, 8, rf, { snow: sn }); eave(P, -5, -9, 17); for (let i = 0; i < 4; i++) arch(P, -3 + i * 4, -3, 2, 4, [84, 108, 166]); tower(P, -8, 0, 8, st.lod ? 20 : 23, S, st.lod ? 'fleche' : 'pyr', rf, { snow: sn }); arch(P, -9, 0, 3, 5); arch(P, -9, -13, 2, 4, [44, 32, 40]); return finish(P); }
    const P = new Pix(48, 64, 22, 60); if (!st.lod) { tower(P, 0, -26, 13, 12, S, null, null, { tex: 'lisse' }); for (let i = -5; i < 6; i += 2) P.rect(i, -37, 1, 3, [62, 68, 96]); cupola(P, 0, -38, 8, rf, 1); for (const i of [-4, 0, 4]) P.line(i, -39, i >> 1, -45, tone(rf, 4)); if (sn) for (let i = -4; i < 4; i++) for (let j = 0; j < 2; j++) P.set(i, -44 - j, tone(ramp(SNOW), i < 1 ? 3 : 1)); } face(P, -18, -5, 37, 12, S, 'pierre', 4); slope(P, -19, -17, 39, 10, rf, { snow: sn }); eave(P, -18, -16, 37); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) { arch(P, -16 + i * 4, -7, 2, 6, [84, 108, 166]); P.rect(-18 + i * 4, -12, 1, 8, tone(S, 1)); P.set(-18 + i * 4, -13, tone(S, 4)); }
    face(P, -5, -1, 11, 17, S, 'pierre', 7); gable(P, -5, -18, 11, 11, S, rf, { k: 1.25, snow: sn }); for (const x of [-9, 10]) tower(P, x, 0, 7, st.lod ? 28 : 25, S, st.lod ? 'fleche' : 'pyr', rf, { snow: sn }); for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) P.set(u, -13 + v, u && v ? [66, 90, 156] : u || v ? [104, 140, 206] : [232, 128, 84]); P.set(0, -15, [66, 90, 156]); P.set(0, -11, [66, 90, 156]); P.set(-2, -13, [66, 90, 156]); P.set(2, -13, [66, 90, 156]); arch(P, -2, -1, 5, 7); P.rect(0, -6, 1, 6, [88, 58, 42]); for (const x of [-10, 9]) arch(P, x, -18, 3, 5, [44, 32, 40]); return finish(P);
  },
  marche(l, st, sn) {
    const P = new Pix(44, 36, 21, 25); if (l === 3 && st.flat === 1) { const M = ramp(st.walls[2]); terrace(P, -13, 0, 26, 7, M, { d: 7 }); for (const x of [-8, 0, 8]) cupola(P, x, -9, 3, x ? ramp(st.church) : M, x ? 0 : 1); for (let i = 0; i < 5; i++) { arch(P, -12 + i * 5, 0, 4, 5, [70, 46, 40]); P.rect(-11 + i * 5, -1, 2, 2, [[214, 150, 70], [150, 64, 52], [110, 140, 70], [226, 196, 120], [120, 90, 150]][i]); } awning(P, -13, -5, 26, AWN[0]); }
    else if (l === 3) { const w = 26, R = ramp(st.roofs[0]); P.rect(-13, -7, w, 7, [70, 46, 38]); for (let i = 0; i < 6; i++) { P.rect(-13 + i * 5, -7, 1, 7, tone(ramp(WOOD), 3)); if (i < 5) P.rect(-11 + i * 5, -2, 2, 2, [[214, 150, 70], [150, 64, 52], [110, 140, 70], [226, 196, 120], [120, 90, 150]][i]); } slope(P, -15, -7, w + 4, 11, R, { hip: 5, snow: sn }); eave(P, -13, -6, w); P.rect(-2, -22, 5, 4, tone(ramp(st.stone), 2)); P.rect(-3, -23, 7, 1, tone(R, 1)); P.rect(-2, -24, 5, 1, tone(R, 4)); P.rect(0, -21, 1, 2, INK); }
    etals(P, l);
    if (l === 2) { const S = ramp(st.stone); for (let i = -3; i <= 3; i++) for (let j = -2; j <= 1; j++) if (Math.abs(i) + Math.abs(j) < 5) P.set(i, j - 8, tone(S, Math.abs(i) === 3 || j === 1 ? 1 : j === -2 ? 4 : 3)); P.rect(-2, -9, 5, 2, [96, 150, 186]); P.set(-1, -9, [190, 224, 236]); P.rect(0, -12, 1, 3, tone(S, 3)); } return finish(P);
  },
  guilde(l, st, sn) {
    const rf = ramp([132, 40, 50]), W = ramp(st.walls[0]), P = new Pix(34, 54, 15, 50), w = [9, 14, 17][l - 1] + (st.flat === 1 ? 2 : 0), x = -(w >> 1), red = [168, 52, 52]; if (l > 2) tower(P, 1, -6, 6, 26, ramp(st.stone), st.isl ? 'cren' : 'fleche', rf, { snow: sn }); if (l > 2 && st.isl) tower(P, 1, -33, 3, 3, ramp(st.stone), 'dome', ramp(st.church), { fin: 1, tex: 'lisse' });
    if (st.flat === 1) { terrace(P, x, 0, w, 11, W, { d: 7 }); if (l > 1) { P.rect(x + 3, -16, w - 6, 3, [92, 60, 50]); P.rect(x + 3, -14, w - 6, 1, [150, 112, 82]); for (let i = x + 4; i < x + w - 4; i += 3) P.set(i, -15, [98, 142, 66]); } else P.rect(x + 3, -15, 4, 2, red); }
    else { face(P, x, 0, w, 10, W, st.tex || 'crépi', 5); if (l === 1) gable(P, x, -10, w, 7, W, rf, { snow: sn, beam: st.lod }); else { slope(P, x - 1, -10, w + 2, 8, rf, { snow: sn }); eave(P, x, -9, w); for (let u = x + 2; u < x + w - 2; u += 5) { P.rect(u, -13, 3, 3, tone(W, 2)); P.set(u + 1, -12, INK); P.rect(u, -14, 3, 1, tone(rf, 4)); } } }
    for (let u = x + 1; u < x + w - 1; u += 3) { arch(P, u, 0, 2, 4, [70, 44, 38]); pane(P, u, -6, 1, 2, [236, 186, 98]); } if (st.isl) awning(P, x, -4, w, red); P.rect(x - 2, -8, 2, 3, LET.g); P.set(x - 1, -9, INK); return finish(P); },
  forge(l, st, sn) { const S = ramp(st.stone), rf = ramp([92, 80, 84]), P = new Pix(42, 34, 19, 30); if (l > 1) { face(P, -14, -1, 8, 5, S, 'pierre'); gable(P, -14, -6, 8, 5, S, rf, { snow: sn }); pane(P, -11, -2, 2, 2); } if (l > 2) { face(P, 7, -1, 8, 6, S, 'pierre'); gable(P, 7, -7, 8, 5, S, rf, { snow: sn }); pane(P, 10, -2, 2, 2); } face(P, -5, 0, 11, 6, S, 'pierre', 3); slope(P, -6, -6, 13, 7, rf, { snow: sn }); eave(P, -5, -5, 11); P.rect(2, -17, 3, 7, tone(S, 1)); P.rect(2, -17, 1, 7, tone(S, 2)); P.rect(1, -18, 5, 1, tone(S, 3)); P.rect(-3, -3, 4, 4, [54, 30, 30]); P.rect(-2, -1, 3, 2, [255, 150, 48]); P.set(-1, -2, [255, 214, 110]); P.set(0, -2, [255, 120, 40]); P.rect(-8, 1, 3, 1, [70, 74, 86]); P.set(-7, 2, [48, 50, 62]); return finish(P); },
  camp(l, st, sn) {
    const P = new Pix(50, 44, 24, 32), W = ramp(WOOD), S = ramp(st.stone), toile = ramp([232, 218, 182]), sol = ramp(sn ? [198, 186, 172] : st.sol ? st.sol[0] : st.isl ? [206, 172, 118] : [176, 142, 96]);
    for (let y = -14; y <= 8; y++) for (let x = -20; x <= 20; x++) { const e = Math.hypot(x / 20, (y + 3) / 10.5) + (hash(x >> 1, y >> 1, 21) - 0.5) * 0.12, n = hash(x, y, 22); if (e < 1) P.set(x, y, tone(sol, n < 0.05 ? 1 : n > 0.95 ? 3 : 2), e > 0.93 ? 200 : 255); }
    const Q = new Pix(50, 44, 24, 32), tente = (u, v, k, c) => { for (let r = 0; r < k; r++) for (let i = -r - 1; i <= r + 1; i++) Q.set(u + i, v - k + 1 + r, tone(r === k - 2 && c ? ramp(c) : toile, i < -r * 0.4 ? 4 : i <= 0 ? 3 : i > r ? 1 : 2)); Q.rect(u, v - (k >> 1), 1, (k >> 1) + 1, [62, 42, 40]); Q.set(u, v - k, LET.w); }, pal = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); for (let j = 0; j < 4; j++) if (j < 3 || x % 2) Q.set(x, y - j, tone(W, j === 3 ? 4 : x % 2 ? 2 : 1)); } };
    if (l > 1) { pal(-19, -4, -15, -11); pal(-15, -11, 14, -12); pal(14, -12, 18, -6); } else { pal(-17, -7, -12, -11); pal(8, -12, 14, -10); }
    if (l === 1) { tente(-9, -5, 6, AWN[0]); tente(1, -7, 7); } else if (st.corps) { st.corps(Q, l > 2 ? -11 : -14, -5, l > 2 ? 19 : 15, 1, { sn, s: 2, poor: l < 3, camp: 1 }); if (l > 2) Q.put(st.tour ? st.tour(7, 13, sn) : turret(7, 13, S), -16, -3); else tente(7, -5, 7, AWN[0]); }
    else if (l === 2) { face(Q, -14, -5, 15, 5, W, 'planches'); slope(Q, -15, -10, 17, 6, ramp([146, 112, 72]), { thatch: 1, snow: sn }); eave(Q, -14, -9, 15); door(Q, -7, -5, 2, 4); tente(7, -5, 7, AWN[0]); }
    else { const f = st.flat === 1; if (f) terrace(Q, -13, -5, 21, 7, S, { d: 6 }); else { face(Q, -13, -5, 21, 7, S, 'pierre'); slope(Q, -14, -12, 23, 6, ramp(st.lod ? [96, 100, 116] : st.roofs[0]), { snow: sn }); eave(Q, -13, -11, 21); } for (const u of [-10, -7, 0, 3]) pane(Q, u, -7, 1, 2); door(Q, -4, -5, 3, 5); tower(Q, -16, -3, 7, 14, S, 'cren', null, { round: 1 }); }
    for (const [u, v] of [[13, -5], [16, 1], [12, 6]].slice(0, l)) { Q.rect(u - 2, v - 1, 1, 2, tone(W, 1)); Q.rect(u + 2, v - 1, 1, 2, tone(W, 1)); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 4) Q.set(u + i, v - 4 + j, !i && !j ? LET.r : Math.max(Math.abs(i), Math.abs(j)) === 1 ? LET.y : LET.r); }          // cibles de paille
    Q.rect(-17, 1, 5, 1, tone(W, 3)); Q.rect(-17, 1, 1, 3, tone(W, 1)); Q.rect(-13, 1, 1, 3, tone(W, 1)); for (const i of [-16, -14]) { Q.rect(i, -3, 1, 5, tone(W, 2)); Q.set(i, -4, LET.i); }                                                                 // râtelier d'armes
    P.put(Q.ink(), 0, 0); P.put(FEU, l > 2 ? 9 : -2, 0); return P;
  },
  donjon(l, st, sn) { const S = ramp(mix(st.stone, [192, 186, 176], 0.4)), rf = ramp(st.isl ? st.church : [104, 66, 78]), P = new Pix(34, 48, 16, 44), k = st.isl || st.byz ? 'cren' : 'pyr'; tower(P, -7, -5, 5, 14, S, 'cren'); tower(P, 7, -5, 5, 14, S, 'cren'); tower(P, 0, -4, 9, 22, S, k, rf, { snow: sn }); for (const u of [-2, 2]) arch(P, u, -17, 1, 3, [44, 32, 40]); face(P, -9, 0, 19, 8, S, 'pierre', 6); for (let i = 0; i < 19; i++) { P.set(-9 + i, -8, tone(S, 4)); if (i % 2 === 0) P.set(-9 + i, -9, tone(S, 3)); } tower(P, -9, 1, 5, 11, S, 'cren', null, { round: 1 }); tower(P, 9, 1, 5, 11, S, 'cren', null, { round: 1 }); arch(P, -2, 0, 5, 6); for (let i = -1; i < 2; i += 2) P.rect(i, -4, 1, 4, [96, 70, 56]); return finish(P); },
  grange(l, st, sn) { const P = new Pix(34, 28, 12, 24), B = ramp([156, 78, 56]); face(P, -7, 0, 14, 6, B, 'planches'); slope(P, -8, -6, 16, 8, ramp(st.lod ? [206, 166, 88] : st.flat === 1 ? [212, 178, 112] : st.roofs[0]), { thatch: st.lod || st.flat === 1, snow: sn, hip: 2 }); eave(P, -7, -5, 14); P.rect(-2, -4, 5, 5, [70, 44, 34]); P.line(-2, -4, 2, 0, tone(ramp(WOOD), 3)); P.line(2, -4, -2, 0, tone(ramp(WOOD), 3)); P.rect(-5, -4, 1, 2, INK); P.rect(5, -4, 1, 2, INK); for (const [u, v, r] of [[12, 1, 3], [17, -1, 2]]) for (let j = 0; j <= r * 2; j++) { const hw = Math.min(r, Math.round((r * 2 + 1 - j) * 0.7)); for (let i = -hw; i <= hw; i++) P.set(u + i, v - j, sn && j > r ? tone(ramp(SNOW), i < 1 ? 3 : 1) : tone(ramp([224, 184, 92]), i < -hw / 3 ? 3 : i > hw / 2 ? 1 : (i + j) % 3 === 0 ? 1 : 2)); } return finish(P); },
  moulin(l, st, sn) { const P = new Pix(20, 32, 9, 27), W = ramp(st.walls[2]), S = ramp(st.stone), C = ramp(st.flat === 1 ? st.church : st.lod ? [112, 84, 74] : st.roofs[0]); for (let j = 0; j < 14; j++) { const hw = j < 4 ? 5 : j > 9 ? 3 : 4; for (let i = -hw; i <= hw; i++) P.set(i, -j, tone(j < 3 ? S : W, i < -hw / 2 ? 3 : i > hw / 2 ? 1 : j < 3 && (i + j * 2 + 20) % 4 === 0 ? 1 : 2)); } for (let r = 0; r < 6; r++) { const hw = Math.min(5, r + 1); for (let i = -hw; i <= hw; i++) P.set(i, -19 + r, sn && r < 4 ? tone(ramp(SNOW), i < 1 ? 3 : 1) : tone(C, r === 5 ? 1 : i < -1 ? 4 : i < 2 ? 2 : 1)); } door(P, -1, 0, 3, 4, [104, 64, 42]); pane(P, 1, -7, 1, 2); pane(P, -2, -9, 1, 2); return finish(P); } };
const works = new Map(); for (const k in BUILD) { const f = BUILD[k]; BUILD[k] = (l, st, sn) => { const q = k + l + (sn ? 1 : 0) + Object.keys(STYLE).find(c => STYLE[c] === st); let P = works.get(q); if (!P) works.set(q, P = st.art && st.art[k] && st.art[k](l, st, sn) || f(l, st, sn)); return P; }; }
/* Échafaudage léger à la mesure de l'ouvrage : perches, planchers clairs, échelle, et un treuil pour les grands chantiers */
const scaffolds = new Map(), scaffold = (hw, h) => { const k = hw * 100 + h; let P = scaffolds.get(k); if (!P) scaffolds.set(k, P = scaffold0(hw, h)); return P; };
function scaffold0(hw, h) {
  const P = new Pix(hw * 2 + 13, h + 16, hw + 6, h + 11), B = [92, 60, 42], C = [196, 152, 96], n = Math.max(1, Math.round(hw / 5)); for (let i = 0; i <= n; i++) { const x = Math.round(-hw + i * 2 * hw / n); for (let j = 0; j < h; j++) P.set(x, -j, j % 5 === 4 ? [60, 40, 34] : B); }
  for (let j = 5; j < h; j += 6) for (let i = -hw - 1; i <= hw + 1; i++) if (hash((i + 40) >> 2, j, 3) < 0.8 || Math.abs(i) > hw - 3) { P.set(i, -j, C); P.set(i, -j + 1, [74, 48, 40], 150); }
  for (let j = 0; j < Math.min(h, 12); j++) { P.set(-hw + 2, -j, [150, 106, 62]); if (j % 2) P.set(-hw + 3, -j, [150, 106, 62]); P.set(-hw + 4, -j, [150, 106, 62]); }
  if (hw > 8 && h > 9) { const x = hw - 2; P.line(x, -h + 1, x, -h - 7, B); P.line(x, -h - 4, x + 6, -h - 9, B); P.rect(x + 6, -h - 8, 1, 6, [214, 200, 168]); P.rect(x + 5, -h - 2, 3, 2, [170, 162, 150]); }
  for (const [u, c] of [[hw + 1, [168, 160, 148]], [hw + 3, [146, 138, 128]], [-hw - 2, [150, 106, 62]]]) { P.rect(u, -1, 2, 2, c); P.set(u, -1, mix(c, [255, 246, 214], 0.4)); } return P;
}
/* Encombrement [demi-largeur, hauteur] des bâtiments, pour les échafaudages et les vignettes */
const SIZE = { eglise: [[6, 20], [12, 36], [20, 46]], marche: [[14, 9], [16, 13], [17, 20]], guilde: [[6, 20], [9, 19], [11, 38]], forge: [[7, 17], [15, 17], [17, 17]], camp: [[19, 18], [19, 18], [19, 20]], ferme: [[16, 8], [16, 14], [16, 18]], port: [[14, 10], [16, 14], [18, 22]], donjon: [[12, 32]], murailles: [[16, 9], [18, 15], [18, 18]], fort: [[18, 20], [22, 30], [26, 38]] };

/* ---------- Murailles : on élève chaque pixel de leur tracé, toujours du fond vers l'avant ---------- */
function rampart(P, a, b, h, S, wood, up = 1) {
  if (a[1] > b[1]) [a, b] = [b, a]; const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1), flat = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) * 0.7, H = Math.max(1, Math.round(h * up)), E = flat ? [0] : wood ? [0, 1, 2] : [-1, 0, 1, 2];
  for (let k = 0; k <= n; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n); for (const e of E) {
    for (let j = 0; j < H; j++) { const q = hash(x + e, y - j, 13); let t = flat ? 2 : e < 0 ? 3 : e > 0 ? 1 : 2; if (wood) t = (x + (flat ? 0 : e)) % 2 ? 1 : 2; else if (j % 3 === 2 && q < 0.4) t--; else if (q > 0.9) t++; if (j === 0) t = 0; P.set(x + e, y - j, tone(S, t)); }
    if (up < 1) continue; if (wood) { if (flat) { if (x % 2) P.set(x, y - H, tone(S, 4)); } else P.set(x + e, y - H, tone(S, e === 0 ? (k % 2 ? 4 : 2) : e === 1 ? 1 : k % 2 ? 3 : 1)); }
    else if (flat) { P.set(x, y - H, tone(S, 4)); P.set(x, y - H - 1, tone(S, 3)); if (k % 3 !== 2) P.set(x, y - H - 2, tone(S, 4)); } else P.set(x + e, y - H, e < 0 ? tone(S, k % 3 === 2 ? 2 : 4) : e > 1 ? tone(S, k % 3 === 2 ? 1 : 3) : tone(S, e ? 2 : 1)); } }
}
/* Porte fortifiée */
const gates = new Map(), gate = (wood, S, cap, C, snow) => { const k = [wood, S[2], cap, C && C[2], snow].join('|'); let P = gates.get(k); if (!P) gates.set(k, P = gate0(wood, S, cap, C, snow)); return P; };
function gate0(wood, S, cap, C, snow) {
  const P = new Pix(26, 34, 12, 31); if (wood) { const W = ramp(WOOD); P.rect(-2, -7, 6, 8, [48, 30, 26]); for (const [x, t] of [[-4, 3], [-3, 2], [4, 2], [5, 1]]) P.rect(x, -10, 1, 11, tone(W, t)); P.set(-4, -11, tone(W, 4)); P.set(5, -11, tone(W, 3)); P.rect(-5, -8, 12, 1, tone(W, 4)); P.rect(-5, -7, 12, 1, tone(W, 1)); P.rect(-2, -6, 2, 7, tone(W, 2)); P.rect(-1, -6, 1, 7, tone(W, 1)); return P.ink(); }
  face(P, -3, 0, 7, 11, S, 'pierre'); for (let i = -3; i <= 3; i++) { P.set(i, -11, tone(S, 4)); if (i % 2) P.set(i, -12, tone(S, 4)); } for (const x of [-5, 5]) tower(P, x, 1, 5, 14, S, cap || 'cren', C, { round: 1, snow }); arch(P, -2, 0, 5, 7, tone(S, 4)); arch(P, -1, 0, 3, 6); for (let y = -5; y < -1; y++) for (const x of [-1, 1]) P.set(x, y, [104, 84, 76]); P.rect(0, -3, 1, 1, [104, 84, 76]); return P.ink();
}
const turrets = new Map(), turret = (w, h, S, cap, C, o) => { const k = [w, h, S[2], cap, C && C[2], o && o.snow, o && o.tex, o && o.round].join('|'); let P = turrets.get(k); if (!P) turrets.set(k, P = turret0(w, h, S, cap, C, o)); return P; };
const turret0 = (w, h, S, cap, C, o) => { const P = new Pix(w + 8, h + w * 3 + 8, (w >> 1) + 3, h + w * 3 + 5); tower(P, 0, 0, w, h, S, cap || 'cren', C, Object.assign({ round: 1 }, o)); return P.ink(); };

/* ---------- Champs, arbres, sol ---------- */
const FIELD = [[[122, 158, 66], [148, 174, 76], [104, 142, 60], [172, 146, 86]], [[230, 192, 84], [212, 174, 70], [148, 164, 68], [238, 208, 112]], [[178, 128, 72], [156, 110, 64], [200, 158, 88], [138, 98, 60]], [[158, 138, 106], [170, 152, 120], [146, 128, 98], [182, 166, 136]]];
/* f : centre, demi-côtés et angle, en pixels */
function field(P, f, se, sn, ok, part = 1) {
  const q = FIELD[se].map(ramp), hedge = ramp(sn ? [150, 150, 140] : se === 2 ? [122, 122, 62] : [92, 122, 60]), earth = ramp(sn ? [150, 132, 118] : [146, 108, 70]), N = ramp(SNOW), c = Math.cos(f.a), s = Math.sin(f.a), r = Math.ceil(Math.hypot(f.w, f.h)) + 1, X = Math.round(f.x), Y = Math.round(f.y), bw = 2 * f.h / f.n;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const u = x * c + y * s, v = -x * s + y * c, k = Math.max(Math.abs(u) - f.w, Math.abs(v) - f.h); if (k > 0.8 || (u + f.w) / (2 * f.w) > part || ok && !ok(X + x, Y + y)) continue; const n = hash(X + x, Y + y, 17);
    if (k > -0.4) { if (hash(Math.floor((Math.abs(u) - f.w > Math.abs(v) - f.h ? v : u) / 3) + 60, u > 0 ? 1 : 2, X + (v > 0 ? 7 : 0)) < 0.68) P.set(X + x, Y + y, tone(hedge, n < 0.4 ? 1 : n > 0.85 ? 4 : 2)); continue; } if (k > -1.4) continue;
    const b = Math.min(f.n - 1, Math.max(0, Math.floor((v + f.h) / bw))), kind = (f.t + b * (b % 3 ? 1 : 2)) % 4, R = q[kind], w = v + f.h - b * bw, row = Math.floor(w) % 3; let col;
    if (w < 0.9 && b) col = tone(earth, 3); else if (sn) col = row === 2 && n < 0.72 ? tone(N, 2) : row === 0 ? mix(tone(earth, 2), SNOW, 0.12) : mix(tone(earth, 2), SNOW, 0.36); else if (kind === 2 && se < 2) { const g = ((Math.floor(u + 60) % 3) + 3) % 3; col = row === 1 && g ? tone(R, g === 1 ? 4 : 2) : tone(earth, row === 0 ? 1 : 2); } // choux et vignes en rangs
    else col = tone(R, row === 0 ? 1 : row === 1 ? (n > 0.9 ? 4 : 3) : 2); P.set(X + x, Y + y, col); }
}
const LEAF = [[92, 142, 66], [82, 128, 58], [204, 122, 46], [128, 118, 104]];
const woods = new Map(), tree = (r, se, s, kind = 'rond') => { const k = kind + (r * 100 + se * 10 + s % 5); let P = woods.get(k); if (!P) woods.set(k, P = (ARBRES[kind] || (kind === 'rond' || kind === 'fruitier' ? tree0 : tree1))(r, se, s % 5, kind)); return P; }, ARBRES = {};
function tree1(r, se, s, kind) {
  const P = new Pix(r * 2 + 10, r * 5 + 10, r + 5, r * 5 + 5), T = tone(ramp(WOOD), 1), sn = kind === 'sapin' && se === 3;
  if (kind === 'cypres') { const h = r * 3 + 2, G = ramp([64, 104, 62]); P.rect(0, -1, 1, 2, T); for (let j = 1; j < h; j++) { const e = j / h, hw = Math.round(Math.sin(Math.min(1, e * 1.25 + 0.18) * 3.1416 * 0.94) * (r > 3 ? 2 : 1.4)); for (let i = -hw; i <= hw; i++) P.set(i, -j, tone(G, i < 0 ? 3 : i === hw && hw ? 1 : hash(i, j, s) < 0.3 ? 1 : 2)); } P.set(0, -h, tone(G, 3)); }
  else if (kind === 'sapin') { const h = r * 2 + 5, G = ramp(sn ? [104, 128, 112] : [70, 112, 72]); P.rect(0, -2, 1, 3, T); for (let j = 0; j < h; j++) { const hw = Math.floor(((h - j) * 0.42) + ((j % 3) ? 0 : 0.8)); for (let i = -hw; i <= hw; i++) P.set(i, -2 - j, sn && (j % 3 === 2 || i < 0 && hash(i, j, s) < 0.5) ? tone(ramp(SNOW), i < 1 ? 3 : 1) : tone(G, j % 3 === 0 ? 1 : i < 0 ? 3 : i > hw / 2 ? 1 : 2)); } }
  else if (kind === 'palmier') { const h = r + 5, G = ramp([98, 148, 70]), W = ramp([150, 106, 66]), l = s % 2 ? 1 : -1; for (let j = 0; j < h; j++) P.set(j > h * 0.6 ? l : 0, -j, tone(W, j % 2 ? 3 : 1)); for (const [u, v, t] of [[-1, 0, 3], [-2, 0, 3], [-3, 1, 2], [-4, 2, 1], [1, 0, 2], [2, 0, 2], [3, 1, 2], [4, 2, 1], [0, -1, 4], [-1, -2, 4], [-2, -2, 3], [-3, -1, 3], [1, -2, 3], [2, -2, 2], [3, -1, 2], [0, 1, 1], [-1, 1, 2], [1, 1, 1], [-2, 2, 2], [2, 2, 1]]) P.set(l + u, -h + v, tone(G, t)); P.set(l, -h + 2, [206, 138, 62]); }
  else { const G = ramp([134, 150, 96]), hw = r; P.rect(0, -3, 1, 4, T); P.set(1, -3, T); for (let y = -r; y <= Math.round(r * 0.5); y++) for (let x = -hw; x <= hw; x++) { const n = hash(x, y, s), d = Math.hypot(x / 1.15, y * 1.3) - r * 0.92 + (n - 0.5) * 0.5; if (d < 0) P.set(x, -r - 1 + y, tone(G, x + y * 1.4 < -r * 0.7 ? 4 : n < 0.22 ? 1 : x > r * 0.4 || y > 0 ? 1 : 2)); } }
  return P.ink(0.42);
}
function tree0(r, se, s, kind) { const P = new Pix(r * 2 + 6, r * 2 + 10, r + 2, r * 2 + 5), R = ramp(LEAF[se]); P.rect(0, -3, r > 3 ? 2 : 1, 4, tone(ramp(WOOD), 1)); const cy = -r - 2; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const n = hash(x, y, s), d = Math.hypot(x, y * 1.08) - r + (hash((Math.atan2(y, x) * 2.2 + 9) | 0, 1, s) - 0.35) * 1.4; if (d > 0 || se === 3 && n < 0.25) continue; const L = -(x * 0.55 + y * 0.85) / r + (n - 0.5) * 0.55; P.set(x, cy + y, tone(R, L > 0.62 ? 4 : L > 0.18 ? 3 : L > -0.35 ? 2 : 1)); } if (kind === 'fruitier' && se < 3) for (let i = 0; i < r * 2; i++) { const x = Math.round((hash(i, 1, s) - 0.5) * r * 1.6), y = Math.round((hash(i, 2, s) - 0.5) * r * 1.5); if (P.full(x, cy + y)) P.set(x, cy + y, se ? [226, 104, 54] : [248, 216, 222]); } if (se === 3) for (let x = -r; x < r; x++) for (let y = -r; y < 0; y++) if (P.full(x, cy + y) && !P.full(x, cy + y - 1) && x < r * 0.5) { P.set(x, cy + y, tone(ramp(SNOW), 3)); break; } return P.ink(0.42); }

/* ---------- Petites choses des rues : elles disent qui vit là ---------- */
const PX = { o: [226, 126, 54], v: [96, 146, 64], V: [130, 178, 82], T: [146, 104, 68], u: [116, 80, 54], j: [240, 206, 108], J: [214, 172, 78], z: [188, 104, 66], Z: [150, 78, 52], l: [84, 126, 168], x: [196, 74, 58], a: [96, 158, 190], q: [206, 200, 188], Q: [150, 144, 138] };
const PROPS = {
  potager: [['w.w.w.w.w.w', 'VvVVvVVvVVv', 'TTTTTTTTTTT', 'voVvoVvoVvo', 'TTTTTTTTTTT', 'VVvVVvVVvVV', 'w.w.w.w.w.w'], 5, 5],
  meule: [['...n...', '..jjJ..', '.jjJjJ.', '.jJjjJ.', 'jjjJjJJ', 'jJjjJjJ', '.nJnJn.'], 3, 5],
  charrette: [['..jjJjJ....', '.jJjjJjJ...', '.WWWWWWWw..', '.wwwwwwwwww', '..kWk......', '..WkW......', '..kWk......'], 5, 6],
  tonneaux: [['.ee..ee.', 'WWWwWWWw', 'dddddddd', 'WWWwWWWw', 'dddddddd', '.Ww..Ww.'], 4, 4],
  bois: [['..eWeW..', '.eWeWeW.', 'eWeWeWe.', 'wbwbwbwb'], 3, 3],
  linge: [['w........w', 'wiilliixxw', 'wiilliixxw', 'w.i...i..w', 'w........w'], 5, 4],
  enclos: [['W.W.W.W.W.W.', 'WWWWWWWWWWWW', 'w..yyy.....w', 'w.byyy.SS..w', 'W..b.b.SSS.W', 'WWWWWWWWWWWW', 'w.w.w.w.w.w.'], 6, 6],
  ruches: [['.jj..jj.', 'jJjJjJjJ', 'jkJJjkJJ', 'w..ww..w'], 4, 3],
  jarres: [['.z..z..', 'zzZzzZ.', 'zzZzzZz', '.Z.zZzZ', '....zZ.'], 3, 4],
  four: [['..yyy..', '.yyeee.', 'yyeeeee', 'yekkkee', 'yekgkee'], 3, 4],
  tapis: [['xxxxx.lllll', 'xgxgx.lyyyl', 'xxgxx.lyxyl', 'xgxgx.lyyyl', 'xxxxx.lllll'], 5, 4],
  tonnelle: [['vVvvVvvVv', 'VvoVvvoVv', 'vvVvoVvvV', 'w.......w', 'w.......w', 'w.......w'], 4, 5],
  poules: [['.ii....', 'gii.nn.', '.g.gnn.', '....g..', '..ii...', '.gii...', '..g....'], 3, 5],
  caisses: [['eeeee...', 'eWWWw...', 'eWwWweee', 'eWWWweWw', 'wwwwwwww'], 4, 3],
  croix: [['..q..', '..q..', 'qqqqq', '..Q..', '..Q..', '..Q..', '.qqQ.', 'qqqQQ'], 2, 7],
  tombes: [['.q...q...q.', 'qqq.qqq.qqq', '.Q...Q...Q.', '...........', '...q...q...', '..qqq.qqq..', '...Q...Q...'], 5, 6],
  banc: [['WWWWW', 'w...w'], 2, 1],
  chameau: [['.....JJ.....', '.JJ.JJJJ....', '.kJJJxxJJ...', '...JJxxJJJ..', '....JJJJJJ..', '....J..J.J..', '....J..J.J..'], 5, 6],
  puits: [['...ttt...', '..rrrrr..', '.rrrrrrr.', '..w...w..', '..w.Q.w..', '.qqqqqqQ.', '.qqaaaqQ.', '.QqqqqQQ.', '..QQQQQ..'], 4, 8],
  fontaine: [['.....a.....', '....aqa....', '....qqQ....', '..qqaqaqQ..', '.qaaaqaaaQ.', '.qaiaaaiaQ.', '.QqaaaaaqQ.', '..QQQQQQQ..'], 5, 7] };
const props = new Map(), prop = (n, sn) => { const k = n + (sn ? 1 : 0); let P = props.get(k); if (P) return P; const [t, ox, oy] = PROPS[n], bare = n === 'potager' || n === 'poules' || n === 'tombes'; P = text(sn && n === 'potager' ? t.map((r, y) => y % 2 ? r.replace(/[TVvo]/g, 'T') : r.replace(/[TVvo]/g, 'i')) : t, ox, oy, sn ? Object.assign({}, PX, { T: [172, 154, 138] }) : PX); if (sn && n !== 'tapis' && n !== 'poules' && n !== 'potager') for (let x = -ox; x < P.w; x++) for (let y = -oy; y < 3; y++) if (P.full(x, y)) { P.set(x, y, [230, 236, 244]); break; } if (!bare) P.ink(0.36, 225); props.set(k, P); return P; };

/* ---------- Quais et navires ---------- */
function pier(P, x, y, ux, uy, len, w) { const W = ramp([168, 122, 76]); for (let t = -3; t <= len; t += 0.5) for (let o = -w / 2; o <= w / 2; o += 0.5) { const X = Math.round(x + ux * t - uy * o), Y = Math.round(y + uy * t + ux * o); P.set(X, Y + 1, [36, 40, 56], 150); } for (let t = -3; t <= len; t += 0.5) for (let o = -w / 2; o <= w / 2; o += 0.5) { const X = Math.round(x + ux * t - uy * o), Y = Math.round(y + uy * t + ux * o), k = Math.floor(t + 40); P.set(X, Y, tone(W, Math.abs(o) > w / 2 - 0.6 ? 1 : k % 2 ? 2 : 3)); } for (let t = 2; t <= len; t += 5) for (const o of [-1, 1]) P.rect(Math.round(x + ux * t - uy * o * (w / 2 + 0.6)), Math.round(y + uy * t + ux * o * (w / 2 + 0.6)) - 1, 1, 3, [70, 46, 36]); }
const lighthouse = () => { const P = new Pix(14, 34, 6, 31), W = ramp([240, 230, 208]); tower(P, 0, 0, 5, 18, W, null, null, { tex: 'lisse' }); for (const j of [5, 11]) P.rect(-2, -j - 1, 5, 2, tone(ramp([190, 58, 46]), 2)); P.rect(-3, -19, 7, 1, tone(W, 1)); P.rect(-1, -22, 3, 3, [255, 220, 120]); for (let r = 0; r < 3; r++) for (let i = -r; i <= r; i++) P.set(i, -25 + r, tone(ramp([190, 58, 46]), i < 0 ? 3 : 1)); return P.ink(); };

/* ---------- Château, trois niveaux ---------- */
function castle(l, cul, sn, U = 16) {
  const st = STYLE[cul], S = ramp(mix(st.stone, [172, 168, 160], 0.4)), W = l === 1, P = new Pix(76, 78, 38, 50), m = (l > 2 ? 1.5 : 1.15) * U, n = l > 2 ? 9 : 7, w = [], I = [], G = ramp(sn ? [186, 172, 154] : st.sol ? mix(st.sol[0], [140, 142, 78], 0.3) : st.isl ? [198, 168, 114] : [126, 142, 78]);
  for (let y = -20; y <= 22; y++) for (let x = -32; x <= 32; x++) { const e = Math.hypot(x / (m * 1.22), (y - 1) / (m * 0.88)), k = hash(x, y, 31); if (e < 0.9 + hash(x >> 1, y >> 1, 8) * 0.13) P.set(x, y, tone(W ? G : ramp(sn ? [180, 162, 140] : st.sol ? st.sol[0] : st.isl ? [206, 172, 118] : [176, 150, 106]), k < 0.05 ? 1 : k > 0.95 ? 3 : 2), 240); }
  for (let i = 0; i < n; i++) { const a = 6.283 * (i + 0.25) / n; w.push([Math.round(Math.cos(a) * m), Math.round(Math.sin(a) * m * 0.68)]); }
  if (W) for (let y = -12; y <= 6; y++) for (let x = -11; x <= 11; x++) { const e = Math.hypot(x / 11, (y + 1) / 7); if (e < 1) P.set(x, y, tone(G, y < -3 && x < 3 ? 3 : x > 5 || y > 3 ? 1 : 2)); }
  for (let i = 0; i < n; i++) { const a = w[i], d = w[(i + 1) % n]; I.push([(a[1] + d[1]) / 2, () => (st.mur || rampart)(P, a, d, W ? 5 : 7, W ? ramp(WOOD) : S, W)]); if (!W) I.push([a[1] + 0.5, () => P.put(st.tour ? st.tour(5, l > 2 ? 13 : 11, sn) : turret(5, l > 2 ? 13 : 11, S), a[0], a[1] + 1)]); }
  I.push([-1, () => { if (st.reduit) return st.reduit(P, l, sn); if (W) return P.put(turret(7, 13, ramp([156, 110, 66]), 'pyr', ramp([128, 86, 54]), { snow: sn, tex: 'planches', round: 0 }), 0, -2); const k = st.isl ? 'cren' : 'pyr', C = ramp([84, 92, 116]); P.put(turret(l > 2 ? 11 : 9, l > 2 ? 24 : 18, S, k, C, { snow: sn, round: 0 }), 0, 0); if (l > 2) { P.put(turret(5, 26, S, st.isl ? 'cren' : 'fleche', C, { snow: sn }), -7, 1); for (const [x, y, w, side] of [[14, -1, 10, 0], [-17, 0, 8, 1]]) P.put(house({ w, h: 6, rh: 5, side, wall: st.walls[2], roof: side ? st.church : st.roofs[0], tex: st.lod ? 'bois' : 'pierre', snow: sn, flat: st.flat === 1, s: 3 }), x, y); P.put(prop('puits', sn), 6, 8); } else { P.put(prop('meule', sn), 10, 1); P.put(prop('tonneaux', sn), -10, 2); } }]);
  I.push([m * 0.68 + 1, () => P.put(st.porte ? st.porte(Math.min(l, 2), sn) : gate(W, S), 0, Math.round(m * 0.67))]); I.sort((a, b) => a[0] - b[0]); for (const q of I) q[1](); return P;
}

/* ---------- Figurines : soldats, gens, bêtes, chariots, navires ---------- */
const atlas = {}, atlas0 = (() => {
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
  // crâne : la faim et la fièvre des troupes coupées de leurs terres
  L.crane = text(['..iii..', '.iiiiM.', 'iiiiiMd', 'ikkikkd', 'ikkikkd', '.iikMd.', '..iMi..', '..M.d..'], 3, 7).ink(0.1, 240);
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
  // tête de pont : un camp de débarquement. Palissade de pieux, tente aux couleurs du royaume, vivres en tas, deux barques tirées sur la grève
  for (let f = 0; f < 2; f++) { const P = new Pix(58, 46, 29, 34), W = ramp(WOOD), pieu = (x, y, h) => { P.rect(x, y - h, 2, h, tone(W, 2)); P.rect(x, y - h, 1, h, tone(W, 3)); P.set(x, y - h - 1, tone(W, 4)); P.rect(x, y - 1, 2, 1, tone(W, 0)); }, V = 11;
    for (let a = 0; a <= 26; a++) { const u = Math.PI * (1 + a / 26), x = Math.round(Math.cos(u) * 21), y = Math.round(Math.sin(u) * V) - 2; pieu(x, y, 7 + (a * 7 % 3)); }
    for (let j = 0; j < 12; j++) { const w = Math.round(j * 0.75) + 1; for (let i = -w; i <= w; i++) { if (Math.abs(i) < 2 && j > 6) P.set(-7 + i, -15 + j, LET.t); else if ((i + 40) % 5 < 3) P.cloth(-7 + i, -15 + j, i < -w * 0.3 ? 1.2 : i > w * 0.5 ? 0.72 : 1); else P.set(-7 + i, -15 + j, tone(ramp([238, 224, 190]), i > w * 0.5 ? 1 : 3)); } } P.rect(-7, -17, 1, 2, LET.w);
    for (const [x, y] of [[5, -5], [10, -4], [7, -9]]) { P.rect(x, y, 5, 5, LET.W); P.rect(x, y, 5, 1, LET.e); P.rect(x + 4, y + 1, 1, 4, LET.w); P.line(x, y + 4, x + 3, y + 1, LET.w); } T(P, ['.ee.', 'WWWw', 'dddd', 'WWWw', '.Ww.'], 15, -5); T(P, ['.ee.', 'WWWw', 'dddd', 'WWWw', '.Ww.'], 0, -4); P.rect(-15, -3, 6, 2, LET.e); P.rect(-14, -5, 4, 2, LET.y);
    for (const x of [-21, 20]) { P.rect(x, -4, 2, 6, tone(W, 1)); P.set(x, -5, tone(W, 4)); } P.rect(19, -26, 1, 24, LET.w); P.set(19, -27, LET.g); for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { if (i > 6 && j > 1 && j < 5) continue; P.cloth(20 + i, -26 + j + ((i + f * 3) % 6 < 3 ? 0 : 1), (i + f * 3) % 6 < 3 ? 1.12 : 0.84); }
    P.rect(-3, 0, 7, 9, tone(W, 2)); for (let j = 0; j < 9; j += 2) P.rect(-3, j, 7, 1, tone(W, 1)); P.rect(-3, 0, 1, 9, tone(W, 3)); // le ponton
    for (const [x, y] of [[-13, 5], [13, 6]]) { for (let i = -7; i <= 7; i++) { const e = Math.abs(i) / 7, a = -Math.round(e * e * 2), b = Math.round(3 * (1 - Math.pow(e, 3))); for (let j = a; j <= b; j++) P.set(x + i, y + j, j === a ? tone(W, 4) : j === a + 1 && Math.abs(i) < 6 ? [58, 38, 30] : tone(W, j === b ? 0 : 2)); if (hash(i, x + f) < 0.5) P.set(x + i, y + 4 - (e > 0.7 ? 1 : 0), [232, 242, 244], 180); } P.line(x - 3, y - 2, x + 5, y + 1, LET.W); }
    add('tete' + f, P); }
  // échafaudages
  for (const [n, w, h] of [['ech0', 11, 11], ['ech1', 19, 19], ['ech2', 31, 29]]) L[n] = scaffold(w >> 1, h);
  return L;
})();
/* Rangement de toutes les figurines dans une seule image. greffe({ nom : sprite }) en ajoute d'autres, avant l'ouverture de la carte. */
const greffe = M => {
  const L = Object.assign({}, atlas.art, M);
  const names = Object.keys(L).sort((a, b) => L[b].h - L[a].h), W = 512, R = {}; let x = 0, y = 0, rh = 0; for (const n of names) { const s = L[n]; if (x + s.w + 2 > W) { x = 0; y += rh; rh = 0; } R[n] = [x + 1, y + 1, s.w, s.h, s.ox, s.oy]; x += s.w + 2; rh = Math.max(rh, s.h + 2); } const Hh = y + rh, base = new Uint8Array(W * Hh * 4), mask = new Uint8Array(W * Hh);
  for (const n of names) { const s = L[n], [u, v] = R[n]; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const a = (j * s.w + i) * 4, b = ((v + j) * W + u + i) * 4, k = s.d[a + 3] / 255; for (let q = 0; q < 3; q++) base[b + q] = s.d[a + q] * k; base[b + 3] = s.d[a + 3]; if (s.m) mask[b >> 2] = s.m[a >> 2]; } }
  return Object.assign(atlas, { at: R, w: W, h: Hh, base, mask, art: L });
};
greffe(atlas0);

root.FeodalisPixel = { TX, Pix, ramp, tone, mix, rng, hash, text, LET, SNOW, WOOD, STYLE, SIZE, FIELD, BUILD, dwelling, house, rampart, gate, turret, scaffold, field, tree, prop, PROPS, awning, pier, castle, tower, face, slope, atlas, gable, eave, door, arch, pane, cupola, terrace, etals, lighthouse, AWN, ARBRES, greffe };
})(typeof self !== 'undefined' ? self : globalThis);
