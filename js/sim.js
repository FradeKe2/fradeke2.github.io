/* Féodalis — moteur de jeu.
   Purement logique et déterministe : aucune dépendance au navigateur, donc testable dans Node
   (voir tests/) et réutilisable plus tard sur un serveur multijoueur.
   1 tour = 1/10 de seconde à la vitesse ×1. */
(function (root) {
'use strict';

/* ---------- Réglages : tout l'équilibrage du jeu est ici ---------- */
const R = {
  tps: 10,
  // terrain :      mer lac plaine forêt colline mont. aride
  cost:            [0,  0,  1,    1.45, 1.6,    2.6,  1.2],
  fert:            [0,  0,  1,    0.7,  0.55,   0.2,  0.4],
  riverCost: 0.7,
  start: { pop: 3000, gold: 400, r: 4.6 }, minor: { pop: 1500, gold: 0, r: 4.2, max: 1100 },
  capBase: 3000, capLand: 55, capExp: 0.82, capTown: 900, capTownPop: 0.85, capFarm: 450,
  growth: 0.032, growthFlat: 0.0022,
  neutralLoss: 2.4, neutralSpeed: 2.5,
  warSpeed: 1.75, warLoss: 1.12, defLoss: 0.95,
  goldBase: 2, goldLand: 0.0011,
  season: 300, // tours par saison (30 s)
  seasons: [
    { key: 'printemps', name: 'Printemps', growth: 1.15, speed: 1,    loss: 1,    gold: 1,   tip: 'La population croît plus vite.' },
    { key: 'ete',       name: 'Été',       growth: 1,    speed: 1.2,  loss: 0.94, gold: 1,   tip: 'Saison de guerre : armées plus rapides.' },
    { key: 'automne',   name: 'Automne',   growth: 1,    speed: 1,    loss: 1,    gold: 1.5, tip: 'Moissons : +50 % d’or.' },
    { key: 'hiver',     name: 'Hiver',     growth: 0.6,  speed: 0.6,  loss: 1.3,  gold: 0.9, tip: 'Attaquer coûte cher. Bâtissez.' }],
  truce: 900,        // Trêve de Dieu : aucun royaume n'attaque un autre royaume pendant 90 s
  maxVassals: 5,
  pact: 1800, traitor: 600,
  win: 0.6,
  maxLvl: 3, fleetGold: 120, tribute: 0.25,
  diff: [
    { key: 'ecuyer',    name: 'Écuyer',    sub: 'Facile',         grow: 0.62, think: 42, bold: 2.2, human: 0.35 },
    { key: 'chevalier', name: 'Chevalier', sub: 'Normal',         grow: 0.74, think: 35, bold: 1.92, human: 0.52 },
    { key: 'seigneur',  name: 'Seigneur',  sub: 'Difficile',      grow: 0.88, think: 25, bold: 1.58, human: 0.82 },
    { key: 'empereur',  name: 'Empereur',  sub: 'Très difficile', grow: 1, think: 18, bold: 1.35, human: 1 }],
};

/* File de priorité binaire compacte (clé flottante → case) */
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) {
    const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v);
    while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v, r = V[0]; this.last = K[0];
    const k = K.pop(), v = V.pop(), n = K.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; }
    return r;
  }
}

class Game {
  /* map : {w,h,terrain:Uint8Array,cities,kings,land} */
  constructor(map, opt) {
    this.map = map; this.w = map.w; this.h = map.h; this.n = map.w * map.h;
    this.opt = Object.assign({ seed: 1, diff: 1, minors: 36, name: 'Votre royaume', human: true, pos: null }, opt);
    this.ter = new Uint8Array(this.n); this.riv = new Uint8Array(this.n);
    this.landTotal = 0;
    for (let i = 0; i < this.n; i++) {
      const x = i % this.w, y = (i / this.w) | 0; let t = map.terrain[i] & 7;
      this.riv[i] = map.terrain[i] >> 3 & 1;
      if (t >= 2 && (x === 0 || y === 0 || x === this.w - 1 || y === this.h - 1)) t = 1; // cadre infranchissable
      this.ter[i] = t; if (t >= 2) this.landTotal++;
    }
    this.nb = [1, -1, this.w, -this.w];
    this.setup();
  }
  rnd() { let t = this.seed = (this.seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  /* ---------- Mise en place ---------- */
  setup() {
    const o = this.opt, m = this.map;
    this.seed = o.seed | 0; this.tick = 0; this.over = null; this.aid = 1;
    this.owner = new Uint8Array(this.n); this.bAt = new Int16Array(this.n).fill(-1); this.mark = new Int32Array(this.n);
    this.players = [null]; this.attacks = []; this.ships = []; this.traders = []; this.caras = []; this.roads = []; this.forts = []; this.blds = []; this.events = [];
    this.routes = new Map(); this.usedNames = {}; this.dirty = { all: true, x0: 0, y0: 0, x1: this.w - 1, y1: this.h - 1 };
    const taken = [], far = (x, y, d) => taken.every(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 >= d * d);
    if (o.human) {
      const p = this.addPlayer(o.name, 'human', 0);
      if (o.pos) { this.disc(p, o.pos[0], o.pos[1], R.start.r); taken.push(o.pos); } else p.waiting = true;
    }
    let ci = 1;
    for (const [nm, x, y] of m.kings.slice(0, o.kings || 99)) {
      if (!far(x, y, 17)) { ci++; continue; }
      this.disc(this.addPlayer(nm, 'kingdom', ci++), x, y, R.start.r); taken.push([x, y]);
    }
    // petits seigneurs : de vrais fiefs, tirés au sort s'il y en a trop
    const lords = m.lords.map(l => [this.rnd(), l]).sort((a, b) => a[0] - b[0]); let k = 0;
    for (const [, [nm, x, y]] of lords) { if (k >= o.minors) break; if (!far(x, y, 15)) continue; this.disc(this.addPlayer(nm, 'minor', 0), x, y, R.minor.r); taken.push([x, y]); k++; }
    for (const c of m.cities) { const i = c[2] * this.w + c[1]; if (this.ter[i] >= 2) this.addTown(i, c[0], c[3]); }
    this.initRoads(); this.capitals();
    this.N = this.players.length; const N = this.N;
    this.rel = new Float32Array(N * N); this.pact = new Int32Array(N * N); this.war = new Int32Array(N * N).fill(-99999); this.adj = new Int32Array(N * N);
    for (let a = 1; a < N; a++) for (let b = 1; b < N; b++) if (a !== b) this.rel[a * N + b] = (this.rnd() * 40 - 20) | 0;
    this.survey(); for (const p of this.players) if (p) this.recalc(p);
  }
  addPlayer(name, kind, ci) {
    const s = kind === 'minor' ? R.minor : R.start;
    const p = { id: this.players.length, name, kind, ci, pop: s.pop, gold: s.gold, cells: 0, fert: 0, cap: 5000, inc: 0, suz: 0, alive: true, traitor: 0, box: [1e9, 1e9, -1, -1], cx: 0, cy: 0, think: (this.rnd() * 30) | 0, kills: 0, lost: 0, slain: 0, built: 0,
      trait: { bold: 0.8 + this.rnd() * 0.5, build: this.rnd(), sea: this.rnd(), loyal: this.rnd() } };
    this.players.push(p); return p;
  }
  disc(p, cx, cy, r) {
    const q = Math.ceil(r);
    for (let y = cy - q; y <= cy + q; y++) for (let x = cx - q; x <= cx + q; x++) {
      if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1 || (x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const i = y * this.w + x; if (this.ter[i] >= 2 && !this.owner[i]) this.take(i, p.id);
    }
    if (!p.home) p.home = [cx, cy];
  }

  /* ---------- Territoire ---------- */
  take(i, id) {
    const old = this.owner[i]; if (old === id) return;
    const f = R.fert[this.ter[i]];
    if (old) { const q = this.players[old]; q.cells--; q.fert -= f; }
    this.owner[i] = id; if (this.onTake) this.onTake(i); const x = i % this.w, y = (i / this.w) | 0, d = this.dirty;
    if (id) { const p = this.players[id]; p.cells++; p.fert += f; const b = p.box; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
    if (x < d.x0) d.x0 = x; if (y < d.y0) d.y0 = y; if (x > d.x1) d.x1 = x; if (y > d.y1) d.y1 = y;
    const bi = this.bAt[i]; if (bi >= 0 && this.blds[bi]) this.seize(bi, id, old);
  }
  coastal(i) { for (const d of this.nb) if (this.ter[i + d] === 0) return true; return false; }

  /* Recensement : frontières, centres, étendue de chaque royaume */
  survey() {
    const { w, h, owner, players } = this, N = this.N || players.length, A = this.adj = this.adj && this.adj.length === N * N ? this.adj.fill(0) : new Int32Array(N * N);
    const sx = new Float64Array(N), sy = new Float64Array(N), sc = new Float64Array(N);
    for (const p of players) if (p) p.box = [1e9, 1e9, -1, -1];
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
      if (this.ter[i] < 2) continue; const a = owner[i], r = owner[i + 1], d = owner[i + w];
      if (a) { sx[a] += x; sy[a] += y; sc[a] += R.cost[this.ter[i]] + (this.riv[i] ? R.riverCost : 0); const b = players[a].box; if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; if (y > b[3]) b[3] = y; }
      if (r !== a && this.ter[i + 1] >= 2) { A[a * N + r]++; A[r * N + a]++; }
      if (d !== a && this.ter[i + w] >= 2) { A[a * N + d]++; A[d * N + a]++; }
    }
    for (const p of players) if (p && p.cells) { p.cx = sx[p.id] / p.cells; p.cy = sy[p.id] / p.cells; p.rough = sc[p.id] / p.cells; }
  }
  /* Poches encerclées : les enclaves coupées du royaume et cernées par un seul ennemi tombent */
  pockets() {
    const { w, n, owner, ter } = this, seen = new Uint8Array(n), st = new Int32Array(n), comp = [];
    for (let s = 0; s < n; s++) {
      if (seen[s] || ter[s] < 2) continue; const a = owner[s]; let top = 0, c = 0, ring = -1, sea = false; st[top++] = s; seen[s] = 1; let head = 0;
      while (head < top) { const i = st[head++]; c++; for (const d of this.nb) { const j = i + d; if (ter[j] < 2) { if (ter[j] === 0) sea = true; continue; } const b = owner[j]; if (b === a) { if (!seen[j]) { seen[j] = 1; st[top++] = j; } } else if (ring === -1) ring = b; else if (ring !== b) ring = -2; } }
      if (ring > 0 && ((a === 0 && c < 60) || (a > 0 && !sea && c < this.players[a].cells * 0.5 && this.hostile(ring, a)))) comp.push([ring, st.slice(0, top)]);
    }
    for (const [id, cs] of comp) for (const i of cs) this.take(i, id);
  }

  /* ---------- Économie ---------- */
  get season() { return R.seasons[((this.tick / R.season) | 0) % 4]; }
  get year() { return 1180 + ((this.tick / (R.season * 4)) | 0); }
  recalc(p) {
    let g = R.goldBase + p.cells * R.goldLand, cap = 0, n = 0, camp = 0, forge = 0; if (p.kind === 'minor') g *= 0.5;
    for (const b of this.blds) if (b && b.owner === p.id && b.type === 'ville') { n++; cap += R.capTown + b.pop * R.capTownPop + b.bld.ferme * R.capFarm; camp += b.bld.camp; forge += b.bld.forge; g += this.townGold(b); }
    p.towns = n; { const c = this.blds[p.capital]; if (!c || c.owner !== p.id || c.type !== 'ville') { let best = -1, bp = 0; this.blds.forEach((b, k) => { if (b && b.owner === p.id && b.type === 'ville' && b.pop > bp) { bp = b.pop; best = k; } }); p.capital = best; } } p.cap = R.capBase + R.capLand * Math.pow(Math.max(0, p.fert), R.capExp) + cap;
    p.drill = Math.min(0.45, camp * 0.05); p.steel = Math.min(0.24, forge * 0.04);
    p.gross = g * this.season.gold; p.trib = 0;
  }
  growthOf(p) {
    const k = p.kind === 'human' ? 1 : p.kind === 'minor' ? 0.7 : R.diff[this.opt.diff].grow, f = 1 - p.pop / p.cap;
    return f <= 0 ? p.pop * f * 0.05 : (p.pop * R.growth * f + p.cap * R.growthFlat) * this.season.growth * k * (1 + (p.drill || 0));
  }

  /* ---------- Relations ---------- */
  r(a, b) { return this.rel[a * this.N + b]; }
  mood(a, b, v) { const k = a * this.N + b; this.rel[k] = Math.max(-100, Math.min(100, this.rel[k] + v)); }
  allied(a, b) { if (!a || !b) return false; if (a === b) return true; const A = this.players[a], B = this.players[b]; return this.pact[a * this.N + b] > this.tick || A.suz === b || B.suz === a || (A.suz && A.suz === B.suz); }
  hostile(a, b) { const N = this.N; return !this.allied(a, b) && this.tick - Math.max(this.war[a * N + b], this.war[b * N + a]) < 600; }
  borders(a, b) { return this.adj[a * this.N + b]; }
  power(p) { let t = p.pop; for (const a of this.attacks) if (a.from === p.id) t += a.troops; for (const s of this.ships) if (s.from === p.id) t += s.troops; return t; }
  realm(id) { let c = this.players[id].cells; for (const q of this.players) if (q && q.suz === id) c += q.cells; return c; }
  setPact(a, b) { const N = this.N; this.pact[a * N + b] = this.pact[b * N + a] = this.tick + R.pact; this.attacks = this.attacks.filter(t => { if ((t.from === a && t.to === b) || (t.from === b && t.to === a)) { this.players[t.from].pop += t.troops; return false; } return true; }); this.mood(a, b, 15); this.mood(b, a, 15); this.ev('pacte', { a, b }); }
  /* Réponse d'une IA, toujours accompagnée d'une raison lisible */
  pactAnswer(from, to) {
    const A = this.players[from], B = this.players[to], rel = this.r(to, from), mine = this.power(B), his = this.power(A);
    if (A.traitor > this.tick) return [false, 'Personne ne se fie à un parjure.'];
    if (this.allied(from, to)) return [false, 'Nous sommes déjà liés.'];
    let s = rel + (his > mine ? 25 : -12) + (B.trait.loyal - 0.5) * 30;
    if (this.realm(from) > this.landTotal * 0.3) s -= 40;
    for (const t of this.attacks) if (t.to === to && t.from !== from) s += 12;
    if (this.hostile(from, to)) s -= his > mine * 1.5 ? 5 : 35;
    if (s > 0) return [true, 'Que nos bannières flottent en paix.'];
    if (this.realm(from) > this.landTotal * 0.3) return [false, 'Votre puissance nous inquiète trop.'];
    if (rel < -30) return [false, 'Nous n’oublions pas vos offenses. Un présent aiderait.'];
    return [false, 'Vous ne nous faites pas assez peur.'];
  }
  vassalAnswer(from, to) {
    const A = this.players[from], B = this.players[to], q = this.power(A) / Math.max(1, this.power(B)), need = B.kind === 'minor' ? 2.5 : 4;
    if (B.kind === 'human') return [false, ''];
    if (B.suz) return [false, B.suz === from ? 'Nous vous servons déjà.' : 'Nous servons déjà ' + this.players[B.suz].name + '.'];
    if (A.suz) return [false, 'Un vassal ne peut exiger l’hommage.'];
    if (A.traitor > this.tick) return [false, 'Jamais nous ne plierons devant un parjure.'];
    if (this.players.filter(p => p && p.alive && p.suz === from).length >= R.maxVassals) return [false, `Un suzerain ne peut tenir plus de ${R.maxVassals} vassaux. Annexez-en un d’abord.`];
    if (!this.borders(from, to) && !this.hostile(from, to)) return [false, 'Vos terres sont trop loin des nôtres.'];
    if (q < need) return [false, `Il faudrait ${need.toLocaleString('fr')} fois nos forces (vous : ${q.toFixed(1).replace('.', ',')}).`];
    if (A.cells < B.cells * 1.5) return [false, 'Votre domaine n’est pas assez vaste.'];
    if (this.r(to, from) < -75 && q < need * 2) return [false, 'Plutôt mourir. Vous nous avez trop offensés.'];
    return [true, 'Nous mettons nos mains dans les vôtres.'];
  }
  swear(v, s) { const V = this.players[v]; for (const q of this.players) if (q && q.suz === v) q.suz = 0; V.suz = s; V.since = this.tick; this.attacks = this.attacks.filter(t => { if ((t.from === s && t.to === v) || (t.from === v && t.to === s)) { this.players[t.from].pop += t.troops; return false; } return true; }); this.ev('vassal', { a: s, b: v }); }
  annexCost(v) { return Math.round((300 + this.players[v].cells * 0.9 + this.players[v].pop * 0.03) / 10) * 10; }

  /* ---------- Guerre ---------- */
  lossPer(from, to, troops, i) {
    const S = this.season, c = i == null ? 1.2 : R.cost[this.ter[i]] + (this.riv[i] ? R.riverCost : 0);
    if (!to) return R.neutralLoss * c * (S.loss > 1 ? 1.15 : 1);
    const D = this.players[to], dens = D.pop / Math.max(1, D.cells);
    return Math.max(0.6, dens * c * R.warLoss * S.loss * Math.max(0.65, Math.min(1.8, Math.pow(D.pop / Math.max(1, troops) * 0.6, 0.35))) * (D.traitor > this.tick ? 0.75 : 1) * (1 - (this.players[from].steel || 0))) * (i == null ? 1 : this.fort(i, to)[0]);
  }
  fort(i, id) { let l = 1, v = 1; const x = i % this.w, y = (i / this.w) | 0; for (const f of this.forts) if (f.owner === id && (f.x - x) ** 2 + (f.y - y) ** 2 < f.r * f.r) { l = Math.max(l, f.l); v = Math.min(v, f.s); } return [l, v]; }
  /* Prévision affichée au joueur avant d'attaquer */
  estimate(from, to, troops) {
    if (!to) return { cells: Math.round(troops / this.lossPer(from, 0, troops)), share: 0 };
    const D = this.players[to]; let t = troops, c = 0, pop = D.pop, cells = D.cells; const keep = [D.pop, D.cells], step = Math.max(1, cells / 60), width = Math.max(6, this.borders(from, to));
    let fort = 1; for (const f of this.forts) if (f.owner === to) fort += Math.min(0.8, (f.l - 1) * Math.PI * f.r * f.r / Math.max(1, D.cells));
    const hard = (D.rough || 1.2) / 1.2 * Math.min(2, fort), grow = this.growthOf(D);
    for (let k = 0; k < 60 && t > 0 && cells > 0; k++) { D.pop = pop; D.cells = cells; const l = this.lossPer(from, to, t) * hard, m = Math.min(step, t / l), speed = Math.max(0.35, Math.min(3.2, R.warSpeed * Math.sqrt(t / Math.max(1, pop * 0.6)))) * this.season.speed / (D.rough || 1.2); t -= m * l; c += m; pop = Math.max(0, pop - m * pop / Math.max(1, cells) * R.defLoss) + grow * m / (width * speed); cells -= m; if (m < step) break; }
    D.pop = keep[0]; D.cells = keep[1]; return { cells: Math.round(c), share: Math.min(1, c / Math.max(1, D.cells)), left: Math.max(0, Math.round(t)) };
  }
  canAttack(from, to) { const P = this.players[from]; if (!P.alive || to === from) return 'own'; if (to && this.allied(from, to)) return 'ally'; if (this.truce(from, to)) return 'truce'; if (!this.reach(from, to)) return 'far'; return null; }
  truce(a, b) { return this.tick < R.truce && !!b && this.players[a].kind !== 'minor' && this.players[b].kind !== 'minor'; }
  reach(from, to) { return this.borders(from, to) > 0; }
  attack(from, to, troops, dir) {
    const P = this.players[from]; troops = Math.min(troops | 0, P.pop | 0); if (troops < 10 || this.canAttack(from, to)) return null;
    const N = this.N;
    P.pop -= troops;
    if (to) {
      const D = this.players[to], fresh = !this.hostile(from, to);
      this.war[from * N + to] = this.tick; if (fresh) { this.mood(to, from, -45); this.ev('guerre', { a: from, b: to }); for (const q of this.players) if (q && q.alive && q.id !== from && this.allied(q.id, to)) this.mood(q.id, from, -20); } else this.mood(to, from, -4);
      for (const t of this.attacks) if (t.from === to && t.to === from && troops > 0 && t.troops > 0) { const m = Math.min(t.troops, troops); t.troops -= m; troops -= m; P.lost += m; D.lost += m; P.slain += m; D.slain += m; }
      if (troops < 1) return { spent: true };
    }
    let a = !dir && this.attacks.find(t => t.from === from && t.to === to && !t.dir);
    if (a) { a.troops += troops; a.sent += troops; if (a.heap.size < 4) this.seed_(a); return a; }
    a = { id: this.aid++, from, to, troops, sent: troops, heap: new Heap(), dir: dir || null, acc: 0, won: 0, cx: 0, cy: 0, t0: this.tick };
    this.seed_(a); if (!a.heap.size) { P.pop += troops; return null; }
    this.attacks.push(a); return a;
  }
  key(a, i) {
    let own = 0; for (const d of this.nb) if (this.owner[i + d] === a.from) own++;
    let k = this.tick * 0.1 + (R.cost[this.ter[i]] + (this.riv[i] ? R.riverCost : 0)) * (1.5 - own * 0.3) + this.rnd() * 0.8;
    if (a.dir) { const x = i % this.w, y = (i / this.w) | 0, D = a.dir, vx = D.x - D.sx, vy = D.y - D.sy, L = Math.hypot(vx, vy) || 1, u = ((x - D.sx) * vx + (y - D.sy) * vy) / L, off = Math.abs((x - D.sx) * vy - (y - D.sy) * vx) / L; k += Math.max(0, off - 5) * 0.8 + Math.max(0, u - L) * 0.25; }
    return k;
  }
  seed_(a) {
    const P = this.players[a.from], b = P.box, { w, owner, ter } = this; let sx = 0, sy = 0, c = 0;
    if (a.dir && a.dir.sx == null) { let bd = 1e9; for (let y = b[1]; y <= b[3]; y++) for (let x = b[0]; x <= b[2]; x++) { const i = y * w + x; if (owner[i] !== a.from) continue; let f = false; for (const d of this.nb) if (ter[i + d] >= 2 && owner[i + d] === a.to) f = true; if (f) { const q = (x - a.dir.x) ** 2 + (y - a.dir.y) ** 2; if (q < bd) { bd = q; a.dir.sx = x; a.dir.sy = y; } } } if (a.dir.sx == null) return; }
    for (let y = Math.max(1, b[1]); y <= b[3]; y++) for (let x = Math.max(1, b[0]); x <= b[2]; x++) {
      const i = y * w + x; if (owner[i] !== a.from) continue;
      if (a.dir && (x - a.dir.sx) ** 2 + (y - a.dir.sy) ** 2 > 196) continue;
      for (const d of this.nb) { const j = i + d; if (ter[j] >= 2 && owner[j] === a.to && this.mark[j] !== a.id) { this.mark[j] = a.id; a.heap.push(this.key(a, j), j); sx += x; sy += y; c++; } }
    }
    if (c) { a.cx = sx / c; a.cy = sy / c; if (!a.dir) { let bd = 1e9, bx = a.cx, by = a.cy; for (const j of a.heap.v) { const x = j % w, y = (j / w) | 0, q = (x - a.cx) ** 2 + (y - a.cy) ** 2; if (q < bd) { bd = q; bx = x; by = y; } } a.cx = bx; a.cy = by; } }
  }
  stepAttack(a) {
    const P = this.players[a.from], S = this.season, { owner, ter, nb } = this; let D = null, L;
    if (a.to) { D = this.players[a.to]; if (!D.alive || this.allied(a.from, a.to)) { P.pop += a.troops; return false; } this.war[a.from * this.N + a.to] = this.tick; L = Math.max(0.35, Math.min(3.2, R.warSpeed * Math.sqrt(a.troops / Math.max(1, D.pop * 0.6)))) * S.speed; }
    else L = R.neutralSpeed * (S.speed < 1 ? 0.8 : 1);
    a.acc = Math.min(a.acc + Math.max(1.2, a.heap.size) * L / R.tps, 900);
    while (a.acc > 0) {
      if (!a.heap.size) { a.dry = (a.dry || 0) + 1; if (a.dry < 3) { this.mark.fill(0); this.seed_(a); if (a.heap.size) continue; } P.pop += a.troops; return false; }
      const i = a.heap.pop(); this.mark[i] = 0; if (owner[i] !== a.to) continue;
      let ok = false; for (const d of nb) if (owner[i + d] === a.from) ok = true; if (!ok) continue;
      const c = R.cost[ter[i]] + (this.riv[i] ? R.riverCost : 0), f = D ? this.fort(i, a.to) : [1, 1], loss = this.lossPer(a.from, a.to, a.troops, i);
      a.acc -= c / f[1]; if (a.troops < loss) { P.lost += a.troops; a.troops = 0; return false; }
      a.troops -= loss; P.lost += loss;
      if (D) { const dl = Math.min(D.pop, D.pop / Math.max(1, D.cells) * R.defLoss); D.pop -= dl; D.lost += dl; P.slain += dl; D.slain += loss; }
      this.take(i, a.from); a.won++; a.dry = 0;
      const x = i % this.w, y = (i / this.w) | 0; a.cx += (x - a.cx) * 0.02; a.cy += (y - a.cy) * 0.02;
      for (const d of nb) { const j = i + d; if (ter[j] >= 2 && owner[j] === a.to && this.mark[j] !== a.id) { this.mark[j] = a.id; a.heap.push(this.key(a, j), j); } }
      if (D && !D.cells) { P.pop += a.troops; this.fall(D, P); return false; }
    }
    return true;
  }
  fall(D, by) {
    if (!D.alive) return; D.alive = false; D.suz = 0; if (by) { by.gold += D.gold * 0.6 + 100; by.kills++; } D.gold = 0; D.pop = 0; D.rank = this.players.filter(p => p && p.alive && p.kind !== 'minor').length + 1;
    for (const q of this.players) if (q && q.suz === D.id) q.suz = 0;
    this.attacks = this.attacks.filter(t => { if (t.to === D.id && t.from !== (by && by.id)) { this.players[t.from].pop += t.troops; return false; } return t.from !== D.id; }); this.ships = this.ships.filter(s => s.from !== D.id);
    this.ev('chute', { a: by ? by.id : 0, b: D.id });
  }

  /* ---------- Mer ---------- */
  bfs(starts, goal) {
    const { w, n, ter } = this; if (!this.prev) { this.prev = new Int32Array(n); this.q = new Int32Array(n); } const P = this.prev.fill(-2), Q = this.q; let h = 0, t = 0;
    for (const s of starts) { P[s] = -1; Q[t++] = s; }
    const D8 = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1];
    while (h < t) { const i = Q[h++]; if (goal(i)) { const path = []; let j = i; while (j >= 0) { path.push(j); j = P[j]; } return path; } const x = i % w; for (const d of D8) { const j = i + d; if (j < 0 || j >= n || P[j] !== -2 || ter[j] !== 0) continue; const X = j % w; if (X - x > 1 || x - X > 1) continue; P[j] = i; Q[t++] = j; } }
    return null;
  }
  shore(cx, cy, ok, rad = 26) { let best = null, bd = 1e9; for (let y = Math.max(1, cy - rad); y < Math.min(this.h - 1, cy + rad); y++) for (let x = Math.max(1, cx - rad); x < Math.min(this.w - 1, cx + rad); x++) { const i = y * this.w + x, d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bd && this.ter[i] >= 2 && ok(this.owner[i]) && this.coastal(i)) { bd = d; best = i; } } return best; }
  /* Route d'une flotte vers un rivage : le rivage allié le plus proche sert de départ */
  fleetRoute(from, cx, cy) {
    const i = this.shore(cx, cy, o => o !== from && !this.allied(from, o)); if (i == null) return null;
    const st = this.nb.map(d => i + d).filter(j => this.ter[j] === 0);
    const path = this.bfs(st, j => { for (const d of this.nb) { const k = j + d; if (k >= 0 && k < this.n && this.owner[k] === from) return true; } return false; });
    return path && { land: i, path, to: this.owner[i] };
  }
  hasPort(p) { return this.blds.some(b => b && b.type === 'ville' && b.owner === p && b.bld.port); }
  fleet(from, cx, cy, troops, route) {
    const P = this.players[from]; route = route || this.fleetRoute(from, cx, cy); if (!route) return 'route'; if (this.truce(from, this.owner[route.land])) return 'treve';
    const port = this.hasPort(from); if (!port && P.gold < R.fleetGold) return 'or'; troops = Math.min(troops | 0, P.pop | 0); if (troops < 50) return 'troupes';
    if (this.ships.filter(s => s.from === from).length >= 4) return 'max';
    if (!port) P.gold -= R.fleetGold; P.pop -= troops; this.ships.push({ id: this.aid++, from, troops, path: route.path, land: route.land, p: 0, v: port ? 0.9 : 0.5 });
    if (route.to) { const f = !this.hostile(from, route.to); this.war[from * this.N + route.to] = this.tick; if (f) { this.mood(route.to, from, -30); this.ev('flotte', { a: from, b: route.to }); } }
    return null;
  }
  landShip(s) {
    const P = this.players[s.from], o = this.owner[s.land]; if (!P.alive) return;
    if (o === s.from || this.allied(s.from, o)) { P.pop += s.troops; return; }
    const cx = s.land % this.w, cy = (s.land / this.w) | 0; let t = s.troops;
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) { const i = y * this.w + x; if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1 || this.ter[i] < 2 || this.owner[i] !== o) continue; const l = this.lossPer(s.from, o, t, i); if (t < l) continue; t -= l; P.lost += l; if (o) { const D = this.players[o]; D.pop = Math.max(0, D.pop - l * 0.5); } this.take(i, s.from); }
    if (o && !this.players[o].cells) this.fall(this.players[o], P);
    if (t < 10) return; P.pop += t; this.adj[s.from * this.N + o] = Math.max(1, this.adj[s.from * this.N + o]); this.attack(s.from, o, t, { x: cx, y: cy, sx: cx, sy: cy, sea: 1 });
  }

  /* ---------- Ordres (joueur et IA passent par ici) ---------- */
  offerPact(from, to) { const B = this.players[to]; if (this.allied(from, to)) return [false, 'Vous êtes déjà liés.']; if (B.kind === 'human') { if (!this.events.some(e => e.type === 'offre' && e.a === from)) this.ev('offre', { a: from, b: to }); return [false, '']; } if (B.kind === 'minor' && !this.hostile(from, to) && this.r(to, from) > -30) { this.setPact(from, to); return [true, 'Un petit seigneur ne refuse pas la paix.']; } const r = this.pactAnswer(from, to); if (r[0]) this.setPact(from, to); else this.mood(to, from, -2); return r; }
  breakPact(from, to) { const N = this.N, P = this.players[from]; if (this.pact[from * N + to] > this.tick) { this.pact[from * N + to] = this.pact[to * N + from] = 0; P.traitor = this.tick + R.traitor; this.mood(to, from, -60); for (const q of this.players) if (q && q.alive && q.id !== from) this.mood(q.id, from, -18); this.ev('parjure', { a: from, b: to }); } }
  gift(from, to, g) { const P = this.players[from]; if (P.gold < g) return false; P.gold -= g; this.players[to].gold += g; this.mood(to, from, Math.min(45, 10 + g / 12)); return true; }
  demandVassal(from, to) { const r = this.vassalAnswer(from, to); if (r[0]) this.swear(to, from); else this.mood(to, from, -8); return r; }
  annex(from, v) { const P = this.players[from], V = this.players[v], c = this.annexCost(v); if (V.suz !== from || P.gold < c) return false; if (this.tick - V.since < 600) return false; P.gold -= c; P.pop += V.pop * 0.6; for (let i = 0; i < this.n; i++) if (this.owner[i] === v) this.take(i, from); this.fall(V, null); this.ev('annexion', { a: from, b: v }); this.survey(); return true; }
  free(from, v) { const V = this.players[v]; if (V.suz === from) { V.suz = 0; this.mood(v, from, 30); } }
  retreat(id, aid) { this.attacks = this.attacks.filter(a => { if (a.id === aid && a.from === id) { this.players[id].pop += a.troops * 0.85; return false; } return true; }); }
  ev(type, o) { this.events.push(Object.assign({ type, t: this.tick }, o)); if (this.events.length > 400) this.events.splice(0, 200); }

  /* ---------- Un tour ---------- */
  step() {
    if (this.over) return; this.tick++; const T = this.tick, ps = this.players;
    if (T === R.truce) this.ev('treve', {});
    if (T % R.season === 0) this.ev('saison', { s: this.season.key });
    if (T % 10 === 1) { this.survey(); this.townTick(); for (const p of ps) if (p && p.alive) this.recalc(p); for (const p of ps) if (p && p.alive && p.suz) { const t = p.gross * R.tribute; p.trib -= t; ps[p.suz].trib += t; } for (const p of ps) if (p) p.inc = p.gross + p.trib; }
    for (const p of ps) if (p && p.alive && !p.waiting) { p.pop = Math.max(0, p.pop + this.growthOf(p) / R.tps); p.gold += (p.inc || 0) / R.tps; }
    if (this.attacks.length) { const l = this.attacks, keep = []; for (const a of l) if (this.attacks.includes(a) && this.stepAttack(a)) keep.push(a); const live = new Set(this.attacks); this.attacks = keep.filter(a => live.has(a) && ps[a.from].alive).concat(this.attacks.filter(a => !l.includes(a))); }
    for (const s of this.ships) s.p += s.v; const arr = this.ships.filter(s => s.p >= s.path.length - 1); if (arr.length) { this.ships = this.ships.filter(s => s.p < s.path.length - 1); for (const s of arr) this.landShip(s); }
    for (const s of this.traders) s.p += s.v; if (T % 5 === 0) { this.traders = this.traders.filter(s => { if (s.p < s.path.length - 1) return true; for (const id of s.a === s.b ? [s.a] : [s.a, s.b]) if (ps[id].alive) { ps[id].gold += s.gold; if (ps[id].kind === 'human') this.ev('commerce', { g: s.gold, i: s.path[s.path.length - 1] }); } return false; }); this.trade(); }
    this.caravans();
    if (T % 25 === 7) this.pockets();
    if (T % 50 === 3) this.politics();
    for (const p of ps) if (p && p.alive && p.kind !== 'human' && T >= p.think) root.FeodalisAI.think(this, p);
    if (T % 20 === 0) this.check();
  }
  politics() {
    const N = this.N; for (let k = 0; k < N * N; k++) if (this.rel[k]) this.rel[k] *= 0.985;
    for (const p of this.players) if (p && p.alive && p.suz) { const s = this.players[p.suz]; if (!s.alive || this.power(s) < this.power(p) * 1.05 || s.cells < p.cells * 0.8) { this.ev('revolte', { a: p.id, b: p.suz }); p.suz = 0; } }
  }
  check() {
    for (const p of this.players) if (p && p.cells > (p.peak || 0)) p.peak = p.cells;
    for (const p of this.players) if (p && p.alive && !p.waiting && !p.cells) this.fall(p, null);
    const h = this.players[1]; if (h && h.kind === 'human' && !h.waiting && !h.alive && !this.lostShown) { this.lostShown = true; this.ev('defaite', {}); }
    const L = this.players.filter(p => p && p.alive && !p.suz);
    for (const p of L) if (p.kind !== 'minor' && (this.realm(p.id) >= this.landTotal * R.win || (L.length === 1 && this.tick > 100))) { this.over = { winner: p.id, tick: this.tick }; this.ev('victoire', { a: p.id }); return; }
  }

  /* ---------- Sauvegarde ---------- */
  save() {
    const rle = []; let c = this.owner[0], n = 0; for (let i = 0; i < this.n; i++) if (this.owner[i] === c) n++; else { rle.push(c, n); c = this.owner[i]; n = 1; } rle.push(c, n);
    return { v: 2, key: this.map.key, opt: this.opt, seed: this.seed, tick: this.tick, aid: this.aid, players: this.players, rel: Array.from(this.rel, Math.round), pact: Array.from(this.pact), war: Array.from(this.war), blds: this.blds, owner: rle, lostShown: this.lostShown,
      attacks: this.attacks.map(a => ({ from: a.from, to: a.to, troops: a.troops, sent: a.sent, dir: a.dir, won: a.won, t0: a.t0 })), ships: this.ships, roads: this.roads, caras: this.caras, usedNames: this.usedNames };
  }
  static load(map, s) {
    const g = new Game(map, s.opt); g.seed = s.seed; g.tick = s.tick; g.aid = s.aid; g.players = s.players; g.N = s.players.length;
    let i = 0; for (let k = 0; k < s.owner.length; k += 2) { g.owner.fill(s.owner[k], i, i + s.owner[k + 1]); i += s.owner[k + 1]; }
    g.rel = Float32Array.from(s.rel); g.pact = Int32Array.from(s.pact); g.war = Int32Array.from(s.war); g.blds = s.blds; g.bAt.fill(-1); g.blds.forEach((b, k) => { if (b) g.bAt[b.i] = k; });
    g.lostShown = s.lostShown; g.events = []; g.ships = s.ships; g.roads = s.roads; g.caras = s.caras; g.usedNames = s.usedNames; g.traders = []; g.survey(); g.listForts(); for (const p of g.players) if (p && p.alive) { const inc = p.inc; g.recalc(p); p.inc = inc; }
    g.attacks = []; for (const a of s.attacks) { const t = Object.assign({ id: g.aid++, heap: new Heap(), acc: 0, cx: 0, cy: 0 }, a); g.seed_(t); if (t.heap.size) g.attacks.push(t); else g.players[a.from].pop += a.troops; }
    g.dirty = { all: true, x0: 0, y0: 0, x1: g.w - 1, y1: g.h - 1 }; return g;
  }
}

async function decodeMap(m) {
  if (m.terrain) return m; const bin = typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(m.cells, 'base64')) : Uint8Array.from(atob(m.cells), c => c.charCodeAt(0));
  m.terrain = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); return m;
}
root.Feodalis = { Game, R, Heap, decodeMap };
})(typeof self !== 'undefined' ? self : globalThis);
