/* Féodalis — intelligence artificielle des royaumes et des petits seigneurs.
   Elle joue avec les mêmes ordres et les mêmes règles que le joueur : pas de triche sur la vision ni les coûts,
   seule la croissance change avec la difficulté. Sur les terres libres, elle avance de tous les côtés ;
   elle ne tire une flèche que pour viser quelque chose : une ville à prendre, un fleuve à passer. */
(function (root) {
'use strict';
const { R } = root.Feodalis;

function neighbours(g, p) {
  const out = []; let free = 0; const N = g.N;
  for (let b = 0; b < N; b++) { const l = g.adj[p.id * N + b]; if (!l) continue; if (!b) free = l; else if (g.players[b].alive) out.push([g.players[b], l]); }
  return [out, free];
}
/* Enfermé chez lui : tous ceux qui le touchent sont ses vassaux ou ses alliés. Rend alors les voisins de ses vassaux, avec la terre par où passer : [royaume, frontière, vassal], sinon null. Ce qu'on y prend revient au vassal. Là où il se bat déjà, au secours d'un des siens, ce n'est plus à dire ici. */
function beyond(g, p, ns) {
  const L = g.vassals(p.id), out = []; if (!L.length || ns.some(([q]) => !g.allied(p.id, q.id) && !g.leash(p.id, q.id))) return null;
  for (const v of L) for (const q of g.players) if (q && q.alive && g.borders(v.id, q.id) > 8 && g.lord(q.id) !== p.id && !g.allied(v.id, q.id) && !g.attacks.some(a => a.from === p.id && a.to === q.id)) out.push([q, g.borders(v.id, q.id), v.id]); return out;
}
const busy = (g, p) => { let t = 0; for (const a of g.attacks) if (a.from === p.id) t += a.troops; return t; };

/* Marcher droit devant depuis une case à soi : première terre étrangère rencontrée (un fleuve se franchit, la mer arrête) */
function ray(g, p, x, y, dx, dy, max) {
  for (let k = 0; k < max; k++) { x += dx; y += dy; const X = x | 0, Y = y | 0; if (X < 2 || Y < 2 || X > g.w - 3 || Y > g.h - 3) return null; const i = Y * g.w + X; if (g.ter[i] < 2) { if (g.riv[i]) continue; return null; } if (g.owner[i] !== p.id) return [X, Y, g.owner[i]]; }
  return null;
}
const inside = (g, p) => { const b = p.box; for (let k = 0; k < 12; k++) { const x = b[0] + g.rnd() * (b[2] - b[0] + 1) | 0, y = b[1] + g.rnd() * (b[3] - b[1] + 1) | 0; if (g.owner[y * g.w + x] === p.id && g.ter[y * g.w + x] >= 2) return [x + 0.5, y + 0.5]; } return [p.cx, p.cy]; };

/* Choisir une flèche vers « to » : vers une ville si possible, sinon vers les meilleures terres */
function aim(g, p, to, troops) {
  const deep = Math.max(16, Math.min(130, troops / g.lossPer(p.id, to, troops) / (2 * g.breadth(troops)) * 1.05)); let best = null, bs = -1e9, town = false, snip = false;
  const T = []; g.blds.forEach((b, k) => { if (b && b.type === 'ville' && b.owner === to && worth(g, k, troops)) T.push([b, Math.hypot(b.x - p.cx, b.y - p.cy)]); }); T.sort((a, b) => a[1] - b[1]);
  for (let k = 0; k < 14; k++) {
    const o = inside(g, p), t = k < 6 && T[k >> 1]; let a = g.rnd() * 6.2832; if (t) a = Math.atan2(t[0].y - o[1], t[0].x - o[0]); const dx = Math.cos(a), dy = Math.sin(a), r = ray(g, p, o[0], o[1], dx, dy, 900); if (!r || r[2] !== to) continue;
    let s = g.rnd() * 6, len = deep, back = false; if (t) { const d = Math.hypot(t[0].x - r[0], t[0].y - r[1]); s += 40 - d * 0.35 + Math.min(20, t[0].pop / 200); if (d < deep) len = d + 4; }
    for (let q = 6; q < len; q += 7) { const X = r[0] + dx * q | 0, Y = r[1] + dy * q | 0; if (X < 1 || Y < 1 || X >= g.w || Y >= g.h) { s -= 12; break; } const i = Y * g.w + X; if (!t && q > 6 && g.owner[i] === p.id) { s += 12; len = q + 2; back = true; break; } /* la flèche revient chez nous : elle coupe un saillant */ if (g.owner[i] !== to || g.ter[i] < 2 && !g.riv[i]) { s -= 3; continue; } s += 1.6 * R.fert[g.look[i]] - (g.riv[i] ? 4 : 0) - R.cost[g.look[i]] * 0.4; }
    if (s > bs) { bs = s; town = !!t && len < deep; snip = back; best = [[r[0] - dx * 2, r[1] - dy * 2], [r[0] + dx * len, r[1] + dy * len]]; }
  }
  if (best) best.town = town || snip; return best;
}
/* S'étendre : sur toute la frontière. Quand un fleuve ferme toutes les routes, une flèche le franchit. */
function grow(g, p, troops) { return g.attack(p.id, 0, troops) || arrow(g, p, 0, troops); }
function arrow(g, p, to, troops) { const w = aim(g, p, to, troops); return w && g.attack(p.id, to, troops, w); }
/* Faire la guerre : une flèche s'il y a une ville à prendre ou un saillant à couper, sinon toute la frontière avance */
function strike(g, p, to, troops) {
  troops = enough(g, p, to, troops);
  const w = g.players[to].kind === 'minor' ? null : aim(g, p, to, troops);
  return (w && w.town && g.attack(p.id, to, troops, w)) || g.attack(p.id, to, troops) || arrow(g, p, to, troops);
}

/* ---------- Sièges, ruines et encerclements ---------- */
/* Une ville se vise si l'on a de quoi mener son siège sans y laisser l'armée */
const worth = (g, k, troops) => { const o = g.siegeInfo(k, troops * 0.75); return o.ok && o.loss < troops * 0.4 && troops * 0.75 > o.need * 0.7; };
/* Assez d'hommes pour assiéger une des villes les plus proches, si le royaume les a */
function enough(g, p, to, troops) {
  const max = p.pop * 0.68; if (troops >= max) return troops; const T = []; for (const b of g.blds) if (b && b.type === 'ville' && b.owner === to) T.push([Math.hypot(b.x - p.cx, b.y - p.cy), b]); T.sort((a, b) => a[0] - b[0]);
  let best = 1e9; for (const [, b] of T.slice(0, 3)) { const W = g.siegeNeed(b); best = Math.min(best, W ? W.need * 1.6 : 0); } return best > troops && best <= max ? best : troops;
}
/* Relever ses villes d'abord. Rend vrai s'il faut encore épargner pour cela. */
function repair(g, p) { let wait = false; g.blds.forEach((b, k) => { if (!b || b.owner !== p.id || b.ruin !== 2) return; const o = g.renovInfo(p.id, k); if (!o.why) g.renovate(p.id, k); else if (o.why === 'or') wait = true; }); return wait; }
/* Dégager une poche coupée, ou une ville assiégée : une flèche vers elle */
function rescue(g, p) {
  const go = (to, x, y, n, far) => { if (n < 20 || g.attacks.some(a => a.from === p.id && a.to === to && a.path && Math.hypot(a.cx - x, a.cy - y) < 90)) return false; const F = g.front(p.id, to, x, y, true); if (!F || Math.hypot(F[0] - x, F[1] - y) > far) return false; return !!g.attack(p.id, to, n, [F, [x + 0.5, y + 0.5]]); };
  if (g.rnd() < 0.5) for (const q of g.pokes) if (q.id === p.id && q.men > 30 && q.tau < 0.8 && go(q.by, q.x, q.y, Math.min(p.pop * 0.35, 200 + q.men * 2), 80)) return true;
  if (g.rnd() < 0.35) for (const b of g.blds) if (b && b.sg && b.owner === p.id && b.type === 'ville' && g.tier(b) > 1 && go(b.sg.by, b.sg.x, b.sg.y, Math.min(p.pop * 0.4, b.sg.men * 1.1), 60)) return true;
  return false;
}

/* Rejeter à la mer celui qui a débarqué : prendre sa tête de pont encercle tous ses hommes de ce côté-ci */
function rejeter(g, p) {
  for (const h of g.heads) { if (h.id === p.id || !g.hostile(p.id, h.id) || !g.borders(p.id, h.id) || g.attacks.some(a => a.from === p.id && a.to === h.id && a.path && Math.hypot(a.path[a.path.length - 1][0] - h.x, a.path[a.path.length - 1][1] - h.y) < 25)) continue;
    const F = g.front(p.id, h.id, h.x, h.y, true); if (!F || Math.hypot(F[0] - h.x, F[1] - h.y) > 70) continue; const n = Math.min(p.pop * 0.4, Math.max(120, g.power(g.players[h.id]) * 0.35)); if (n > 40 && g.attack(p.id, h.id, n, [F, [h.x + 0.5, h.y + 0.5]])) return true; } return false;
}

function minor(g, p) {
  p.think = g.tick + (90 + (g.rnd() * 90 | 0)) / g.pace | 0; repair(g, p);
  const place = g.fief() - p.cells; // il n'envoie que ce qu'il faut pour finir son fief, sinon il en prendrait deux fois trop
  if (place > 60 && p.pop > p.cap * 0.42 && g.borders(p.id, 0) && !g.attacks.some(a => a.from === p.id)) return void grow(g, p, Math.min(p.pop * 0.22, place * g.lossPer(p.id, 0)));
  const foe = g.attacks.filter(a => a.to === p.id).sort((a, b) => b.troops - a.troops)[0];
  if (foe && p.pop > p.cap * 0.2 && g.rnd() < 0.6 && !g.attacks.some(a => a.from === p.id && a.to === foe.from)) g.attack(p.id, foe.from, p.pop * 0.25);
}

function buildings(g, p, ns) {
  const mine = []; g.blds.forEach((b, k) => { if (b && b.owner === p.id) mine.push(k); }); const towns = mine.filter(k => g.blds[k].type === 'ville'), forts = mine.length - towns.length, hot = ns.some(([q]) => g.hostile(p.id, q.id));
  // fonder quand le domaine a vraiment de la place
  if (towns.length < 1 + p.cells / 13000 && p.gold > g.priceOf(p, 'ville') * 1.05) for (let k = 0; k < 8; k++) { const [x, y] = inside(g, p), i = g.siteNear(p.id, 'ville', x | 0, y | 0, 10); if (i != null && !g.build(p.id, 'ville', i)) return; }
  // améliorer une ville, selon le caractère du souverain
  if (towns.length) for (let k = 0; k < 3; k++) {
    const t = towns[(g.rnd() * towns.length) | 0], b = g.blds[t]; if (b.work) continue; let best = null, bs = 0;
    for (const key in R.works) { const o = g.improveInfo(p.id, t, key); if (o.why) continue; const w = { ferme: 1.5, marche: 1.4, camp: 0.7 + p.trait.bold * 0.4, port: 0.7 + p.trait.sea * 0.8, eglise: 1 + p.trait.loyal * 0.4, murailles: hot ? 1.5 : 0.7, forge: 0.4 + p.trait.bold * 0.5, guilde: 1.2, pont: 1.1 }[key] * (1 - o.lvl * 0.22) * (0.75 + g.rnd() * 0.5) / Math.pow(o.cost / 300, 0.4); if (w > bs) { bs = w; best = key; } }
    if (best) { g.improve(p.id, t, best); return; }
  }
  // tenir la frontière la plus menacée
  if (ns.length && forts < p.cells / 22000 && p.gold > g.priceOf(p, 'fort') * (hot ? 1.1 : 2)) { const q = ns.slice().sort((a, b) => g.power(b[0]) - g.power(a[0]))[0][0], f = 0.35 + g.rnd() * 0.3, i = g.siteNear(p.id, 'fort', p.cx + (q.cx - p.cx) * f | 0, p.cy + (q.cy - p.cy) * f | 0, 24); if (i != null) return void g.build(p.id, 'fort', i); }
  for (const k of mine) if (g.blds[k].type === 'fort' && hot && !g.improveInfo(p.id, k).why) return void g.improve(p.id, k, 'fort');
}

function think(g, p) {
  if (p.kind === 'minor') return minor(g, p);
  const D = R.diff[g.opt.diff]; p.think = g.tick + D.think * (1 + g.rnd()) / g.pace | 0;
  const [ns, free] = neighbours(g, p), fill = p.pop / p.cap, my = g.power(p), out = busy(g, p), winter = g.season.key === 'hiver', G = g.league, heat = G && G.ids.includes(p.id) ? G.heat : 0, lack = heat && G.out < G.want, W = g.reign; // ligué contre le plus fort (victoire.js) ; lack : la ligue n'a pas encore mis assez d'hommes contre lui

  // 1. se défendre : relever ses villes, dégager celles qu'on assiège, aller à la rencontre du plus gros assaillant
  const save = repair(g, p), foes = g.attacks.filter(a => a.to === p.id).sort((a, b) => b.troops - a.troops); if ((foes.length || g.pokes.length) && fill > 0.12 && rescue(g, p)) return; if (g.heads.length && fill > 0.15 && g.rnd() < 0.3 && rejeter(g, p)) return;
  if (foes.length && fill > 0.15 && !g.attacks.some(a => a.from === p.id && a.to === foes[0].from)) {
    const f = foes[0]; if (f.troops > p.pop * 1.3 && g.rnd() < 0.35 && !g.allied(p.id, f.from) && !g.zeal(p.id, f.from)) g.offerPact(p.id, g.dip(f.from));
    // une percée : on se jette sur elle, au lieu de garder toute la frontière
    const n = Math.min(p.pop * 0.45, f.troops * 1.15); if (f.pc > 0.3) { const F = g.front(p.id, f.from, f.cx, f.cy, true); if (F && Math.hypot(F[0] - f.cx, F[1] - f.cy) < 90 && g.attack(p.id, f.from, n, [F, [f.cx, f.cy]])) return; }
    if (g.attack(p.id, f.from, n)) return;
  }
  // suzerains et vassaux (vassaux.js) : chercher un protecteur quand tout est perdu, voler au secours des siens, soigner son domaine
  if (foes.length && g.plead(p, foes) || g.succour(p)) return;
  const loin = beyond(g, p, ns); if (g.rnd() < (W && W.id === p.id || loin ? 0.3 : 0.05)) g.steward(p, !!loin); if (G && G.ids.includes(p.id)) g.pledge(p, ns);
  // 2. s'étendre sur les terres libres
  if (free > 3 && fill > 0.3 && !g.attacks.some(a => a.from === p.id && !a.to && a.troops > p.pop * 0.3)) grow(g, p, p.pop * (0.16 + 0.1 * p.trait.bold));
  // 3. bâtir
  if (!save && g.rnd() < 0.5) buildings(g, p, ns);
  // 4. diplomatie
  if (g.rnd() < 0.1 && ns.length) {
    const [q] = ns[(g.rnd() * ns.length) | 0];
    if (!g.allied(p.id, q.id) && !(heat && g.zeal(p.id, q.id))) {
      if (q.kind !== 'human' && !p.suz && g.vassalAnswer(p.id, q.id)[0] && g.rnd() < 0.5) g.subdue(p, q);
      else if (q.kind !== 'minor' && g.r(p.id, q.id) > -35 && g.power(q) > my * 0.85 && p.trait.loyal > 0.3 && !g.attacks.some(a => a.from === p.id && a.to === q.id)) g.offerPact(p.id, q.id);
    }
  }
  // 5. choisir une guerre : la proie la plus rentable, jamais deux grandes guerres à la fois
  // une grande puissance au complet n'attend pas : elle force la décision, sur terre ou sur mer
  // au complet, ou les années passant, chacun ose davantage : une guerre vaut mieux qu'une armée qui dort
  const nerve = (1 - 0.42 * Math.max(0, Math.min(1, (fill - 0.72) / 0.2))) * (1 - 0.3 * Math.max(0, Math.min(1, (g.tick * g.pace - 12000) / 18000)));
  const share = g.landTotal * 0.24, las = g.wane('chef') /* avec les années, on s'acharne moins sur le plus grand */, big = fill > 0.85 && g.realm(p.id) > g.landTotal * 0.15;
  // il règne : il garde plus d'hommes chez lui, et avec un peu d'avance il ne cherche plus de guerre
  const lone = W && W.id === p.id, calm = lone && g.realm(p.id) > g.landTotal * (g.bar() + 0.03);
  if (!calm && fill > (winter ? 0.72 : lone ? 0.62 : 0.5) - (lack ? (W ? 0.5 : 0.2) * heat : 0) && out < my * (0.22 + (lack ? 0.4 * heat : 0))) {
    let best = null, bs = 0, par = p.id; const host = g.host(p.id);
    for (const [q, l, v] of loin && loin.length ? loin : ns) {
      if (g.allied(p.id, q.id) || g.truce(p.id, q.id) || g.leash(p.id, q.id) || heat && W && g.leagued(p.id, q.id)) continue; const pw = g.bulwark(q.id, p.id) + 1, h = lack ? g.zeal(p.id, q.id) : 0, ratio = (host + h * (W ? 1 : 0.6) * (h && Math.max(0, G.men - host))) / pw, /* tout un domaine contre un autre */ need = D.bold / p.trait.bold * (q.kind === 'minor' ? 0.62 : 1) * (free > 90 && q.kind !== 'minor' ? 1.5 : 1) * Math.min(nerve, big ? 0.55 : 1);
      const leader = h || g.realm(q.id) > share && !g.spared(q.id), dur = leader ? 0.55 + 0.45 * las : 1; if (ratio < need * (dur - (dur - 0.25) * h)) continue;
      let s = Math.min(4, ratio) * (0.6 + Math.min(1, l / 140)) - g.r(p.id, q.id) / 60; if (leader) s += 2 * (1 - las) + 4 * h; if (q.kind === 'human') s *= Math.max(D.human, h); if (heat && g.leagued(p.id, q.id)) s *= 1 - 0.6 * heat; if (g.hostile(p.id, q.id)) s *= 1.35;
      for (const b of g.blds) if (b && b.owner === q.id && b.type === 'ville') s += 0.08 + b.pop / 60000;
      if (s > bs) { bs = s; best = q; par = v || p.id; }
    }
    if (best) { const send = p.pop * Math.min(0.55, 0.26 + 0.12 * p.trait.bold + (best.kind === 'minor' ? 0 : 0.08)); return void (par === p.id ? strike(g, p, best.id, send) : g.attack(p.id, best.id, enough(g, p, best.id, send), null, par)); }
  }
  // celui qui règne est trop loin : passer par la terre d'un roi ligué qui le touche (elle garde ce qui est pris), sinon par la mer
  if (lack && W && fill > 0.4 && out < my * 0.4 && !ns.some(([q]) => g.lord(q.id) === G.id)) {
    let b = null; for (const k of G.ids) if (k !== p.id && g.allied(p.id, k)) for (const q of g.players) if (q && q.alive && g.lord(q.id) === G.id && !g.allied(p.id, q.id) && !g.allied(k, q.id) && g.borders(k, q.id) > (b ? b[2] : 8)) b = [k, q.id, g.borders(k, q.id)];
    if (b && g.attack(p.id, b[1], p.pop * 0.45, null, b[0])) return;
  }
  // 6. prendre la mer quand la terre ne suffit plus, ou pour frapper celui qui règne quand on n'a pas de frontière avec lui
  if (lack && W && g.tick > (p.seaT || 0) && fill > 0.4 && !ns.some(([q]) => g.lord(q.id) === G.id) && (p.gold > R.fleetGold || g.hasPort(p.id))) {
    p.seaT = g.tick + 900 / g.pace; const T = g.blds.filter(b => b && b.type === 'ville' && b.bld.port && g.lord(b.owner) === G.id), b = T[(g.rnd() * T.length) | 0], r = b && g.fleetRoute(p.id, b.x | 0, b.y | 0); if (r && g.lord(r.to) === G.id && !g.fleet(p.id, 0, 0, p.pop * 0.35, r)) return;
  }
  if (!calm && fill > 0.62 && g.tick > R.truce * 0.6 && g.rnd() < (big ? 0.3 : 0.03 + p.trait.sea * 0.06) && !g.ships.some(s => s.from === p.id) && (p.gold > R.fleetGold * 2 || g.hasPort(p.id))) {
    const T = big ? g.blds.filter(b => b && b.owner === p.id) : [];
    for (let k = 0; k < (big ? 10 : 5); k++) {
      const o0 = T.length ? T[(g.rnd() * T.length) | 0] : { x: p.cx, y: p.cy }, a = g.rnd() * 6.283, d = 60 + g.rnd() * 260, x = Math.round(o0.x + Math.cos(a) * d), y = Math.round(o0.y + Math.sin(a) * d); if (x < 3 || y < 3 || x > g.w - 4 || y > g.h - 4) continue;
      const i = g.shore(x, y, o => o !== p.id && !g.allied(p.id, o), 24); if (i == null) continue; const o = g.owner[i]; if (o && g.bulwark(o, p.id) * (big ? 0.6 : 1.5) > my) continue;
      if (!g.fleet(p.id, i % g.w, (i / g.w) | 0, p.pop * 0.28)) return;
    }
  }
}
root.FeodalisAI = { think };
})(typeof self !== 'undefined' ? self : globalThis);
