/* Féodalis — intelligence artificielle des royaumes et des petits seigneurs.
   Elle joue avec les mêmes ordres et les mêmes règles que le joueur : pas de triche sur la vision ni les coûts,
   seule la croissance change avec la difficulté. */
(function (root) {
'use strict';
const { R } = root.Feodalis;

function neighbours(g, p) {
  const out = []; let free = 0; const N = g.N;
  for (let b = 0; b < N; b++) { const l = g.adj[p.id * N + b]; if (!l) continue; if (!b) free = l; else if (g.players[b].alive) out.push([g.players[b], l]); }
  return [out, free];
}
const busy = (g, p) => { let t = 0; for (const a of g.attacks) if (a.from === p.id) t += a.troops; return t; };

function minor(g, p) {
  p.think = g.tick + 45 + (g.rnd() * 40 | 0);
  if (p.cells < R.minor.max && p.pop > p.cap * 0.42 && g.borders(p.id, 0) && !g.attacks.some(a => a.from === p.id)) return void g.attack(p.id, 0, p.pop * 0.25);
  const foe = g.attacks.filter(a => a.to === p.id).sort((a, b) => b.troops - a.troops)[0];
  if (foe && p.pop > p.cap * 0.25 && g.rnd() < 0.5) g.attack(p.id, foe.from, p.pop * 0.22);
}

function buildings(g, p, ns) {
  const mine = []; g.blds.forEach((b, k) => { if (b && b.owner === p.id) mine.push(k); }); const towns = mine.filter(k => g.blds[k].type === 'ville'), forts = mine.length - towns.length, hot = ns.some(([q]) => g.hostile(p.id, q.id));
  const box = p.box, at = () => [box[0] + g.rnd() * (box[2] - box[0]) | 0, box[1] + g.rnd() * (box[3] - box[1]) | 0];
  // fonder tant que le domaine a de la place
  if (towns.length < 2 + p.cells / 1100 && p.gold > g.priceOf(p, 'ville') * 1.05) for (let k = 0; k < 8; k++) { const i = g.siteNear(p.id, 'ville', ...at(), 6); if (i != null && !g.build(p.id, 'ville', i)) return; }
  // améliorer une ville, selon le caractère du souverain
  if (towns.length) for (let k = 0; k < 3; k++) {
    const t = towns[(g.rnd() * towns.length) | 0], b = g.blds[t]; if (b.work) continue; let best = null, bs = 0;
    for (const key in R.works) { const o = g.improveInfo(p.id, t, key); if (o.why) continue; const w = { ferme: 1.5, marche: 1.4, camp: 0.7 + p.trait.bold * 0.4, port: 0.7 + p.trait.sea * 0.8, eglise: 1 + p.trait.loyal * 0.4, murailles: hot ? 1.5 : 0.7, forge: 0.4 + p.trait.bold * 0.5, guilde: 1.2 }[key] * (1 - o.lvl * 0.22) * (0.75 + g.rnd() * 0.5) / Math.pow(o.cost / 300, 0.4); if (w > bs) { bs = w; best = key; } }
    if (best) { g.improve(p.id, t, best); return; }
  }
  // tenir la frontière la plus menacée
  if (ns.length && forts < 1 + p.cells / 4500 && p.gold > g.priceOf(p, 'fort') * (hot ? 1.1 : 2)) { const q = ns.slice().sort((a, b) => g.power(b[0]) - g.power(a[0]))[0][0], f = 0.35 + g.rnd() * 0.3, i = g.siteNear(p.id, 'fort', p.cx + (q.cx - p.cx) * f | 0, p.cy + (q.cy - p.cy) * f | 0, 12); if (i != null) return void g.build(p.id, 'fort', i); }
  for (const k of mine) if (g.blds[k].type === 'fort' && hot && !g.improveInfo(p.id, k).why) return void g.improve(p.id, k, 'fort');
}

function think(g, p) {
  if (p.kind === 'minor') return minor(g, p);
  const D = R.diff[g.opt.diff]; p.think = g.tick + D.think + (g.rnd() * D.think | 0);
  const [ns, free] = neighbours(g, p), fill = p.pop / p.cap, my = g.power(p), out = busy(g, p), winter = g.season.key === 'hiver';

  // 1. se défendre : contre-attaquer le plus gros assaillant
  const foes = g.attacks.filter(a => a.to === p.id).sort((a, b) => b.troops - a.troops);
  if (foes.length && fill > 0.18 && !g.attacks.some(a => a.from === p.id && a.to === foes[0].from)) {
    if (foes[0].troops > p.pop * 1.3 && g.rnd() < 0.35 && !g.allied(p.id, foes[0].from)) g.offerPact(p.id, foes[0].from);
    g.attack(p.id, foes[0].from, Math.min(p.pop * 0.45, foes[0].troops * 1.1)); return;
  }
  // 2. s'étendre sur les terres libres
  if (free > 3 && fill > 0.27 && !g.attacks.some(a => a.from === p.id && !a.to)) { g.attack(p.id, 0, p.pop * (0.2 + 0.12 * p.trait.bold)); }
  // 3. bâtir
  if (g.rnd() < 0.5) buildings(g, p, ns);
  // 4. diplomatie
  if (g.rnd() < 0.16 && ns.length) {
    const [q] = ns[(g.rnd() * ns.length) | 0];
    if (!g.allied(p.id, q.id)) {
      if (q.kind !== 'human' && !p.suz && g.vassalAnswer(p.id, q.id)[0] && g.rnd() < 0.5) g.demandVassal(p.id, q.id);
      else if (q.kind !== 'minor' && g.r(p.id, q.id) > -35 && g.power(q) > my * 0.85 && p.trait.loyal > 0.3 && !g.attacks.some(a => a.from === p.id && a.to === q.id)) g.offerPact(p.id, q.id);
    }
  }
  // 5. choisir une guerre : la proie la plus rentable, jamais deux grandes guerres à la fois
  // une grande puissance au complet n'attend pas : elle force la décision, sur terre ou sur mer
  const share = g.landTotal * 0.24, big = fill > 0.9 && g.realm(p.id) > g.landTotal * 0.15;
  if (fill > (winter ? 0.72 : 0.5) && out < my * 0.22) {
    let best = null, bs = 0;
    for (const [q, l] of ns) {
      if (g.allied(p.id, q.id) || g.truce(p.id, q.id)) continue; const pw = g.power(q) + 1, ratio = my / pw, need = D.bold / p.trait.bold * (q.kind === 'minor' ? 0.62 : 1) * (free > 40 && q.kind !== 'minor' ? 1.5 : 1) * (big ? 0.55 : 1);
      const leader = g.realm(q.id) > share; if (ratio < (leader ? need * 0.55 : need)) continue;
      let s = Math.min(4, ratio) * (0.6 + Math.min(1, l / 60)) - g.r(p.id, q.id) / 60; if (leader) s += 2; if (q.kind === 'human') s *= D.human; if (g.hostile(p.id, q.id)) s *= 1.35;
      for (const b of g.blds) if (b && b.owner === q.id && b.type === 'ville') s += 0.08 + b.pop / 60000;
      if (s > bs) { bs = s; best = q; }
    }
    if (best) { const send = p.pop * Math.min(0.55, 0.26 + 0.12 * p.trait.bold + (best.kind === 'minor' ? 0 : 0.08)); return void g.attack(p.id, best.id, send); }
  }
  // 6. prendre la mer quand la terre ne suffit plus
  if (fill > 0.62 && g.rnd() < (big ? 0.35 : 0.05 + p.trait.sea * 0.1) && !g.ships.some(s => s.from === p.id) && (p.gold > R.fleetGold * 2 || g.hasPort(p.id))) {
    const T = big ? g.blds.filter(b => b && b.owner === p.id) : [];
    for (let k = 0; k < (big ? 10 : 5); k++) {
      const o0 = T.length ? T[(g.rnd() * T.length) | 0] : { x: p.cx, y: p.cy }, a = g.rnd() * 6.283, d = 30 + g.rnd() * 110, x = Math.round(o0.x + Math.cos(a) * d), y = Math.round(o0.y + Math.sin(a) * d); if (x < 3 || y < 3 || x > g.w - 4 || y > g.h - 4) continue;
      const i = g.shore(x, y, o => o !== p.id && !g.allied(p.id, o), 14); if (i == null) continue; const o = g.owner[i]; if (o && g.power(g.players[o]) * (big ? 0.6 : 1.5) > my) continue;
      if (!g.fleet(p.id, x, y, p.pop * 0.28)) return;
    }
  }
}
root.FeodalisAI = { think };
})(typeof self !== 'undefined' ? self : globalThis);
