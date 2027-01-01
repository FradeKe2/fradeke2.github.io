/* Féodalis — la guerre et ses ravages : sièges, villes prises et incendiées, rénovation, terres encerclées. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype, { tr } = root.FeodalisLangue;

/* ---------- Réglages ---------- */
/* Siège. Par taille de ville, du hameau à la cité : rayon du cœur (cases), durée (secondes, avec juste les hommes qu'il faut),
   part des hommes du royaume qui accourt. m : par niveau de murailles. few : en deçà de cette part des hommes requis, rien n'avance. */
R.siege = { core: [1.6, 2.6, 3.6, 4.6, 5.6], time: [2, 4, 12, 24, 46], part: [0.01, 0.02, 0.04, 0.07, 0.1], folk: 0.1,
  m: { core: 0.5, time: 0.45, folk: 0.05 }, camp: 0.12, few: 0.3, best: 3, toll: 0.0045, back: 0.35, starve: 2, rest: 60,
  fort: { core: [0, 1.8, 2.4, 3], time: [0, 7, 13, 21], part: 0.02, men: 60 } };
/* Ville prise. fire : durée de l'incendie ; time : durée du chantier ; le prix suit les habitants et les ouvrages restés debout ;
   realm : plus un royaume a de villes, plus ses chantiers coûtent */
R.ruine = { fire: [40, 60], time: [28, 8], cost: { base: 80, folk: 0.12, work: 70, realm: 0.05 }, back: 0.5 };
/* Poche coupée de son royaume. max : au-delà, une terre se suffit à elle-même. time : secondes avant la reddition d'une petite poche */
R.poche = { max: 70000, lent: 2.6, crumb: 12, free: 420, time: 90, big: 1500, loss: 0.6, speed: 1.5, budget: 9000 };

P.warSetup = function () {
  this.core = new Int16Array(this.n).fill(-1); this.coreOf = []; this.pid = new Uint16Array(this.n); this.cut = new Uint8Array(this.n);
  this.pokes = []; this.pk = new Map(); this.uid = 0; this.heads = []; this.perdus = []; this.combs = []; this.probe = null; this.seen = null; this.feuds = new Map();
};

/* ---------- Sièges ---------- */
P.coreR = b => b.type === 'fort' ? R.siege.fort.core[b.lvl] : R.siege.core[P.tier(b)] + R.siege.m.core * b.bld.murailles;
/* Le cœur des villes et des châteaux, case par case. On ne le retouche pas pendant un siège. */
P.walls = function () {
  const { w, core, coreOf: C } = this, disc = (i, r, f) => { const X = i % w, Y = (i / w) | 0, q = Math.ceil(r); for (let y = Math.max(1, Y - q); y <= Math.min(this.h - 2, Y + q); y++) for (let x = Math.max(1, X - q); x <= Math.min(w - 2, X + q); x++) if ((x - X) ** 2 + (y - Y) ** 2 <= r * r) f(y * w + x); };
  for (let k = 0; k < Math.max(C.length, this.blds.length); k++) { const b = this.blds[k], o = C[k], r = b ? this.coreR(b) : 0; if (o ? b && o[0] === b.i && (o[1] === r || b.sg) : !r) continue;
    if (o) disc(o[0], o[1], i => { if (core[i] === k) core[i] = -1; }); C[k] = r ? [b.i, r] : null; if (r) disc(b.i, r, i => { if (core[i] < 0 && this.ter[i] >= 2) core[i] = k; }); }
};
/* Ce que demande un siège : hommes nécessaires et durée en tours. null : la place ne résiste pas. */
P.siegeNeed = function (b) {
  const S = R.siege, D = this.players[b.owner]; if (!b.owner || !D) return null; let time, need;
  if (b.type === 'fort') { if (!b.lvl) return null; time = S.fort.time[b.lvl]; need = S.fort.men * b.lvl + D.pop * S.fort.part * b.lvl; }
  else { const n = b.sg ? b.sg.pop : b.pop, t = this.tier({ pop: n }), m = b.ruin ? 0 : b.bld.murailles; if (!t && !m) return null; time = S.time[t] * (1 + S.m.time * m); need = (n * (S.folk + S.m.folk * m) + D.pop * S.part[t]) * (1 + (b.ruin ? 0 : S.camp * b.bld.camp)); if (b.ruin) { time *= 0.4; need *= 0.5; } } // la taille retenue est celle du début du siège
  return { need: Math.max(20, need), time: time * R.tps / this.pace };
};
/* Allure d'un siège selon les hommes présents : 1 quand il y a juste ce qu'il faut, 0 quand il en manque trop */
P.siegePace = (men, need) => { const S = R.siege, q = (men / need - S.few) / (1 - S.few); return q <= 0 ? 0 : Math.min(S.best, Math.pow(q, 0.6)); };
/* Prévision d'un siège : { need, time (tours), loss (hommes), ok }, pour l'affichage et pour l'ordinateur */
P.siegeInfo = function (k, men) { const b = this.blds[k], W = b && this.siegeNeed(b); if (!W) return { need: 0, time: 0, loss: 0, ok: true }; const S = this.season, f = this.siegePace(men, W.need) * this.heat(b); return { need: Math.round(W.need), time: f ? Math.round(W.time / f * (1 - (b.sg ? b.sg.p : b.wear || 0))) : Infinity, loss: f ? Math.round(Math.min(men, W.need) * R.siege.toll * this.pace / R.tps * S.loss * W.time / f) : 0, ok: f > 0 }; };
P.heat = function (b) { return (0.5 + 0.5 * this.season.speed) * (this.cut[b.i] ? R.siege.starve : 1); };
/* La case i, dans le cœur d'une place qui tient encore, arrête l'offensive « a » : elle attend devant */
P.stands = function (a, i, o) {
  const k = this.core[i], b = k >= 0 && this.blds[k]; if (!b || !o || b.owner !== o) return false; if (b.sg && b.sg.open) { b.sg.last = this.tick; return false; } if (!this.siegeNeed(b)) return false;
  if (a) { const M = a.hold || (a.hold = new Map()); let H = M.get(k); if (!H) { M.set(k, H = []); a.gain = this.tick; } if (!H.includes(i)) H.push(i); this.mark[i] = a.id; } return true;
};
/* Une case du cœur d'une place qui vient de céder : on s'y engouffre */
P.open = function (i) { const k = this.core[i], b = k >= 0 && this.blds[k]; return !!(b && b.sg && b.sg.open && this.owner[i] === b.owner); };
/* Une offensive qui use une place ne rentre pas chez elle */
P.besieges = function (a) { return a.gain != null && this.tick - a.gain < 12; };
/* Combien des hommes d'une offensive sont autour de la place */
P.camped = function (a, b, H) {
  if (!a.path) { const n = H.length * 6; return a.troops * n / (a.heap.size + n); } if (a.end) return a.troops / a.hold.size;
  const d = Math.hypot(a.cx - b.x, a.cy - b.y) - a.hw - this.coreR(b) - 8; return a.troops * Math.max(0.25, Math.min(1, 1 - d / 50)) / a.hold.size;
};
P.sieges = function () {
  const T = this.tick, dt = 5, L = new Map(), { owner, ter, nb } = this, S = R.siege;
  for (const a of this.attacks) if (a.hold) for (const [k, H0] of a.hold) {
    const b = this.blds[k], H = !b || b.owner !== a.to ? [] : H0.filter(i => owner[i] === b.owner && this.core[i] === k && (nb.some(d => owner[i + d] === a.base && ter[i + d] >= 2) || a.ford.some(f => f.j === i && owner[f.i] === a.base)) || (this.mark[i] === a.id && (this.mark[i] = 0), false));
    if (!H.length) { a.hold.delete(k); continue; } a.hold.set(k, H); const l = L.get(k); if (l) l.push([a, H, 0]); else L.set(k, [[a, H, 0]]); }
  for (const [k, l] of L) {
    const b = this.blds[k], W = this.siegeNeed(b), D = this.players[b.owner]; let men = 0; for (const e of l) men += e[2] = this.camped(e[0], b, e[1]); l.sort((x, y) => y[2] - x[2]); const A = l[0][0];
    if (!W) { if (b.sg) b.sg.open = T; this.breach(l); continue; }
    if (!b.sg) { b.sg = { by: A.from, p: b.wear || 0, men: 0, t0: T, x: b.x, y: b.y, last: T, toll: 0, pop: b.pop }; b.wear = 0; this.ev('siege', { a: A.from, b: b.owner, k, name: b.name, i: b.i }); }
    const s = b.sg, f = this.siegePace(men, W.need) * this.heat(b); s.by = A.from; s.men = Math.round(men); s.last = T; if (owner[(s.y | 0) * this.w + (s.x | 0)] !== A.base) this.pitch(b, A, l[0][1]);
    const toll = Math.min(men, W.need) * S.toll * this.pace / R.tps * this.season.loss * dt; s.toll += toll;
    for (const [a, , m] of l) { const x = Math.min(a.troops, toll * m / men || 0), F = this.players[a.from]; a.troops -= x; F.lost += x; D.slain += x; this.toll(a.from, b.owner, 's', x); }
    { const x = Math.min(D.pop * 0.02, toll * S.back); D.pop -= x; D.lost += x; this.players[A.from].slain += x; this.toll(b.owner, A.from, 's', x); }
    if (!f) { s.p = Math.max(0, s.p - dt * this.pace / (S.rest * R.tps)); continue; } s.p += dt * f / W.time; for (const e of l) e[0].gain = T;
    if (s.p >= 1) { s.p = 1; s.open = T; this.breach(l); this.listForts(); }
  }
  for (let k = 0; k < this.blds.length; k++) { const b = this.blds[k]; if (!b) continue; if (b.sg && T - b.sg.last > (b.sg.open ? 150 : 30)) { this.ev('leve', { a: b.sg.by, b: b.owner, k, name: b.name, i: b.i }); b.wear = Math.min(0.7, b.sg.p); b.sg = null; } else if (b.wear && !b.sg) b.wear = Math.max(0, b.wear - dt * this.pace / (S.rest * R.tps)); }
};
/* La place cède : les cases du cœur retournent dans la marche des offensives qui l'entourent */
P.breach = function (l) { for (const [a, H] of l) { for (const i of H) { this.mark[i] = a.id; a.heap.push(a.clock + this.rnd() * 0.3, i); } for (const [k, x] of a.hold) if (x === H) a.hold.delete(k); a.gain = null; a.dry = 0; a.tm = this.tick; if (a.end) a.end = this.tick; } };
/* Où campe le gros des assiégeants : sur leurs terres, juste hors de portée des murs */
P.pitch = function (b, a, H) {
  const { w } = this; let u = 0, v = 0; for (const i of H) { u += i % w - b.x; v += ((i / w) | 0) - b.y; } let l = Math.hypot(u, v); if (l < H.length * 0.6) { u = a.cx - b.x; v = a.cy - b.y; l = Math.hypot(u, v) || 1; } const r = this.coreR(b) + 4, X = b.x + u / l * r | 0, Y = b.y + v / l * r | 0; let bd = 1e9;
  for (let y = Math.max(1, Y - 9); y <= Math.min(this.h - 2, Y + 9); y++) for (let x = Math.max(1, X - 9); x <= Math.min(w - 2, X + 9); x++) { const i = y * w + x, d = (x - X) ** 2 + (y - Y) ** 2; if (d < bd && this.owner[i] === a.base && this.ter[i] >= 2 && this.core[i] < 0) { bd = d; b.sg.x = x; b.sg.y = y; } }
};

/* ---------- Une ville ou un fort change de mains ---------- */
P.seize = function (k, id, prev) {
  const b = this.blds[k], s = b.sg; b.owner = id; b.sg = null; b.wear = 0; if (!id) return; const site = b.work && b.work.k === 'renov'; b.work = null;
  if (b.type === 'fort') { this.bAt[b.i] = -1; this.blds[k] = null; this.ev('ruine', { a: id, b: prev, name: b.name, i: b.i }); return; }
  if (prev && !this.kin(id, prev)) { b.sack = this.tick; const p0 = b.pop; if (site) b.ruin = 2;
    if (b.ruin) { if (id !== b.lord) b.pop = Math.max(60, b.pop * 0.92); } // déjà en ruine : rien de plus à brûler
    else if (this.tier(b)) this.burn(b, prev, s); else { b.pop = Math.max(60, b.pop * 0.78); b.pros = Math.max(5, b.pros - 28); if (b.bld.murailles) b.bld.murailles--; } this.toll(prev, id, 'v', p0 - b.pop); this.won(id, prev, id, 'towns'); }
  this.ev('prise', { a: id, b: prev, name: b.name, i: b.i, ruin: b.ruin, razed: Object.assign({}, b.razed) });
};
/* Entre un suzerain et son vassal, une ville se cède, elle ne se pille pas */
P.kin = function (a, b) { return this.allied(a, b); };
/* L'incendie : d'autant plus grave que le siège a été long et meurtrier */
P.burn = function (b, prev, s) {
  const len = s ? (this.tick - s.t0) * this.pace / R.tps : 0, v = Math.min(1, (s ? 0.2 : 0) + len / 130 + Math.min(0.25, (s ? s.toll : 0) / Math.max(200, b.pop) * 0.6) + this.rnd() * 0.15), L = b.bld; b.razed = {};
  for (const w in L) { let n = 0; for (let l = 0; l < L[w]; l++) if (this.rnd() < 0.1 + 0.36 * v) n++; if (w === 'murailles') n = Math.max(L[w] ? 1 : 0, Math.min(n, 2)); n = Math.min(n, w === 'ferme' ? Math.max(0, L[w] - 1) : L[w]); if (n) { L[w] -= n; b.razed[w] = n; } }
  b.pop = Math.max(60, b.pop * (0.78 - 0.28 * v)); b.pros = Math.max(5, b.pros - 28 - 14 * v); b.burn = 0.25 + 0.6 * v; b.ruin = 1; b.lord = prev; const F = R.ruine.fire; b.fireT = this.tick + Math.round((F[0] + (F[1] - F[0]) * v) * R.tps / this.pace);
};
P.renovInfo = function (id, k) {
  const b = this.blds[k], p = this.players[id], C = R.ruine.cost; if (!b || b.type !== 'ville' || !b.ruin) return { cost: 0, time: 0, why: tr('Rien à rénover') }; let n = 0; for (const w in b.bld) n += b.bld[w];
  const cost = Math.round((C.base + C.folk * b.pop + C.work * n) * (0.6 + 0.8 * b.burn) * (1 + C.realm * Math.max(0, (p.towns || 1) - 1)) * (id === b.lord ? R.ruine.back : 1) / 10) * 10, time = Math.round((R.ruine.time[0] + R.ruine.time[1] * this.tier(b)) * R.tps / this.pace);
  return { cost, time, why: b.owner !== id ? tr('Cette ville n’est pas à vous') : b.ruin === 1 ? tr('La ville brûle encore') : b.ruin === 3 ? tr('Rénovation en cours') : b.sg ? tr('L’ennemi est sous les murs') : p.gold < cost ? 'or' : '' };
};
P.renovate = function (id, k) { const o = this.renovInfo(id, k), b = this.blds[k]; if (o.why) return o.why; this.players[id].gold -= o.cost; b.ruin = 3; b.work = { k: 'renov', t0: this.tick, t1: this.tick + o.time, b0: b.burn }; return null; };
/* Tous les dix tours : le feu s'éteint, le chantier avance */
P.ruins = function (b, k) {
  const T = this.tick, w = b.work; if (b.ruin === 1 && T >= b.fireT) { b.ruin = 2; this.ev('eteint', { a: b.owner, k, name: b.name, i: b.i }); }
  if (b.ruin !== 3) return; if (!w || w.k !== 'renov') { b.ruin = 2; return; }
  if (T < w.t1) { b.burn = w.b0 * (1 - (T - w.t0) / (w.t1 - w.t0)); return; } b.work = null; b.ruin = 0; b.burn = 0; b.razed = {}; b.lord = 0; b.done = T; if (b.owner) this.ev('renove', { a: b.owner, k, name: b.name, i: b.i });
};

/* ---------- Le registre des guerres ---------- */
/* Ce que chaque guerre coûte à chaque camp. Un registre par paire de royaumes : il s'ouvre au premier coup et se ferme avec la guerre.
   Dans chaque camp, f : morts au combat ; s : dans les sièges ; h : de faim ou en retraite ; v : habitants des villes tués ;
   land et towns : terres et villes prises à l'autre. by : qui a commencé. Ce registre ne change rien au jeu, il le raconte. */
const camp = () => ({ f: 0, s: 0, h: 0, v: 0, land: 0, towns: 0 });
P.pair = (a, b) => Math.min(a, b) * 4096 + Math.max(a, b);
P.feud = function (a, b) { return this.feuds.get(this.pair(a, b)) || null; };
/* a prend les armes contre b, ou les garde */
P.arm = function (a, b) { this.war[a * this.N + b] = this.tick; if (!this.feud(a, b) && !this.allied(a, b)) this.feuds.set(this.pair(a, b), { a: Math.min(a, b), b: Math.max(a, b), by: a, t0: this.tick, c: [camp(), camp()] }); };
P.toll = function (id, foe, k, n) { if (!foe || !(n > 0)) return; const w = this.feud(id, foe); if (w) w.c[id === w.a ? 0 : 1][k] += n; };
/* id prend une terre ou une ville à foe ; à défaut de guerre entre eux, c'est celui qui combat depuis ses terres (from) qui l'inscrit */
P.won = function (id, foe, from, k = 'land') { if (!foe) return; const w = this.feud(id, foe) || this.feud(from, foe); if (w) w.c[foe === w.a ? 1 : 0][k]++; };
/* Une guerre s'éteint quand plus personne n'attaque depuis deux minutes, ou d'un coup : paix, hommage, chute d'un royaume */
P.armistice = function () {
  for (const [k, w] of this.feuds) { const A = this.players[w.a], B = this.players[w.b]; if (A.alive && B.alive && this.hostile(w.a, w.b)) continue;
    this.feuds.delete(k); this.ev('finguerre', { a: w.a, b: w.b, w, why: !A.alive || !B.alive ? 'chute' : this.allied(w.a, w.b) ? 'paix' : 'lasse' }); }
};
/* Les guerres d'un royaume, la plus ancienne d'abord */
P.feudsOf = function (id) { return [...this.feuds.values()].filter(w => w.a === id || w.b === id); };
/* Ceux qui défendent une place assiégée : habitants en armes et hommes du royaume accourus */
P.garrison = function (b) { const D = this.players[b.owner]; if (b.type === 'fort') return R.siege.fort.men * b.lvl * 0.5 + D.pop * R.siege.fort.part * b.lvl; const n = b.sg ? b.sg.pop : b.pop; return n * R.siege.folk + D.pop * R.siege.part[this.tier({ pop: n })]; };
/* L'état des forces de « id » dans sa guerre contre « foe ». att : partis à l'attaque ; def : ceux qui tiennent la terre attaquée ;
   cut : encerclés ; sea : en mer ; front : tous ceux-là ; stock : hommes restés au pays ; dead : tous les morts ; sieges : places qu'il assiège */
P.muster = function (id, foe) {
  const X = this.players[id], w = this.feud(id, foe), c = w ? w.c[id === w.a ? 0 : 1] : camp(), o = { att: 0, def: 0, cut: 0, sea: 0, stock: Math.round(X.pop), sieges: [], c }; let strip = 0;
  for (const a of this.attacks) { if (a.from === id && a.to === foe) o[a.cut ? 'cut' : 'att'] += a.troops; if (a.from === foe && a.to === id) strip += a.path ? 2 * a.hw : this.borders(id, a.base); }
  for (const s of this.ships) if (s.from === id && this.owner[s.land] === foe) o.sea += s.troops;
  let near = X.pop / Math.max(1, X.cells) * Math.min(X.cells, strip * 8), shut = 0; for (const q of this.pokes) if (q.id === id && q.by === foe) shut += q.men;
  this.blds.forEach((b, k) => { if (!b || !b.sg || b.sg.open || b.ruin && b.type === 'fort') return; if (b.owner === id && b.sg.by === foe) near += this.garrison(b); else if (b.owner === foe && b.sg.by === id) o.sieges.push(k); });
  o.cut += shut; o.def = Math.min(Math.max(0, X.pop * 0.9 - shut), near); for (const k of ['att', 'def', 'cut', 'sea']) o[k] = Math.round(o[k]); o.front = o.att + o.def + o.cut + o.sea; o.dead = c.f + c.s + c.h + c.v; return o;
};
/* Envoyer du renfort à une offensive en cours. Rend les hommes partis. */
P.reinforce = function (id, aid, n) { const a = this.attacks.find(t => t.id === aid && t.from === id), p = this.players[id]; n = Math.min(n | 0, p.pop | 0); if (!a || a.cut || n < 10) return 0; p.pop -= n; a.troops += n; a.sent += n; return n; };

/* ---------- Terres encerclées ---------- */
/* On ne cherche qu'autour des terres qui viennent de changer de main, un peu à chaque tour. Une terre libre fermée par un seul
   royaume se prend d'un coup. Dans une guerre, une terre coupée du reste de son royaume n'est plus ravitaillée : ses hommes fondent,
   puis elle se rend. Elle reste ravitaillée par un port, une tête de pont (tetes.js), ou toute terre voisine qui n'est pas ennemie ; mais si l'ennemi a pris sa tête de pont, seuls un port, un allié ou un nouveau débarquement la sauvent. */
P.pockets = function () {
  const T = this.tick, C = R.poche; if (!this.seen) { this.seen = new Int32Array(this.n); this.stamp = 0; this.st = new Int32Array(C.max + 8); this.ring = new Int32Array(256); }
  if (T % 10 === 4) { if (this.pokes.length) this.starve(10); this.strand(10); if (this.heads.length) this.stormed(); } if (T % 40 === 11) this.quays();
  if (!this.probe && T % 25 === 7 && this.touch.length) { this.probe = { L: this.touch, k: 0, me: this.stamp += 2, war: this.atWar() }; this.touch = []; }
  let left = C.budget; const Q = this.probe, { owner, ter, seen } = this;
  if (Q) {
    while (Q.k < Q.L.length && left > 0) { const q = Q.L[Q.k++]; left--; for (let e = -1; e < 4; e++) { let s = q; if (e >= 0) { const d = this.nb[e]; s = q + d; if (ter[s] < 2) { if (!this.riv[s] || (s = this.across(q, d)) < 0) continue; } if (owner[s] === owner[q]) continue; } const a = owner[s]; if ((a || e >= 0) && (!a || Q.war[a]) && seen[s] !== Q.me && seen[s] !== Q.me + 1) left -= this.judge(s, Q.me); } }
    if (Q.k >= Q.L.length) this.probe = null;
  }
  // au début d'une guerre : passer une fois en revue les terres des deux royaumes
  const c = this.combs[0]; if (!c || left <= 0) return; const p = this.players[c.id], b = p.box, w = this.w; if (c.y == null) { c.y = Math.max(1, b[1]); c.me = this.stamp += 2; }
  while (left > 0 && c.y <= b[3]) { for (let x = Math.max(1, b[0]), i = c.y * w + x; x <= b[2]; x++, i++) if (owner[i] === c.id && ter[i] >= 2 && seen[i] !== c.me && seen[i] !== c.me + 1) left -= this.judge(i, c.me); left -= (b[2] - b[0]) / 12; c.y++; }
  if (c.y > b[3] || !p.alive) this.combs.shift();
};
P.comb = function (id) { if (id && !this.combs.some(c => c.id === id && c.y == null)) this.combs.push({ id, y: null }); };
P.atWar = function () { const W = new Uint8Array(this.players.length); for (let a = 1; a < W.length; a++) if (this.players[a].alive) for (let b = a + 1; b < W.length; b++) if (this.players[b].alive && this.hostile(a, b)) W[a] = W[b] = 1; return W; };
/* Parcourt la terre d'un seul tenant qui contient la case s, puis décide de son sort. Rend le nombre de cases vues. */
P.judge = function (s, me) {
  const { owner, ter, riv, nb, seen, st, ring, pid } = this, a = owner[s], C = R.poche, A = this.players[a], lim = a ? Math.min(C.max, A.cells * 0.5 | 0) : C.free, near = [], orph = a ? this.perdus.filter(q => q.id === a) : []; let top = 0, head = 0, fed = false, sea = false, calm = false; st[top++] = s; seen[s] = me;
  walk: while (head < top) { const i = st[head++]; for (const d of nb) { let j = i + d; if (ter[j] < 2) { if (ter[j] === 0) sea = true; if (!riv[j]) continue; j = this.across(i, d); if (j < 0) continue; } const b = owner[j];
    if (b === a) { const v = seen[j]; if (v === me) continue; if (v === me + 1 || top > lim) { fed = true; break walk; } seen[j] = me; st[top++] = j; }
    else { if (!ring[b]) { near.push(b); if (a && (!b || !this.hostile(a, b))) { ring[b] = 1; if (!orph.length || b && this.allied(a, b)) { fed = true; break walk; } calm = true; } } ring[b]++; } } }
  let by = 0, most = 0; for (const b of near) { if (b && ring[b] > most && (!calm || this.hostile(a, b))) { most = ring[b]; by = b; } ring[b] = 0; }
  if (!a) { if (!fed && near.length === 1 && by && top < C.free) for (let k = 0, L = st.slice(0, top); k < L.length; k++) this.take(L[k], by); else for (let k = 0; k < top; k++) seen[st[k]] = me + 1; return top; }
  // une terre qui a perdu sa tête de pont : ni terre libre ni voisin neutre ne la nourrit plus
  const seul = orph.filter(q => q.L.some(i => seen[i] === me && owner[i] === a)); if (calm && !fed) { if (!seul.length) fed = true; else if (!by) by = (seul.find(q => this.players[q.by].alive && this.hostile(a, q.by)) || { by: 0 }).by; }
  const T = []; if (!fed && by) { let shut = 0; for (const q of this.pokes) if (q.id === a) shut += q.n; let mine = 0; for (let k = 0; k < top; k++) if (pid[st[k]]) mine++;
    if (A.cells - shut + mine - top < top) fed = true; // c'est le plus gros morceau du royaume
    for (const b of this.blds) if (b && b.owner === a && seen[b.i] === me && b.type === 'ville') { T.push(b); if (sea && b.bld.port && !b.ruin) fed = true; }
    if (sea) for (const h of this.heads) if (h.id === a && h.ok !== false && owner[h.i] === a && seen[h.i] === me) fed = true; }
  if (fed && seul.length) this.perdus = this.perdus.filter(q => !seul.includes(q));
  if (fed || !by) { const U = new Set(); for (let k = 0; k < top; k++) { const i = st[k]; seen[i] = me + 1; if (pid[i]) U.add(pid[i]); } for (const u of U) this.relieve(u); return top; }
  for (let k = 0; k < top; k++) seen[st[k]] = me + 1; // jugée : la suite du même passage ne doit pas la prendre pour la sienne
  if (top < C.crumb && !T.length) { const L = st.slice(0, top); this.yield_(a, by, L, A.pop / Math.max(1, A.cells) * top); } else this.enclose(a, by, top, T);
  return top;
};
P.enclose = function (a, by, n, T) {
  const { st, pid, cut, w } = this, A = this.players[a], U = new Map(), cells = Array.from(st.subarray(0, n)); for (const i of cells) if (pid[i]) U.set(pid[i], (U.get(pid[i]) || 0) + 1);
  let old = null, was = 0, tau = 0; for (const [u, c] of U) { const q = this.pk.get(u); if (!q) continue; was += c; tau += q.tau * c; if (!old || q.t0 < old.t0) old = q; q.n -= c; if (q.n <= 0) this.drop(q); }
  const q = { id: a, by, n, men: 0, x: 0, y: 0, i: cells[0], t0: old ? old.t0 : this.tick, tau: tau / n, den: old ? old.den : A.pop / Math.max(1, A.cells), food: 1, last: this.tick, uid: 0, cells }; do this.uid = this.uid % 65535 + 1; while (this.pk.has(this.uid)); q.uid = this.uid; this.pk.set(q.uid, q); this.pokes.push(q);
  let sx = 0, sy = 0; for (const i of cells) { sx += i % w; sy += (i / w) | 0; pid[i] = q.uid; if (!cut[i]) { cut[i] = 1; if (this.onCut) this.onCut(i); } } q.x = Math.round(sx / n); q.y = Math.round(sy / n);
  { let bd = 1e12; for (const i of cells) { const d = (i % w - sx / n) ** 2 + ((i / w | 0) - sy / n) ** 2; if (d < bd) { bd = d; q.i = i; } } } // une case de la poche, au plus près de son centre
  for (const b of T) q.food = Math.max(q.food, 1 + 0.25 * this.tier(b) + (b.ruin ? 0 : 0.2 * b.bld.murailles)); this.crew(q);
  // une ville assiégée que l'on finit d'entourer : le siège a déjà été annoncé
  const siege = T.some(b => b.sg && n < 3.5 * (this.coreR(b) + 1) ** 2 * 1.6); if (was < n * 0.5 && n >= 30 && !siege) this.ev('coupe', { a, b: by, men: Math.round(q.men), x: q.x, y: q.y, n });
};
P.crew = function (q) { q.men = Math.min(this.players[q.id].pop * 0.95, q.den * q.n * Math.pow(Math.max(0, 1 - q.tau), 1.2)); };
P.drop = function (q) { this.pk.delete(q.uid); const k = this.pokes.indexOf(q); if (k >= 0) this.pokes.splice(k, 1); };
/* La jonction est rétablie */
P.relieve = function (u) { const q = this.pk.get(u); if (!q) return; for (const i of q.cells) if (this.pid[i] === u) { this.pid[i] = 0; this.cut[i] = 0; if (this.onCut) this.onCut(i); } this.drop(q); };
/* À chaque case qui change de main tant qu'il y a des poches : elle en sort, elle l'agrandit, ou elle la relie au royaume */
P.mend = function (i, id) {
  const { pid, cut, owner, ter } = this; let u = pid[i], free = false; if (u) { const q = this.pk.get(u); pid[i] = 0; cut[i] = 0; if (this.onCut) this.onCut(i); if (q && --q.n <= 0) this.drop(q); } if (!id) return; u = 0;
  for (const d of this.nb) { let j = i + d; if (ter[j] < 2 && (!this.riv[j] || (j = this.across(i, d)) < 0) || owner[j] !== id) continue; if (pid[j]) u = pid[j]; else free = true; }
  if (!u) return; if (free) return this.relieve(u); const q = this.pk.get(u); if (!q) return; pid[i] = u; cut[i] = 1; q.n++; q.cells.push(i); if (this.onCut) this.onCut(i);
};
/* Les hommes coupés fondent ; quand il n'en reste plus, la poche se rend */
P.starve = function (dt) {
  const T = this.tick, C = R.poche; for (const q of this.pokes.slice()) { if (this.pk.get(q.uid) !== q) continue;
    const D = this.players[q.id], B = this.players[q.by]; if (!D.alive || !B.alive || !this.hostile(q.id, q.by)) { this.check1(q); continue; }
    this.arm(q.by, q.id); const m = q.men; q.tau += dt * this.pace / (C.time * R.tps * q.food * Math.max(1, Math.min(C.lent, Math.sqrt(q.n / C.big)))); this.crew(q); const x = Math.max(0, Math.min(D.pop, m - q.men)); D.pop -= x; D.lost += x; B.slain += x; this.toll(q.id, q.by, 'h', x);
    if (q.tau >= 1 || T - q.last >= 50) this.check1(q); }
};
/* Vérifie qu'une poche est toujours fermée, et prend sa reddition si elle est à bout */
P.check1 = function (q) { q.last = this.tick; const s = this.pid[q.i] === q.uid ? q.i : q.cells.find(i => this.pid[i] === q.uid); if (s == null) return this.drop(q); this.judge(s, this.stamp += 2); const u = this.pid[s], z = u && this.pk.get(u); if (z && z.tau >= 1) { const L = z.cells.filter(i => this.pid[i] === u); this.yield_(z.id, z.by, L, 0, z); } };
P.yield_ = function (a, by, L, men, q) {
  const D = this.players[a], B = this.players[by], m = Math.min(D.pop * 0.8, men); D.pop -= m; D.lost += m; B.slain += m; this.toll(a, by, 'h', m); if (L.length > 40) this.ev('poche', { a: by, b: a, n: L.length, i: q ? q.i : L[L.length >> 1] });
  if (q) this.attacks = this.attacks.filter(t => { if (!t.cut || t.from !== a || this.pid[t.at] !== q.uid) return true; D.lost += t.troops; B.slain += t.troops; this.toll(a, by, 'h', t.troops); return false; });
  for (const i of L) if (this.owner[i] === a) { this.won(by, a, by); this.take(i, by); } if (!D.cells) this.fall(D, B);
};
/* Offensives dont la terre de départ est coupée : plus de vivres ni de renforts. a.at : une case tenue tout près du front. */
P.strand = function (dt) {
  for (const a of this.attacks) { const q = this.grip(a); a.cut = q ? 1 : 0; if (!q) { a.tau = 0; continue; }
    const t = a.tau || 0, z = Math.min(1, t + dt * this.pace / (R.poche.time * R.tps)), m = z >= 1 ? a.troops : a.troops * (1 - Math.pow((1 - z) / (1 - t), 1.2)), F = this.players[a.from]; a.tau = z; a.troops -= m; F.lost += m; this.players[q.by].slain += m; this.toll(a.from, q.by, 'h', m); }
};
/* La poche d'où combat une offensive, s'il y en a une : on regarde les terres tenues derrière ses cases les plus avancées */
P.grip = function (a) {
  if (!this.pokes.some(q => q.id === a.base)) return null; let c = 0, f = 0; const V = a.hold && a.hold.size ? [...a.hold.values()][0] : a.heap.v;
  for (let k = 0; k < V.length && k < 14; k++) for (const d of this.nb) { const j = V[k] + d; if (this.owner[j] !== a.base || this.ter[j] < 2) continue; if (this.cut[j]) { c++; a.at = j; } else f++; } return c > f ? this.pk.get(this.pid[a.at]) || null : null;
};
/* D'une poche coupée, seuls partent les hommes qui s'y trouvent */
P.sortie = function (a, n) { const q = this.grip(a); if (!q) return n; const m = Math.min(n, q.men * 0.9); if (m < 10) return 0; q.den *= 1 - m / q.men; q.men -= m; a.cut = 1; a.tau = q.tau; return m; };
/* Après un chargement : on retrouve les poches notées, et l'on repasse les royaumes en guerre */
P.recut = function (L) {
  for (const h of this.heads) if (h.x == null) { h.x = h.i % this.w; h.y = (h.i / this.w) | 0; h.n = 0; h.ok = true; h.path = null; } this.listForts(); // anciennes parties
  this.walls(); for (const b of this.blds) if (b && b.sg) b.sg.last = this.tick + 60; // le temps que les assiégeants reviennent au contact
  for (const o of L || []) { const { owner, ter, riv } = this; if (owner[o.i] !== o.id || this.pid[o.i]) continue; const q = Object.assign({}, o, { cells: [o.i] }), S = q.cells; this.uid = Math.max(this.uid, q.uid); this.pk.set(q.uid, q); this.pokes.push(q); this.pid[o.i] = q.uid; this.cut[o.i] = 1;
    for (let h = 0; h < S.length && S.length <= R.poche.max; h++) for (const d of this.nb) { let j = S[h] + d; if (ter[j] < 2 && (!riv[j] || (j = this.across(S[h], d)) < 0) || owner[j] !== o.id || this.pid[j]) continue; this.pid[j] = q.uid; this.cut[j] = 1; S.push(j); } q.n = S.length; }
  this.atWar().forEach((v, a) => { if (v) this.comb(a); });
};
})(typeof self !== 'undefined' ? self : globalThis);
