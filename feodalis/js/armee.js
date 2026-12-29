/* Féodalis — les armées en campagne.
   Chaque offensive montre quelques hommes : plus il y a de soldats engagés, plus on en voit sur le front.
   Personne ne passe la frontière : l'assaillant marche sur la terre déjà prise, le défenseur sur la sienne.
   Purement visuel : le moteur ne sait rien de ces figurines. */
(function (root) {
'use strict';
/* Combien de figurines pour tant d'hommes : 50 → 6, 200 → 11, 1 000 → 25, 5 000 → 57, 12 000 → 88 */
const muster = troops => Math.min(110, Math.max(3, Math.round(0.8 * Math.sqrt(Math.max(0, troops)))));
const rnd = Math.random;

class Armies {
  constructor() { this.clear(); }
  clear() { this.poches = new Map(); this.by = new Map(); this.fallen = []; this.arrows = []; this.home = []; }
  /* Une case du front toute proche de (x, y), sinon n'importe où sur le front */
  near(g, a, x, y, r = 4) {
    const w = g.w; let best = null, bd = 1e9, hit = 0; for (let t = 0; t < 34 && hit < 4; t++) { const u = (x + (rnd() - 0.5) * 2 * r) | 0, v = (y + (rnd() - 0.5) * 2 * r) | 0; if (u < 1 || v < 1 || u >= w - 1 || v >= g.h - 1) continue; const j = v * w + u; if (g.owner[j] !== a.base || g.ter[j] < 2) continue; for (const e of g.nb) if (g.ter[j + e] >= 2 && g.prey(a, g.owner[j + e])) { hit++; const d = Math.hypot(u - x, v - y) + rnd(); if (d < bd) { bd = d; best = { i: j + e, j, d }; } break; } }
    return best || this.post(g, a, x, y, 14);
  }
  /* Une case du front, la plus proche de (x, y) parmi quelques-unes tirées au sort : [case à prendre, case tenue juste derrière] */
  post(g, a, x, y, tries = 9) {
    const H = a.heap.v, n = H.length, w = g.w; if (!n) return null; let best = null, bd = 1e9;
    for (let t = 0; t < tries; t++) { const i = H[(rnd() * n) | 0]; if (i == null || !g.prey(a, g.owner[i])) continue; const d = x == null ? rnd() : Math.hypot(i % w - x, (i / w | 0) - y); if (d >= bd) continue; for (const e of g.nb) if (g.owner[i + e] === a.base && g.ter[i + e] >= 2) { best = [i, i + e]; bd = d; break; } }
    return best && { i: best[0], j: best[1], d: bd };
  }
  /* Peut-on poser le pied ici ? Chez soi, sur la terre ferme ou sur un pont */
  own(g, id, x, y) { if (x < 0 || y < 0 || x >= g.w || y >= g.h) return false; const i = (y | 0) * g.w + (x | 0); return g.owner[i] === id && (g.ter[i] >= 2 || !!g.brg[i]); }
  /* Où se tient un homme, une fois son poste choisi */
  aim(g, a, m, f, foe) {
    const w = g.w, x0 = f.j % w + 0.5, y0 = (f.j / w | 0) + 0.5, dx = f.i % w + 0.5 - x0, dy = (f.i / w | 0) + 0.5 - y0, id = foe ? a.to : a.base; m.i = f.i; m.fx = (foe ? -1 : 1) * dx;
    for (let t = 0; t < 5; t++) { const b = foe ? 1.75 + rnd() * 1.3 : -(m.k === 2 ? 0.9 + rnd() * 1.5 : rnd() * rnd() * 1.6), e = (rnd() - 0.5) * (t ? 0.6 : 1.6), x = x0 + dx * b - dy * e, y = y0 + dy * b + dx * e + 0.3; if (this.own(g, id, x, y)) { m.tx = x; m.ty = y; return true; } }
    if (foe) return false; m.tx = x0; m.ty = y0 + 0.3; return true;
  }
  recruit(g, a, s, foe) {
    const T = foe ? s.foes : s.men, r = rnd(), k = T.length % 18 === 4 ? 4 : r < 0.42 ? 0 : r < 0.7 ? 1 : r < 0.88 || foe ? 2 : 3, m = { x: 0, y: 0, tx: 0, ty: 0, k, f: foe ? -1 : 1, ph: rnd() * 9, v: (k === 3 ? 1.3 : 0.9) + rnd() * 0.3, i: -1, a: 0, st: 0 };
    // par petites troupes : on complète la dernière formée, puis on en lève une autre plus loin ; les défenseurs accourent en face
    const last = T[T.length - 1], n = last ? T.filter(q => q.q === last.q && !q.out).length : 9, c = n && n < 7 + (last ? last.q % 4 : 0) ? T.find(q => q.q === last.q && !q.out) : null; m.q = c ? last.q : (s.q = (s.q || 0) + 1); let f;
    if (c) f = this.near(g, a, c.x, c.y, 3.5); else if (foe && s.men.length) { const e = s.men[rnd() * s.men.length | 0]; f = this.near(g, a, e.x, e.y); } else if (a.path) f = this.post(g, a, a.cx + (rnd() - 0.5) * a.hw * 1.4, a.cy + (rnd() - 0.5) * a.hw * 1.4, 14); else { let bd = -1; for (let t = 0; t < 5; t++) { const e = this.post(g, a, null, null, 2); if (!e) continue; const u = e.j % g.w, v = (e.j / g.w) | 0; let d = 60; for (const o of T) d = Math.min(d, Math.hypot(o.x - u, o.y - v)); if (d > bd) { bd = d; f = e; } } }
    if (!f || !this.aim(g, a, m, f, foe)) return false;
    m.x = m.tx; m.y = m.ty; const h = foe ? 0 : 3, ux = m.tx - (f.i % g.w + 0.5), uy = m.ty - ((f.i / g.w | 0) + 0.5), l = Math.hypot(ux, uy) || 1; if (h && this.own(g, a.base, m.tx + ux / l * h, m.ty + uy / l * h)) { m.x += ux / l * h; m.y += uy / l * h; } T.push(m); return true;
  }
  step(g, a, s, dt, sp, now) {
    const base = (g.tempo(a.to, a.troops) * 1.5 + 1.6) * sp, D = a.to && g.players[a.to];
    // renforts d'un côté, pertes de l'autre
    const raise = (T, want, foe) => {
      const A = foe ? 'b' : 'c'; s[A] = Math.min(2, (s[A] || 0) + dt * Math.max(8, want * 0.7)); while (T.length < want && s[A] >= 1) { s[A]--; if (!this.recruit(g, a, s, foe)) break; }
      const B = foe ? 'e' : 'd'; s[B] = Math.min(1, (s[B] || 0) + dt * (2 + T.length * 0.1) * Math.max(0.5, sp)); while (T.length > want && s[B] >= 1) { s[B]--; const m = T.splice(rnd() * T.length | 0, 1)[0]; if (sp && a.to) this.fall(m, foe ? a.to : a.from, now); }
    };
    raise(s.men, muster(a.troops), false); raise(s.foes, !D ? 0 : Math.min(muster(a.troops), muster(Math.min(D.pop * 0.35, a.troops * 1.1))) * 0.75 | 0, true);
    s.men = s.men.filter(m => this.walk(g, a, m, base, dt, now, false)); s.foes = s.foes.filter(m => this.walk(g, a, m, base * 1.15, dt, now, true));
    // volées de flèches
    if (a.to && sp && rnd() < dt * Math.min(6, s.men.length * 0.1)) { const L = rnd() < 0.55 ? [s.men, s.foes] : [s.foes, s.men], p = L[0][rnd() * L[0].length | 0], q = L[1][rnd() * L[1].length | 0]; if (p && q && Math.hypot(p.x - q.x, p.y - q.y) < 9) this.arrows.push({ x: p.x, y: p.y, u: q.x + rnd() - 0.5, v: q.y + rnd() - 0.5, t: now }); }
  }
  fall(m, id, now) { if (this.fallen.length > 120) this.fallen.shift(); this.fallen.push({ x: m.x, y: m.y, t: now, c: id, f: m.f }); }
  /* Un pas. Renvoie faux quand l'homme quitte la scène. */
  walk(g, a, m, base, dt, now, foe) {
    const id = foe ? a.to : a.base, who = foe ? a.to : a.from; if (m.out) { m.a -= dt * 3; return m.a > 0; } m.a = Math.min(1, m.a + dt * 2.5);
    if (!this.own(g, id, m.x, m.y)) { if (foe && base && rnd() < 0.5) { this.fall(m, who, now); return false; } m.out = 1; return true; } // la terre a changé de mains sous ses pieds
    if (m.i < 0 || g.owner[m.i] === a.base || !g.prey(a, g.owner[m.i])) { // la case est prise : on marche vers la suivante
      if (now > (m.wait || 0)) { m.wait = now + 180 + rnd() * 420; const f = this.near(g, a, m.x, m.y); if (!f) m.i = -1; else if (f.d > 13 || !this.aim(g, a, m, f, foe)) { m.out = 1; return true; } else m.st = 0; } }
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), st = base * m.v * (d > 5 ? 1.7 : 1) * dt; m.mv = d > 0.12 && base > 0;
    if (!m.mv) { if (m.fx) m.f = m.fx > 0 ? 1 : -1; return true; }
    const q = Math.min(1, st / d), u = m.x + dx * q, v = m.y + dy * q; if (Math.abs(dx) > 0.05) m.f = dx > 0 ? 1 : -1; m.ph += dt * 7 * Math.min(2, base / 2);
    if (this.own(g, id, u, v)) { m.x = u; m.y = v; } else if (Math.abs(dx) > 0.1 && this.own(g, id, u, m.y)) m.x = u; else if (Math.abs(dy) > 0.1 && this.own(g, id, m.x, v)) m.y = v; else { m.mv = false; m.st += dt; if (m.st > 0.7) m.out = 1; } // rivière, mer ou frontière : on ne passe pas
    return true;
  }
  /* Met en scène tout ce qui se bat, avant que la carte ne soit composée */
  stage(g, rd, ui, now, dt, speed) {
    const z = rd.cam.z; if (this.g !== g) { this.clear(); this.g = g; } const seen = new Set(), sp = Math.min(3, speed), few = z < 1.1 ? 0 : z < 2.4 ? 0.45 : 1, m = 40 + 34 * z, vis = (x, y) => { const [u, v] = rd.toScr(x, y); return u > -30 && v > -30 && u < rd.W + 30 && v < rd.H + 30; };
    const show = (q, id, hit) => { if (!vis(q.x, q.y)) return; const f = q.mv ? (q.ph | 0) % 3 : hit && !ui.still && q.i >= 0 && (now / 270 + q.ph * 3 | 0) % 3 === 0 ? 3 : 1; rd.put('s' + q.k + f, q.x, q.y, { col: rd.colors[id] || [150, 140, 124], flip: q.f < 0, a: Math.max(0, Math.min(1, q.a)), big: 1 }); };
    for (const a of g.attacks) {
      const [x, y] = rd.toScr(a.cx, a.cy), wide = a.path ? m : m + g.reachOf(a) * z; if (x < -wide || y < -wide || x > rd.W + wide || y > rd.H + wide) { this.by.delete(a.id); continue; }
      let s = this.by.get(a.id); if (!s) this.by.set(a.id, s = { men: [], foes: [], from: a.from, base: a.base, to: a.to }); seen.add(a.id); this.step(g, a, s, dt, sp, now); if (!few) continue;
      for (const [T, id] of [[s.men, a.from], [s.foes, a.to]]) for (let i = 0, n = Math.ceil(T.length * few); i < n; i++) { show(T[i], id, speed && a.to); if (a.cut && id === a.from && i % 2 === 0) this.crane(rd, T[i], now, ui.still); } if (z > 2.2) this.rafts(g, rd, a, now, ui.still);
    }
    for (const [id, s] of this.by) if (!seen.has(id)) { this.by.delete(id); for (const q of s.men) this.home.push({ m: q, id: s.from, base: s.base, t: now }); } if (this.home.length > 240) this.home.splice(0, this.home.length - 240);
    // l'offensive est finie : les hommes rentrent, sans quitter leurs terres
    this.home = this.home.filter(({ m: q, id, base, t: t0 }) => { const t = (now - t0) / 2600, P = g.players[id]; if (t > 1 || !P || !this.own(g, base, q.x, q.y)) return false; q.a = 1 - t; const u = P.cx - q.x, v = P.cy - q.y, l = Math.hypot(u, v) || 1, x = q.x + u / l * dt * 1.4, y = q.y + v / l * dt * 1.4; q.mv = this.own(g, base, x, y); if (q.mv) { q.x = x; q.y = y; q.ph += dt * 7; q.f = u > 0 ? 1 : -1; } if (few) show(q, id, false); return true; });
    this.cernes(g, rd, ui, now, dt, few, vis, show);
    this.fallen = this.fallen.filter(f => { const t = (now - f.t) / 5000; if (t > 1) return false; if (few && vis(f.x, f.y)) rd.put('mort', f.x, f.y, { col: rd.colors[f.c], flip: f.f < 0, a: Math.min(0.85, 1.7 * (1 - t)), big: 1 }); return true; });
    this.arrows = this.arrows.filter(f => { const t = (now - f.t) / 620; if (t > 1) return false; if (few === 1) { const s = 1 - 2 * t; rd.put('trait' + (s > 0.33 ? 0 : s < -0.33 ? 2 : 1), f.x + (f.u - f.x) * t, f.y + (f.v - f.y) * t - 0.6 - Math.sin(t * 3.1416) * 1.3, { flip: f.u < f.x, big: 1 }); } return true; });
  }
  /* Un petit crâne au-dessus de la tête : la faim et la fièvre gagnent */
  crane(rd, m, now, still) { rd.put('crane', m.x, m.y - (m.k === 3 ? 2.35 : 1.95) - (still ? 0 : Math.sin(now / 430 + m.ph) * 0.09), { a: Math.max(0, Math.min(1, m.a)), big: 1 }); }
  /* Les troupes prises dans une poche attendent là, de moins en moins nombreuses */
  cernes(g, rd, ui, now, dt, few, vis, show) {
    const vus = new Set(); for (const p of g.pokes) {
      const key = p.id + ':' + p.t0, w = g.w, r = Math.sqrt(p.n) * 0.75 + 1; vus.add(key); let s = this.poches.get(key); if (!s) this.poches.set(key, s = { men: [], id: p.id }); if (!few || !vis(p.x, p.y)) continue;
      const want = Math.min(18, p.men < 1 ? 0 : Math.max(2, Math.round(muster(p.men) * 0.6))); for (let t = 0; t < 12 && s.men.length < want; t++) { const x = p.x + (rnd() - 0.5) * 2 * r, y = p.y + (rnd() - 0.5) * 2 * r, i = (y | 0) * w + (x | 0); if (this.own(g, p.id, x, y) && g.cut[i]) s.men.push({ x, y, k: rnd() < 0.5 ? 0 : rnd() < 0.6 ? 1 : 2, f: rnd() < 0.5 ? -1 : 1, ph: rnd() * 9, a: 0, i: -1, mv: false }); }
      if (s.men.length > want && ui.speed) this.fall(s.men.pop(), p.id, now);
      s.men = s.men.filter(m => { if (!this.own(g, p.id, m.x, m.y)) { this.fall(m, p.id, now); return false; } m.a = Math.min(1, m.a + dt * 2); return true; }); s.men.forEach((m, i) => { show(m, p.id, false); if (i % 2 === 0) this.crane(rd, m, now, ui.still); });
    }
    for (const [k, s] of this.poches) if (!vus.has(k)) { this.poches.delete(k); for (const m of s.men) if (this.own(g, s.id, m.x, m.y)) this.home.push({ m, id: s.id, base: s.id, t: now }); else this.fall(m, s.id, now); } // délivrés, ou perdus
  }
  /* Traversée d'un fleuve : un radeau chargé d'hommes, ou plusieurs pour une grande armée */
  rafts(g, rd, a, now, still) {
    const n = a.troops > 1500 ? 3 : a.troops > 300 ? 2 : 1, col = rd.colors[a.from]; for (const f of a.ford) {
      if (f.b || f.done || f.t1 < a.clock) continue; const t = Math.max(0, Math.min(1, (a.clock - f.t0) / (f.t1 - f.t0))), x0 = f.i % g.w + 0.5, y0 = (f.i / g.w | 0) + 0.5, dx = f.x + 0.5 - x0, dy = f.y + 0.5 - y0, l = Math.hypot(dx, dy) || 1;
      for (let k = 0; k < n; k++) { const u = Math.max(0, Math.min(1, t * 1.25 - k * 0.11)), o = (k - (n - 1) / 2) * 1.5, x = x0 + dx * u - dy / l * o, y = y0 + dy * u + dx / l * o + (still ? 0 : Math.sin(now / 420 + k) * 0.05); rd.put('radeau', x, y, { big: 1 }); for (let j = 0; j < 2; j++) rd.put('s' + (j ? 0 : 1) + '1', x + (j - 0.5) * 0.6, y + 0.01, { col, flip: dx < 0, big: 1 }); }
    }
  }
}
root.FeodalisArmees = { Armies, muster };
})(self);
