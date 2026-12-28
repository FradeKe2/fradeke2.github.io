/* Féodalis — les armées en campagne.
   Chaque offensive montre ses hommes : plus il y a de soldats engagés, plus on en voit sur le front.
   Purement visuel : le moteur ne sait rien de ces figurines. */
(function (root) {
'use strict';
const { R } = root.Feodalis;
/* Combien de figurines pour tant d'hommes : 50 → 13, 200 → 30, 1 000 → 80, 5 000 → 215, 12 000 → 365 */
const muster = troops => Math.min(380, Math.max(4, Math.round(1.21 * Math.pow(Math.max(0, troops), 0.608))));
const CELL = 48, POSES = 4, KINDS = 5; // 0 lancier, 1 homme d'épée, 2 archer, 3 cavalier, 4 porte-étendard
const shade = (c, k) => `rgb(${c.map(v => Math.max(0, Math.min(255, k > 1 ? v + (255 - v) * (k - 1) : v * k)) | 0).join(',')})`;

/* Planche de figurines aux couleurs d'un royaume. Dessinées tournées vers la droite, pieds en (24, 42). */
function sheet(col) {
  const cv = document.createElement('canvas'); cv.width = CELL * POSES; cv.height = CELL * KINDS; const c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round';
  const ink = 'rgba(28,18,12,.92)', cloth = shade(col, 1.08), dark = shade(col, 0.62), mail = '#8e9298', steel = '#c6cacf', skin = '#e2b78d', wood = '#6a4526';
  const line = (w, s, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
  const blob = (f, w, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.closePath(); c.fillStyle = f; c.fill(); if (w) { c.lineWidth = w; c.strokeStyle = ink; c.stroke(); } };
  const ball = (f, x, y, r, w = 1.6) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); if (w) { c.lineWidth = w; c.strokeStyle = ink; c.stroke(); } };
  for (let k = 0; k < KINDS; k++) for (let f = 0; f < POSES; f++) {
    c.save(); c.translate(f * CELL + 24, k * CELL + 42); const s = Math.sin(f / POSES * 6.2832), hit = f === 3; // f 0-2 : marche, 3 : frappe
    c.fillStyle = 'rgba(16,12,10,.3)'; c.beginPath(); c.ellipse(k === 3 ? 1 : 2, 1, k === 3 ? 15 : 8.5, k === 3 ? 4 : 2.8, 0, 0, 7); c.fill();
    if (k === 3) { // cavalier : cheval caparaçonné
      const a = f * 1.7; for (const [x, o] of [[-9, 0], [-6, 2], [7, 1], [10, 3]]) line(2.6, '#4a3220', x, -9, x + Math.sin(a + o) * 3.4, -0.5);
      blob(cloth, 1.7, -13, -18, 9, -18, 12, -13, 10, -5.5, 5, -8, 0, -5.5, -5, -8, -11, -5.5, -14, -12); blob(dark, 0, -13, -10.5, 11, -10.5, 10, -7.5, -12, -7.5);
      blob('#5b3d27', 1.6, 7, -17, 14, -26, 19, -23, 19, -20, 14, -19, 12, -12); line(2.2, '#2e1d12', 8, -18, 13, -26); line(2.2, '#2e1d12', -13, -16, -17, -9);
      c.translate(-2, -14);
    } else { line(3, '#3d2a1c', -1.6, -9, -2 - s * 3, -0.5); line(3, '#3d2a1c', 1.8, -9, 2 + s * 3, -0.5); }
    const y = k === 3 ? -1 : -Math.abs(s) * 0.8; c.translate(0, y);
    if (k === 4) { line(2.2, wood, 3, -6, 3, -39); blob(cloth, 1.4, 3, -39, 20, -37 + s, 15.5, -32.5 + s, 20, -28 + s, 3, -26); line(1.8, '#efd9a4', 5, -32.6, 14, -32.5 + s); }
    if (k === 2) { c.save(); c.translate(-6, -16); c.rotate(-0.35); blob(wood, 1.2, -2, -6, 2, -6, 2, 6, -2, 6); line(1, '#efe2c0', -1, -8, -1, -6, 1, -8.6, 1, -6); c.restore(); }
    blob(cloth, 1.7, -5, -21, 5, -21, 6.2, -7, -6.2, -7); blob(dark, 0, -5.4, -11, 5.6, -11, 6, -8, -6, -8); line(1.4, '#3a2516', -5.4, -12.5, 5.6, -12.5);
    if (k !== 2) { blob(mail, 1.2, -5, -21, 5, -21, 5.4, -17, -5.4, -17); }
    ball(k === 2 ? skin : skin, 0.8, -25, 4.4); if (k === 2) { blob(dark, 1.2, -4.4, -25, -3, -30.4, 3, -31, 5.6, -26.5, 1, -27); } else { c.beginPath(); c.arc(0.6, -26, 4.8, Math.PI * 1.02, Math.PI * 1.98); c.lineTo(5.6, -24.8); c.lineTo(-4.4, -24.4); c.closePath(); c.fillStyle = steel; c.fill(); c.lineWidth = 1.4; c.strokeStyle = ink; c.stroke(); line(1.5, '#7d8288', 4.4, -27, 4.6, -22.6); }
    if (k === 0) { const x = hit ? 9 : 5; hit ? (line(2, wood, -9, -15, 22, -17), blob(steel, 0.9, 21, -19, 29, -17.4, 21, -15)) : (line(2, wood, x, -3, x + 2, -38), blob(steel, 0.9, x, -37, x + 2.3, -45, x + 4.2, -37)); }
    if (k === 1) { const a = hit ? 0.25 : -1.15; c.save(); c.translate(5, -16); c.rotate(a); line(2.2, steel, 0, 0, 14, 0); line(2, '#caa04c', 1.5, -2.8, 1.5, 2.8); c.restore(); }
    if (k === 2) { c.save(); c.translate(7, -16); c.beginPath(); c.arc(-2, 0, 9, -1.15, 1.15); c.lineWidth = 2; c.strokeStyle = wood; c.stroke(); const p = hit ? -6 : -1; line(0.9, '#f1e6cd', 1.7, -8.2, p, 0, 1.7, 8.2); if (hit) line(1.2, '#efe2c0', p, 0, 10, 0); c.restore(); }
    if (k === 3) { hit ? (line(2, wood, -8, -15, 24, -12), blob(steel, 0.9, 23, -14, 31, -11.6, 23, -10)) : (line(2, wood, 4, -8, 10, -34), blob(cloth, 0.8, 9.5, -33, 18, -32, 9, -27)); }
    if (k !== 2 && k !== 4) { const x = k === 3 ? -5 : -4.4; blob(cloth, 1.6, x - 4.2, -19.5, x + 4.2, -19.5, x + 4, -12.5, x, -7.6, x - 4, -12.5); line(1.7, '#f3e6c4', x, -18, x, -10); line(1.7, '#f3e6c4', x - 3, -15.4, x + 3, -15.4); }
    c.restore();
  }
  return cv;
}

class Armies {
  constructor() { this.clear(); }
  clear() { this.by = new Map(); this.fallen = []; this.arrows = []; this.sheets = new Map(); this.home = []; }
  art(rd, id) { const col = rd.colors[id] || [150, 140, 124], k = col.join(); let s = this.sheets.get(k); if (!s) this.sheets.set(k, s = sheet(col)); return s; }
  /* Une case du front : [case à prendre, case tenue juste derrière] */
  post(g, a) {
    const H = a.heap.v, n = H.length; if (!n) return null;
    for (let t = 0; t < 7; t++) { const i = H[(Math.pow(Math.random(), 1.5) * n) | 0]; if (i == null || !g.prey(a, g.owner[i])) continue; for (const d of g.nb) if (g.owner[i + d] === a.from && g.ter[i + d] >= 2) return [i, i + d]; }
    return null;
  }
  recruit(g, a, s) { // les hommes arrivent par l'arrière de la flèche
    const p = a.path; let x = a.cx, y = a.cy;
    if (p && a.u < 6) { const q = p[Math.min(p.length - 1, 2)], l = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) || 1, d = 1.5 + Math.random() * (5 + s.want * 0.05), e = (Math.random() - 0.5) * Math.min(a.hw * 1.4, 4 + s.want * 0.1); x = p[0][0] - (q[0] - p[0][0]) / l * d - (q[1] - p[0][1]) / l * e; y = p[0][1] - (q[1] - p[0][1]) / l * d + (q[0] - p[0][0]) / l * e; }
    else { const f = this.post(g, a); if (f) { x = f[1] % g.w + Math.random() * 2; y = (f[1] / g.w | 0) + Math.random() * 2; } }
    const r = Math.random(), kind = s.men.length % 26 === 4 ? 4 : r < 0.42 ? 0 : r < 0.68 ? 1 : r < 0.87 ? 2 : 3;
    s.men.push({ x, y, tx: x, ty: y, k: kind, f: 1, ph: Math.random() * 9, v: (kind === 3 ? 1.35 : 0.9) + Math.random() * 0.35, i: -1, a: 0, at: 0 });
  }
  step(g, a, s, dt, sp, now) {
    const w = g.w, base = (g.tempo(a.to, a.troops) * 1.5 + 1.6) * sp;
    s.want = muster(a.troops);
    // renforts d'un côté, pertes de l'autre
    s.acc = (s.acc || 0) + dt * Math.max(14, s.want * 0.8); while (s.men.length < s.want && s.acc > 1) { this.recruit(g, a, s); s.acc--; } if (s.acc > 2) s.acc = 2;
    s.die = (s.die || 0) + dt * (4 + s.men.length * 0.12) * Math.max(0.5, sp); while (s.men.length > s.want && s.die > 1) { s.die--; const m = s.men.splice(Math.random() * s.men.length | 0, 1)[0]; this.fallen.push({ x: m.x, y: m.y, t: now, c: a.from, f: m.f }); } if (s.die > 1) s.die = 1;
    for (const m of s.men) this.walk(g, a, m, base, dt, now, false);
    // en face, les défenseurs reculent pied à pied
    const D = a.to && g.players[a.to], nd = !D ? 0 : Math.min(s.want, muster(Math.min(D.pop * 0.35, a.troops * 1.1))) * 0.8 | 0; while (s.foes.length < nd) { const f = this.post(g, a); if (!f) break; const x = f[0] % w + 0.5, y = (f[0] / w | 0) + 0.5, r = Math.random(); s.foes.push({ x: x + (x - f[1] % w) * 3, y: y + (y - (f[1] / w | 0)) * 3, tx: x, ty: y, k: s.foes.length % 28 === 3 ? 4 : r < 0.5 ? 0 : r < 0.72 ? 1 : 2, f: -1, ph: Math.random() * 9, v: 1, i: -1, a: 0, at: 0 }); } if (s.foes.length > nd) { const m = s.foes.pop(); if (Math.random() < 0.5) this.fallen.push({ x: m.x, y: m.y, t: now, c: a.to, f: m.f }); }
    for (const m of s.foes) this.walk(g, a, m, base * 1.1, dt, now, true);
    // volées de flèches
    if (a.to && sp && Math.random() < dt * Math.min(9, s.men.length * 0.12)) { const L = Math.random() < 0.55 ? [s.men, s.foes] : [s.foes, s.men], p = L[0][Math.random() * L[0].length | 0], q = L[1][Math.random() * L[1].length | 0]; if (p && q && Math.hypot(p.x - q.x, p.y - q.y) < 14) this.arrows.push({ x: p.x, y: p.y, u: q.x + Math.random() - 0.5, v: q.y + Math.random() - 0.5, t: now }); }
  }
  walk(g, a, m, base, dt, now, foe) {
    const w = g.w; m.a = Math.min(1, m.a + dt * 2.5);
    if (m.i < 0 || g.owner[m.i] === a.from || !g.prey(a, g.owner[m.i])) { // la case est prise : on marche vers la suivante
      if (now > (m.wait || 0)) { const f = this.post(g, a); m.wait = now + 160 + Math.random() * 500; if (f) { m.i = f[0]; const x0 = f[1] % w + 0.5, y0 = (f[1] / w | 0) + 0.5, dx = f[0] % w + 0.5 - x0, dy = (f[0] / w | 0) + 0.5 - y0, b = foe ? 1.35 + Math.random() * 1.2 : m.k === 2 ? -1.1 - Math.random() * 1.6 : -Math.pow(Math.random(), 2) * 1.6 + 0.1, e = (Math.random() - 0.5) * 1.1; m.tx = x0 + dx * b - dy * e; m.ty = y0 + dy * b + dx * e; m.fx = (foe ? -1 : 1) * dx; } } }
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), st = base * m.v * (d > 12 ? 2.6 : d > 5 ? 1.7 : 1) * dt; m.mv = d > 0.12 && base > 0;
    if (m.mv) { const q = Math.min(1, st / d); m.x += dx * q; m.y += dy * q; if (Math.abs(dx) > 0.05) m.f = dx > 0 ? 1 : -1; m.ph += dt * 7 * Math.min(2, base / 2); } else if (m.fx) m.f = m.fx;
  }
  draw(g, rd, ui, now, dt, speed) {
    const c = rd.ctx, z = rd.cam.z; if (this.g !== g) { this.clear(); this.g = g; } const seen = new Set(), L = [], sp = Math.min(3, speed);
    const h = Math.max(11, Math.min(26, 9 + z * 0.95)), few = z < 1.1 ? 0 : z < 2.4 ? 0.4 : 1, m = 40 + 34 * z;
    for (const a of g.attacks) {
      const [x, y] = rd.toScr(a.cx, a.cy), near = a.from === ui.me || a.to === ui.me; if (x < -m || y < -m || x > rd.W + m || y > rd.H + m) { if (this.by.has(a.id) && !near) this.by.delete(a.id); else if (this.by.has(a.id)) seen.add(a.id); continue; }
      let s = this.by.get(a.id); if (!s) this.by.set(a.id, s = { men: [], foes: [], from: a.from, to: a.to, want: 0 }); seen.add(a.id); if (!s.men.length && a.u > 6) s.acc = 1e3;
      this.step(g, a, s, dt, sp, now); if (few) { for (const [T, id] of [[s.men, a.from], [s.foes, a.to]]) { const A = this.art(rd, id); for (let i = 0; i < T.length * few; i++) L.push([T[i], A]); } this.rafts(g, rd, a, z, h, now, ui.still, L); }
    }
    for (const [id, s] of this.by) if (!seen.has(id)) { this.by.delete(id); for (const q of s.men) this.home.push({ m: q, id: s.from, t: now }); } // l'offensive est finie : les hommes rentrent
    if (this.home.length > 500) this.home.splice(0, this.home.length - 500);
    this.home = this.home.filter(q => { const t = (now - q.t) / 2600; if (t > 1) return false; q.m.a = 1 - t; q.m.mv = 1; q.m.ph += dt * 7; const P = g.players[q.id]; if (P) { const u = P.cx - q.m.x, v = P.cy - q.m.y, l = Math.hypot(u, v) || 1; q.m.x += u / l * dt * 1.4; q.m.y += v / l * dt * 1.4; q.m.f = u > 0 ? 1 : -1; } if (few) L.push([q.m, this.art(rd, q.id)]); return true; });
    if (!few) return;
    if (this.fallen.length > 260) this.fallen.splice(0, this.fallen.length - 260); this.fallen = this.fallen.filter(f => { const t = (now - f.t) / 6500; if (t > 1) return false; const [x, y] = rd.toScr(f.x, f.y); if (x < -20 || y < -20 || x > rd.W + 20 || y > rd.H + 20) return true; const k = h / 44; c.globalAlpha = Math.min(0.75, 1.5 * (1 - t)); c.save(); c.translate(x, y); c.rotate(Math.min(1, t * 26) * 1.45 * f.f); c.scale(f.f, 1); c.drawImage(this.art(rd, f.c), 0, CELL, CELL, CELL, -24 * k, -42 * k, CELL * k, CELL * k); c.restore(); return true; }); c.globalAlpha = 1;
    L.sort((a, b) => a[0].y - b[0].y); const S = CELL * h / 38, ox = 24 * h / 38, oy = 42 * h / 38, d = rd.dpr;
    for (const [q, A] of L) {
      const [x, y] = rd.toScr(q.x, q.y); if (x < -30 || y < -30 || x > rd.W + 30 || y > rd.H + 30) continue; const i = (q.y | 0) * g.w + (q.x | 0), wet = !q.boat && g.ter[i] < 2 && !g.brg[i]; if (wet) this.raft(c, x, y, h, ui.still ? 0 : now, q.ph);
      const f = q.mv ? (q.ph | 0) % 3 : speed && !ui.still && q.i >= 0 && (now / 260 + q.ph * 3 | 0) % 3 === 0 ? 3 : 1; c.globalAlpha = q.a; c.setTransform(d * q.f, 0, 0, d, x * d, (y - (wet || q.boat ? h * 0.12 : 0)) * d); c.drawImage(A, f * CELL, q.k * CELL, CELL, CELL, -ox, -oy, S, S);
    } c.setTransform(d, 0, 0, d, 0, 0); c.globalAlpha = 1;
    this.arrows = this.arrows.filter(f => { const t = (now - f.t) / 620; if (t > 1) return false; const p = u => { const [x, y] = rd.toScr(f.x + (f.u - f.x) * u, f.y + (f.v - f.y) * u); return [x, y - h * 0.5 - Math.sin(u * 3.1416) * h * 1.3]; }, [x0, y0] = p(Math.max(0, t - 0.09)), [x1, y1] = p(t); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = 1.3; c.strokeStyle = 'rgba(40,24,14,.85)'; c.stroke(); return true; });
  }
  raft(c, x, y, h, now, ph) { const b = Math.sin(now / 420 + ph) * 0.8; c.save(); c.translate(x, y + b); c.fillStyle = 'rgba(226,240,240,.4)'; c.beginPath(); c.ellipse(0, 2, h * 0.72, h * 0.2, 0, 0, 7); c.fill(); c.fillStyle = '#6b4527'; c.fillRect(-h * 0.5, -h * 0.12, h, h * 0.26); c.fillStyle = '#a5784a'; for (let i = 0; i < 4; i++) c.fillRect(-h * 0.5, -h * 0.12 + i * h * 0.065, h, h * 0.045); c.strokeStyle = 'rgba(30,18,10,.8)'; c.lineWidth = 0.8; c.strokeRect(-h * 0.5, -h * 0.12, h, h * 0.26); c.restore(); }
  /* Traversée d'un fleuve : trois radeaux chargés d'hommes */
  rafts(g, rd, a, z, h, now, still, L) {
    if (z < 2.2) return; const c = rd.ctx; for (const f of a.ford) { if (f.b || f.done || f.t1 < a.clock) continue; const t = Math.max(0, Math.min(1, (a.clock - f.t0) / (f.t1 - f.t0))), x0 = f.i % g.w + 0.5, y0 = (f.i / g.w | 0) + 0.5, dx = f.x + 0.5 - x0, dy = f.y + 0.5 - y0, l = Math.hypot(dx, dy) || 1, A = this.art(rd, a.from);
      for (let k = 0; k < 3; k++) { const u = Math.max(0, Math.min(1, t * 1.25 - k * 0.11)), o = (k - 1) * (0.7 + 6 / z), x = x0 + dx * u - dy / l * o, y = y0 + dy * u + dx / l * o, [X, Y] = rd.toScr(x, y); this.raft(c, X, Y, h * 1.25, still ? 0 : now, k); for (let j = 0; j < 2; j++) L.push([{ x: x + (j - 0.5) * h * 0.55 / z, y, k: j ? 0 : 1, f: dx < 0 ? -1 : 1, a: 1, ph: 0, i: -1, boat: 1 }, A]); } }
  }
}
root.FeodalisArmees = { Armies, muster };
})(self);
