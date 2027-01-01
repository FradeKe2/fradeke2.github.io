/* Féodalis — moteur de jeu.
   Purement logique et déterministe : aucune dépendance au navigateur, donc testable dans Node
   (voir tests/) et réutilisable plus tard sur un serveur multijoueur.
   1 tour = 1/10 de seconde à la vitesse ×1. */
(function (root) {
'use strict';
const { tr, nom } = root.FeodalisLangue;

/* ---------- Réglages : tout l'équilibrage du jeu est ici ---------- */
const R = {
  tps: 10,
  // terrain :      mer lac plaine forêt colline mont. aride
  cost:            [0,  0,  1,    1.45, 1.6,    2.6,  1.2],
  fert:            [0,  0,  1,    0.7,  0.55,   0.2,  0.4],
  start: { pop: 320, gold: 150, r: 9 }, minor: { pop: 260, gold: 0, r: 8, max: 6000, part: 0.3, n: 100 }, // un petit seigneur s'arrête à max cases ; à eux tous, ils ne visent pas plus que cette part des terres. n : combien, si l'on ne choisit pas
  capBase: 700, capLand: 1.15, capExp: 0.82, capTown: 160, capTownPop: 0.24, capFarm: 120,
  growth: 0.0072, growthFlat: 0.0006, growthSoft: 90000, // au-delà, un grand royaume se repeuple moins vite
  neutralLoss: 0.068, neutralSpeed: 1.6,          // vitesses : cases par seconde en plaine
  warSpeed: 1.15, warLoss: 1.12, defLoss: 0.95,
  ford: { time: 9, loss: 0.04, bridge: 2.6 },     // franchir un fleuve : secondes de traversée, part des hommes perdus, passage d'un pont
  goldBase: 0.8, goldLand: 0.0002,
  /* Durée d'une partie : le même jeu, plus ou moins étiré */
  paces: [
    { key: 'courte', name: tr('Chevauchée'), sub: tr('45 min à 1 h'), k: 1.7 },
    { key: 'normale', name: tr('Campagne##durée'), sub: tr('1 h à 2 h'), k: 1 },
    { key: 'longue', name: tr('Épopée'), sub: tr('2 h et plus'), k: 0.55 }],
  season: 600, // tours par saison (60 s)
  seasons: [
    { key: 'printemps', name: tr('Printemps'), growth: 1.15, speed: 1,    loss: 1,    gold: 1,   tip: tr('La population croît plus vite.') },
    { key: 'ete',       name: tr('Été'),       growth: 1,    speed: 1.2,  loss: 0.94, gold: 1,   tip: tr('Saison de guerre : armées plus rapides.') },
    { key: 'automne',   name: tr('Automne'),   growth: 1,    speed: 1,    loss: 1,    gold: 1.5, tip: tr('Moissons : +50 % d’or.') },
    { key: 'hiver',     name: tr('Hiver'),     growth: 0.6,  speed: 0.6,  loss: 1.3,  gold: 0.9, tip: tr('Attaquer coûte cher. Bâtissez.') }],
  truce: 2400,       // Trêve de Dieu : aucun royaume n'attaque un autre royaume pendant 4 min
  pact: 6000, traitor: 1800, hostile: 1200,
  win: 0.6,
  maxLvl: 3, fleetGold: 120,
  diff: [
    { key: 'ecuyer',    name: tr('Écuyer'),    sub: tr('Facile'),         grow: 0.62, think: 42, bold: 2.2, human: 0.35 },
    { key: 'chevalier', name: tr('Chevalier'), sub: tr('Normal'),         grow: 0.68, think: 37, bold: 2, human: 0.42 },
    { key: 'seigneur',  name: tr('Seigneur##difficulté'),  sub: tr('Difficile'),      grow: 0.88, think: 25, bold: 1.58, human: 0.82 },
    { key: 'empereur',  name: tr('Empereur'),  sub: tr('Très difficile'), grow: 1, think: 18, bold: 1.35, human: 1 }],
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
    this.opt = Object.assign({ seed: 1, diff: 1, minors: R.minor.n, name: 'Votre royaume', human: true, pos: null, pace: 1 }, opt);
    this.pace = R.paces[this.opt.pace] ? R.paces[this.opt.pace].k : 1;
    // look : terrain à dessiner. ter : terrain de jeu, où un fleuve est une eau qu'il faut franchir
    this.ter = new Uint8Array(this.n); this.riv = new Uint8Array(this.n); this.look = new Uint8Array(this.n); this.bank = new Uint8Array(this.n); this.brg = new Uint8Array(this.n);
    this.landTotal = 0;
    for (let i = 0; i < this.n; i++) {
      const x = i % this.w, y = (i / this.w) | 0; let t = map.terrain[i] & 7, r = map.terrain[i] >> 3 & 1;
      if (t >= 2 && (x === 0 || y === 0 || x === this.w - 1 || y === this.h - 1)) { t = 1; r = 0; } // cadre infranchissable
      this.look[i] = t; this.riv[i] = r; if (r) t = 1; this.ter[i] = t; if (t >= 2) this.landTotal++;
    }
    this.n8 = [1, -1, this.w, -this.w, this.w + 1, this.w - 1, 1 - this.w, -1 - this.w];
    for (let i = 0; i < this.n; i++) if (this.riv[i]) for (const d of this.n8) this.bank[i + d] = 1;
    this.nb = [1, -1, this.w, -this.w];
    this.setup();
  }
  rnd() { let t = this.seed = (this.seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  /* ---------- Mise en place ---------- */
  setup() {
    const o = this.opt, m = this.map;
    this.seed = o.seed | 0; this.tick = 0; this.over = null; this.aid = 1;
    this.owner = new Uint8Array(this.n); this.bAt = new Int16Array(this.n).fill(-1); this.mark = new Int32Array(this.n);
    this.warSetup(); // sièges, terres coupées de leur royaume et poches encerclées : guerre.js
    this.players = [null]; this.attacks = []; this.ships = []; this.traders = []; this.caras = []; this.roads = []; this.forts = []; this.blds = []; this.events = []; this.books(); this.reign = this.crowned = this.league = null; this.past = { n: 0, t: 0, id: 0 };
    this.routes = new Map(); this.usedNames = {}; this.touch = []; this.sv = null; this.rw = 0; this.noRoad = null; this.rdAt = null;
    const taken = [], far = (x, y, d) => taken.every(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 >= d * d);
    if (o.human) {
      const p = this.addPlayer(o.name, 'human', 0);
      if (o.pos) { this.disc(p, o.pos[0], o.pos[1], R.start.r); taken.push(o.pos); } else p.waiting = true;
    }
    let ci = 1;
    for (let [nm, x, y] of m.kings.slice(0, o.kings || 99)) {
      const c = m.cities.filter(c => Math.hypot(c[1] - x, c[2] - y) < 36).sort((a, b) => Math.hypot(a[1] - x, a[2] - y) - Math.hypot(b[1] - x, b[2] - y))[0]; if (c && far(c[1], c[2], 60)) { x = c[1]; y = c[2]; }
      if (!far(x, y, 44)) { ci++; continue; }
      this.disc(this.addPlayer(nm, 'kingdom', ci++), x, y, R.start.r); taken.push([x, y]);
    }
    // petits seigneurs : de vrais fiefs, tirés au sort s'il y en a trop
    const lords = m.lords.map(l => [this.rnd(), l]).sort((a, b) => a[0] - b[0]); let k = 0;
    for (const [, [nm, x, y]] of lords) { if (k >= o.minors) break; if (!far(x, y, 40)) continue; this.disc(this.addPlayer(nm, 'minor', 0), x, y, R.minor.r); taken.push([x, y]); k++; }
    for (const c of m.cities) { const i = c[2] * this.w + c[1]; if (this.ter[i] >= 2) this.addTown(i, c[0], c[3]); }
    this.capitals();
    this.N = this.players.length; const N = this.N;
    this.rel = new Float32Array(N * N); this.pact = new Int32Array(N * N); this.war = new Int32Array(N * N).fill(-99999); this.adj = new Int32Array(N * N);
    for (let a = 1; a < N; a++) for (let b = 1; b < N; b++) if (a !== b) this.rel[a * N + b] = (this.rnd() * 40 - 20) | 0;
    this.survey(); for (const p of this.players) if (p) this.recalc(p);
  }
  /* Jusqu'où s'étend un petit seigneur : plus ils sont nombreux, plus leurs fiefs sont petits */
  fief() { return this.fiefs = this.fiefs || Math.min(R.minor.max, Math.round(R.minor.part * this.landTotal / Math.max(1, this.players.reduce((n, p) => n + (p && p.kind === 'minor' ? 1 : 0), 0)))); }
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
    const old = this.owner[i]; if (old === id || this.ter[i] < 2) return;
    const f = R.fert[this.ter[i]];
    if (old) { const q = this.players[old]; q.cells--; q.fert -= f; }
    this.owner[i] = id; if (this.onTake) this.onTake(i); this.touch.push(i);
    if (id) { const x = i % this.w, y = (i / this.w) | 0, p = this.players[id]; p.cells++; p.fert += f; for (const b of this.sv ? [p.box, this.sv.box[id]] : [p.box]) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } }
    if (this.N && id) { const N = this.N, A = this.adj; for (const d of this.nb) { const o = this.owner[i + d]; if (o !== id && this.ter[i + d] >= 2) { A[id * N + o]++; A[o * N + id]++; } } }
    if (this.bank[i]) for (const d of this.n8) if (this.riv[i + d]) this.wash(i + d);
    if (this.pokes.length) this.mend(i, id);
    const bi = this.bAt[i]; if (bi >= 0 && this.blds[bi]) this.seize(bi, id, old);
  }
  /* Un fleuve n'appartient à personne ; à l'écran, il prend la couleur d'une de ses rives pour que la frontière suive l'eau */
  wash(r) {
    let o = 0, land = 0; for (const d of this.n8) if (this.ter[r + d] >= 2) { land = 1; if (this.owner[r + d] > o) o = this.owner[r + d]; }
    if (!land) for (const d of this.n8) if (this.riv[r + d] && this.owner[r + d] > o) o = this.owner[r + d];
    if (this.owner[r] !== o) { this.owner[r] = o; if (this.onTake) this.onTake(r, 1); }
  }
  coastal(i) { for (const d of this.nb) if (this.ter[i + d] === 0) return true; return false; }
  /* La rive d'en face, dans la direction d, ou -1 */
  across(i, d) { let j = i + d, k = 0; while (this.riv[j] && k < 6) { j += d; k++; } return k && this.ter[j] >= 2 ? j : -1; }

  /* Recensement : frontières, centres, étendue de chaque royaume. Étalé sur vingt tours pour ne jamais saccader. */
  survey() { this.sv = null; for (let k = 0; k < 20; k++) this.scan(k); }
  scan(k) {
    const { w, h, owner, ter, riv, players } = this, N = this.N || players.length;
    if (!k) this.sv = { A: new Int32Array(N * N), sx: new Float64Array(N), sy: new Float64Array(N), sc: new Float64Array(N), box: players.map(() => [1e9, 1e9, -1, -1]) };
    const S = this.sv; if (!S) return; const { A, sx, sy, sc, box } = S, cost = R.cost;
    for (let y = 1 + ((h - 2) * k / 20 | 0), e = 1 + ((h - 2) * (k + 1) / 20 | 0); y < e; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
      const t = ter[i]; if (t < 2) continue; const a = owner[i], r = owner[i + 1], d = owner[i + w], tr = ter[i + 1], td = ter[i + w];
      if (a) { sx[a] += x; sy[a] += y; sc[a] += cost[t]; if (r !== a || tr < 2 || owner[i - 1] !== a || ter[i - 1] < 2 || x === 1 || x === w - 2) { const b = box[a]; if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; if (y > b[3]) b[3] = y; } } // l'étendue d'un royaume se lit aux deux bouts de chaque ligne
      if (tr >= 2) { if (r !== a) { A[a * N + r]++; A[r * N + a]++; } } else if (riv[i + 1]) { const j = this.across(i, 1), o = j >= 0 ? owner[j] : a; if (o !== a) { A[a * N + o]++; A[o * N + a]++; } }
      if (td >= 2) { if (d !== a) { A[a * N + d]++; A[d * N + a]++; } } else if (riv[i + w]) { const j = this.across(i, w), o = j >= 0 ? owner[j] : a; if (o !== a) { A[a * N + o]++; A[o * N + a]++; } }
    }
    if (k < 19) return; this.sv = null; this.adj = A;
    for (const p of players) if (p) { p.box = box[p.id]; if (p.cells) { p.cx = sx[p.id] / p.cells; p.cy = sy[p.id] / p.cells; p.rough = sc[p.id] / p.cells; } }
  }

  /* ---------- Économie ---------- */
  get season() { return R.seasons[((this.tick / R.season) | 0) % 4]; }
  get year() { return 1180 + ((this.tick / (R.season * 4)) | 0); }
  recalc(p) {
    let g = R.goldBase + p.cells * R.goldLand, cap = 0, n = 0, camp = 0, forge = 0, urb = 0; if (p.kind === 'minor') g *= 0.5;
    for (const b of this.blds) if (b && b.owner === p.id && b.type === 'ville') { n++; urb += b.pop; if (b.ruin) { cap += b.pop * R.capTownPop; continue; } /* une ville en ruine ne donne plus rien */ cap += R.capTown + b.pop * R.capTownPop + b.bld.ferme * R.capFarm; camp += b.bld.camp; forge += b.bld.forge; g += this.townGold(b); }
    p.towns = n; p.urb = urb; { const c = this.blds[p.capital]; if (!c || c.owner !== p.id || c.type !== 'ville') { let best = -1, bp = 0; this.blds.forEach((b, k) => { if (b && b.owner === p.id && b.type === 'ville' && b.pop > bp) { bp = b.pop; best = k; } }); p.capital = best; } } p.cap = R.capBase + R.capLand * Math.pow(Math.max(0, p.fert), R.capExp) + cap;
    p.drill = Math.min(0.45, camp * 0.05); p.steel = Math.min(0.24, forge * 0.04);
    p.gross = g * this.season.gold * this.pace; p.trib = 0;
  }
  growthOf(p) {
    const k = p.kind === 'human' ? 1 : p.kind === 'minor' ? 0.7 : R.diff[this.opt.diff].grow, f = 1 - p.pop / p.cap;
    return f <= 0 ? p.pop * f * 0.03 : (p.pop * R.growth * f + p.cap * R.growthFlat) / (1 + p.pop / R.growthSoft) * this.season.growth * k * this.pace * (1 + (p.drill || 0));
  }

  /* ---------- Relations ---------- */
  r(a, b) { return this.rel[a * this.N + b]; }
  mood(a, b, v) { const k = a * this.N + b; this.rel[k] = Math.max(-100, Math.min(100, this.rel[k] + v)); }
  /* Alliés : même domaine, ou pacte. Une marche est couverte et tenue par les pactes de son suzerain (dip, dans vassaux.js). */
  allied(a, b) { if (!a || !b) return false; if (a === b) return true; const A = this.players[a], B = this.players[b]; if (A.suz === b || B.suz === a || (A.suz && A.suz === B.suz) || this.pact[a * this.N + b] > this.tick) return true; const x = this.dip(a), y = this.dip(b); return (x !== a || y !== b) && this.pact[x * this.N + y] > this.tick; }
  hostile(a, b) { const N = this.N; return !this.allied(a, b) && this.tick - Math.max(this.war[a * N + b], this.war[b * N + a]) < R.hostile; }
  borders(a, b) { return this.adj[a * this.N + b]; }
  /* Tous les habitants d'un royaume : ceux des villes, ceux des campagnes, et les hommes partis à la guerre */
  people(p) { return this.power(p) + (p.urb || 0); }
  power(p) { let t = p.pop; for (const a of this.attacks) if (a.from === p.id) t += a.troops; for (const s of this.ships) if (s.from === p.id) t += s.troops; return t; }
  realm(id) { let c = this.players[id].cells; for (const q of this.players) if (q && q.suz === id) c += q.cells; return c; }
  setPact(a, b) { const N = this.N; this.pact[a * N + b] = this.pact[b * N + a] = this.tick + R.pact; this.attacks = this.attacks.filter(t => { if ((t.from === a && t.to === b) || (t.from === b && t.to === a)) { this.players[t.from].pop += t.troops; return false; } return true; }); this.widen(a, b); this.mood(a, b, 15); this.mood(b, a, 15); this.ev('pacte', { a, b }); }
  /* Réponse d'une IA, toujours accompagnée d'une raison lisible */
  pactAnswer(from, to) {
    const A = this.players[from], B = this.players[to], rel = this.r(to, from), mine = this.power(B), his = this.power(A);
    const G = this.league, union = this.leagued(from, to); if (G && G.id === from && G.ids.includes(to)) return [false, tr('Nous avons juré de vous arrêter.')];
    if (A.traitor > this.tick && !union) return [false, tr('Personne ne se fie à un parjure.')];
    if (this.allied(from, to)) return [false, tr('Nous sommes déjà liés.')];
    let s = rel + (his > mine ? 25 : -12) + (B.trait.loyal - 0.5) * 30; if (union || G && G.ids.includes(to)) s += (union ? 100 : 60) * G.heat; // contre le plus fort, on oublie les vieilles querelles
    if (this.realm(from) > this.landTotal * 0.3) s -= 40;
    for (const t of this.attacks) if (t.to === to && t.from !== from) s += 12;
    if (this.hostile(from, to)) s -= his > mine * 1.5 ? 5 : 35;
    if (s > 0) return [true, tr('Que nos bannières flottent en paix.')];
    if (this.realm(from) > this.landTotal * 0.3) return [false, tr('Votre puissance nous inquiète trop.')];
    if (rel < -30) return [false, tr('Nous n’oublions pas vos offenses. Un présent aiderait.')];
    return [false, tr('Vous ne nous faites pas assez peur.')];
  }

  /* ---------- Guerre ---------- */
  lossPer(from, to, troops, i) {
    const S = this.season, c = i == null ? 1.25 : R.cost[this.ter[i]];
    if (!to) return R.neutralLoss * c * (S.loss > 1 ? 1.15 : 1);
    const D = this.players[to], dens = D.pop / Math.max(1, D.cells);
    return Math.max(R.neutralLoss, dens * c * R.warLoss * S.loss * Math.max(0.65, Math.min(1.8, Math.pow(D.pop / Math.max(1, troops) * 0.6, 0.35))) * (D.traitor > this.tick ? 0.75 : 1) * (1 - (this.players[from].steel || 0)) * (D.suz ? R.liens[D.lien].ward : 1)) * (i == null ? 1 : this.fort(i, to)[0] * (this.cut[i] ? R.poche.loss : 1));
  }
  fort(i, id) { let l = 1, v = 1; const x = i % this.w, y = (i / this.w) | 0; for (const f of this.forts) if (f.owner === id && (f.x - x) ** 2 + (f.y - y) ** 2 < f.r * f.r) { l = Math.max(l, f.l); v = Math.min(v, f.s); } return [l, v]; }
  /* Prévision affichée au joueur avant d'attaquer */
  estimate(from, to, troops) {
    if (!to) return { cells: Math.round(troops / this.lossPer(from, 0, troops)), share: 0 };
    const D = this.players[to]; let t = troops, c = 0, pop = D.pop, cells = D.cells; const keep = [D.pop, D.cells], step = Math.max(1, cells / 60), width = this.breadth(troops) * 2 + 4;
    let fort = 1; for (const f of this.forts) if (f.owner === to) fort += Math.min(0.8, (f.l - 1) * Math.PI * f.r * f.r / Math.max(1, D.cells));
    const T = this.blds.filter(b => b && b.owner === to), walls = n => { let s = 0; for (const b of T) { const W = this.siegeNeed(b), f = W && this.siegePace(n, W.need) * this.heat(b); if (f) s += Math.min(n, W.need) * R.siege.toll * this.pace / R.tps * this.season.loss * W.time / f; } return s / Math.max(1, keep[1]); }; // hommes laissés sous les murs, en moyenne par terre prise
    const hard = (D.rough || 1.2) / 1.25 * Math.min(2, fort), grow = this.growthOf(D);
    for (let k = 0; k < 60 && t > 0 && cells > 0; k++) { D.pop = pop; D.cells = cells; const l = this.lossPer(from, to, t) * hard + walls(t), m = Math.min(step, t / l), speed = this.tempo(to, t) / (D.rough || 1.2); t -= m * l; c += m; pop = Math.max(0, pop - m * pop / Math.max(1, cells) * R.defLoss + grow * m / (width * speed)); cells -= m; if (m < step) break; }
    D.pop = keep[0]; D.cells = keep[1]; return { cells: Math.round(c), share: Math.min(1, c / Math.max(1, D.cells)), left: Math.max(0, Math.round(t)) };
  }
  /* base : le royaume dont les hommes foulent la terre et pour qui ils la prennent ; le leur, ou celui d'un vassal ou d'un suzerain qu'ils aident */
  canAttack(from, to, base = from) { const P = this.players[from]; if (!P.alive || to === from) return 'own'; if (to && this.allied(from, to)) return 'ally'; if (this.truce(from, to)) return 'truce'; if (this.leash(from, to)) return 'lien'; if (!this.reach(base, to)) return 'far'; return null; }
  truce(a, b) { return this.tick < R.truce && !!b && this.players[a].kind !== 'minor' && this.players[b].kind !== 'minor'; }
  reach(from, to) { return this.borders(from, to) > 0; }
  /* Largeur du front (demi-largeur, en cases) et vitesse d'avance d'une offensive */
  breadth(troops) { return Math.max(4, Math.min(36, 2.5 + 0.36 * Math.sqrt(troops))); }
  /* Une flèche courte donne un front large, une flèche longue un front étroit : les hommes couvrent ce qu'on leur dessine */
  girth(from, to, troops, len) { const b = this.breadth(troops); return len ? Math.max(b * 0.75, Math.min(b * (to ? 1.6 : 2.1), troops / this.lossPer(from, to, troops) / (2.2 * Math.max(6, len)))) : b; }
  /* Longueur de flèche qui occupe juste ces hommes, pour un front de belle proportion */
  stretch(from, to, troops) { const A = this.estimate(from, to, troops).cells; return Math.max(8, Math.min(420, Math.max(Math.sqrt(A * 1.25), A / ((to ? 3.4 : 4.4) * this.breadth(troops))))); }
  tempo(to, troops) { const S = this.season; if (!to) return R.neutralSpeed * (S.speed < 1 ? 0.8 : 1) * this.pace; const D = this.players[to]; return R.warSpeed * Math.max(0.45, Math.min(1.9, Math.sqrt(troops / Math.max(1, D.pop * 0.5)))) * S.speed * this.pace; }
  /* Lancer une offensive. « way » est la flèche : une suite de points [x, y] que les hommes suivent. Sans flèche, on avance sur toute la frontière. */
  attack(from, to, troops, way, base = from) {
    const P = this.players[from]; troops = Math.min(troops | 0, P.pop | 0); if (troops < 10 || this.canAttack(from, to, base)) return null;
    const N = this.N; let a;
    if (way) { const w = this.trace(base, to, way); if (!w) return null; a = { path: w.path, len: w.len, via: w.via, xr: w.xr }; }
    else if ((a = this.attacks.find(t => t.from === from && t.to === to && t.base === base && !t.path && !t.cut))) { P.pop -= troops; a.troops += troops; a.sent += troops; return a; }
    a = Object.assign({ id: this.aid++, from, base, to, troops, sent: troops, path: null, len: 0, via: 0, xr: [] }, a, { hw: this.girth(from, to, troops, a && a.len), clock: 0, heap: new Heap(), ford: [], won: 0, u: 0, cx: 0, cy: 0, t0: this.tick });
    this.seed_(a); if (!a.heap.size) return null;
    if (this.pokes.length) { troops = a.troops = a.sent = this.sortie(a, troops); if (!troops) return null; } P.pop -= troops;
    if (to) {
      const fresh = !this.hostile(from, to); this.arm(from, to);
      if (fresh) { this.quarrel(from, to); this.comb(from); this.comb(to); this.mood(to, from, -45); this.ev('guerre', { a: from, b: to }); for (const q of this.players) if (q && q.alive && q.id !== from && this.allied(q.id, to)) this.mood(q.id, from, -20); } else this.mood(to, from, -4);
    }
    this.attacks.push(a); return a;
  }
  /* Terres qu'une offensive peut prendre : celles de la cible, et les terres libres que traverse la flèche */
  prey(a, o) { return o === a.to || (a.via && !o); }
  /* La flèche part de l'endroit où elle quitte nos terres, et l'on n'en garde que le tracé utile */
  trace(from, to, pts) {
    const { w, h, owner, ter } = this, P = []; let last = null;
    for (const [x, y] of pts) { const q = [Math.max(1, Math.min(w - 2, x)), Math.max(1, Math.min(h - 2, y))]; if (last) { const n = Math.ceil(Math.hypot(q[0] - last[0], q[1] - last[1]) / 1); for (let k = 1; k <= n; k++) P.push([last[0] + (q[0] - last[0]) * k / n, last[1] + (q[1] - last[1]) * k / n]); } else P.push(q); last = q; }
    const own = q => { const i = (q[1] | 0) * w + (q[0] | 0); return ter[i] >= 2 ? owner[i] : -1; }; let s = -1;
    for (let k = 0, mine = -1; k < P.length; k++) { const o = own(P[k]); if (o === from) mine = k; else if (mine >= 0 && (o === to || !o)) { s = mine; break; } else if (o > 0 || !this.riv[(P[k][1] | 0) * w + (P[k][0] | 0)]) mine = -1; /* la terre d'un tiers ou la mer coupe la route */ }
    if (s < 0) { // la flèche ne part pas de chez nous : on la relie au point de frontière le plus proche de son départ
      const q = P.find(q => own(q) === to) || P[0], f = this.front(from, to, q[0], q[1]); if (!f) return null; const k = P.indexOf(q), n = Math.ceil(Math.hypot(q[0] - f[0], q[1] - f[1])), H = []; for (let j = 0; j < n; j++) H.push([f[0] + (q[0] - f[0]) * j / n, f[1] + (q[1] - f[1]) * j / n]); P.splice(0, k, ...H); s = 0;
    }
    const T = P.slice(s, s + 700), K = Math.max(1, Math.ceil(T.length / 36)), path = [], xr = []; let len = 0, via = to ? 0 : 1; T.forEach((q, k) => { if (!own(q)) via = 1; const i = (q[1] | 0) * w + (q[0] | 0), e = xr[xr.length - 1]; if (this.riv[i] || this.riv[i + 1] && this.riv[i + w] || this.riv[i - 1] && this.riv[i - w]) { if (!e || Math.hypot(e[0] - q[0], e[1] - q[1]) > 3) xr.push([q[0], q[1]]); } if (k % K === 0 || k === T.length - 1) path.push([q[0], q[1], 0]); });
    if (path.length < 2) path.push([path[0][0] + 0.5, path[0][1] + 0.5, 0]); for (let k = 1; k < path.length; k++) { len += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); path[k][2] = len; }
    return { path, len, via, xr };
  }
  /* Case de notre frontière avec « to » la plus proche d'un point (la rive d'en face compte). home : hors des poches coupées */
  front(from, to, px, py, home) {
    const { w, owner, ter } = this, b = this.players[from].box; let bd = 1e12, r = null;
    for (let y = Math.max(1, b[1]); y <= b[3]; y++) { const dy = (y - py) * (y - py); if (dy >= bd) continue; for (let x = Math.max(1, b[0]); x <= b[2]; x++) { const i = y * w + x; if (owner[i] !== from || ter[i] < 2 || home && this.cut[i]) continue; const q = (x - px) * (x - px) + dy; if (q >= bd) continue; for (const d of this.nb) { const j = ter[i + d] >= 2 ? i + d : this.riv[i + d] ? this.across(i, d) : -1; if (j >= 0 && owner[j] === to) { bd = q; r = [x + 0.5, y + 0.5]; break; } } } }
    return r;
  }
  /* Où se trouve une case par rapport à la flèche : écart latéral, et chemin parcouru (dans this.mu) */
  off(a, x, y) {
    const P = a.path; let bd = 1e12, u = 0; for (let k = 1; k < P.length; k++) { const p = P[k - 1], q = P[k], vx = q[0] - p[0], vy = q[1] - p[1], L = vx * vx + vy * vy || 1e-6, t = Math.max(0, Math.min(1, ((x - p[0]) * vx + (y - p[1]) * vy) / L)), dx = x - p[0] - vx * t, dy = y - p[1] - vy * t, d = dx * dx + dy * dy; if (d < bd) { bd = d; u = p[2] + (q[2] - p[2]) * t; } }
    this.mu = u; return Math.sqrt(bd);
  }
  /* Depuis une case tenue, préparer la prise des cases voisines. La clé du tas est l'heure d'arrivée des hommes. */
  spread(a, i, t) {
    const { w, owner, ter, riv, mark } = this;
    for (const d of this.nb) {
      let j = i + d, k = 1, v = 1;
      if (ter[j] < 2) { if (riv[j]) this.wade(a, i, d, t); continue; } if (!this.prey(a, owner[j]) || mark[j] === a.id) continue; mark[j] = a.id; if (this.open(j)) { a.heap.push(t + 0.1 + this.rnd() * 0.15, j); continue; }
      if (a.path) { const o = this.off(a, j % w + 0.5, ((j / w) | 0) + 0.5) - a.hw * this.sway(a); if (o > 0) k = Math.min(60, 1.6 * Math.exp(o * 0.3)); else if (a.pc) v = this.fonce(a, o + a.hw * this.sway(a)); }
      let own = 0; for (const e of this.nb) if (owner[j + e] === a.base) own++;
      const F = owner[j] ? this.fort(j, owner[j])[1] : 1; if (F < 1) v = 1; // un fort arrête une percée
      a.heap.push(t + R.cost[ter[j]] * k * (0.62 + this.rnd() * 0.76) * (own > 1 ? 0.72 : 1) / (F / (owner[j] && this.cut[j] ? R.poche.speed : 1) * v), j);
    }
  }
  /* Le front n'est jamais tiré au cordeau : il s'élargit et se resserre le long de la flèche */
  sway(a) { const u = this.mu, k = a.id * 2.399; return 0.92 + 0.2 * Math.sin(u * 0.11 + k) + 0.13 * Math.sin(u * 0.27 + k * 1.7); }
  /* Franchir un fleuve : par un pont, ou en radeaux si la flèche passe l'eau à cet endroit */
  wade(a, i, d, t) {
    const j = this.across(i, d); if (j < 0 || !this.prey(a, this.owner[j])) return; const x = j % this.w, y = (j / this.w) | 0; let bridge = 0; for (let r = i + d; this.riv[r]; r += d) if (this.brg[r]) bridge = 1;
    if (!bridge) { const r = Math.max(4, a.hw * 0.5); if (!a.xr.some(q => Math.hypot(q[0] - x, q[1] - y) < r)) return; this.off(a, x + 0.5, y + 0.5); const u = this.mu; this.off(a, i % this.w + 0.5, ((i / this.w) | 0) + 0.5); if (this.mu > u + 1.5) return; }
    if (a.ford.some(f => f.b === !!bridge && Math.hypot(f.x - x, f.y - y) < (bridge ? 3 : 9))) return;
    const T = bridge ? R.ford.bridge : R.ford.time * this.tempo(a.to, a.troops); a.ford.push({ i, j, x, y, b: !!bridge, t0: t, t1: t + T }); a.heap.push(t + T, j);
  }
  seed_(a, all) {
    const P = this.players[a.base], { w, h, owner, ter, riv, cut, nb } = this, base = a.base, to = a.to, via = a.via; let b = P.box, sx = 0, sy = 0, c = 0; const s = a.path && a.path[0], r = a.hw + 2;
    if (all) this.mark.fill(0); if (s && !all) b = [Math.max(b[0], s[0] - r | 0), Math.max(b[1], s[1] - r | 0), Math.min(b[2], s[0] + r | 0), Math.min(b[3], s[1] + r | 0)];
    // une flèche ne regarde que ses abords : inutile de parcourir tout le royaume
    if (s && all) { const m = a.hw + 6; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (const q of a.path) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } b = [Math.max(b[0], Math.floor(x0 - m)), Math.max(b[1], Math.floor(y0 - m)), Math.min(b[2], Math.ceil(x1 + m)), Math.min(b[3], Math.ceil(y1 + m))]; }
    const [n0, n1, n2, n3] = nb, X0 = Math.max(1, b[0]), X1 = Math.min(w - 2, b[2]), libre = !a.path && !a.cut, bord = j => { const o = owner[j]; return ter[j] >= 2 ? o === to || via && !o : riv[j]; };
    for (let y = Math.max(1, b[1]), Y1 = Math.min(h - 2, b[3]); y <= Y1; y++) for (let x = X0, i = y * w + X0; x <= X1; x++, i++) {
      if (owner[i] !== base || ter[i] < 2 || (libre && cut[i]) || !(bord(i + n0) || bord(i + n1) || bord(i + n2) || bord(i + n3))) continue;
      if (s && (all ? this.off(a, x + 0.5, y + 0.5) > a.hw + 4 : Math.hypot(x + 0.5 - s[0], y + 0.5 - s[1]) > r)) continue;
      const n = a.heap.size; this.spread(a, i, a.clock); if (a.heap.size > n) { sx += x; sy += y; c++; }
    }
    if (c && !all) { if (s) { a.cx = s[0]; a.cy = s[1]; } else { sx /= c; sy /= c; let bd = 1e9; for (const j of a.heap.v) { const x = j % w, y = (j / w) | 0, q = (x - sx) ** 2 + (y - sy) ** 2; if (q < bd) { bd = q; a.cx = x; a.cy = y; } } } }
  }
  stepAttack(a) {
    const P = this.players[a.from], { owner, ter, nb, w } = this; let D = null, L = this.tempo(a.to, a.troops); if (a.troops < 1) return false; const held = this.besieges(a);
    if (a.to) { D = this.players[a.to]; if (!D.alive || this.allied(a.from, a.to)) { P.pop += a.troops; return false; } this.arm(a.from, a.to); }
    if (!a.path) L *= Math.max(0.3, Math.min(1, a.troops / Math.max(1, a.heap.size * 0.8))); // sans flèche, les hommes s'étirent sur toute la frontière
    if (a.cut) L *= 0.7; if (held) { a.tm = this.tick; if (a.end) { a.end = this.tick; return true; } } // la flèche est finie, mais le siège continue
    a.allure = L; this.enfonce(a, held); a.clock += L / R.tps;
    // la flèche est parcourue : on élargit un peu, puis les hommes qui restent rentrent
    if (a.path && a.u >= a.len - 2.5) { if (!a.end) a.end = this.tick; else if (this.tick - a.end > 220 / this.pace && !a.ford.some(f => f.t1 > a.clock)) { P.pop += a.troops; return false; } }
    // plus de passage devant la flèche (mer, alliés, terres prises par un autre) : on ne reste pas planté là
    if (a.path && !a.end) { if (a.tm == null || a.u > a.um + 0.5) { a.um = a.u; a.tm = this.tick; } else if (this.tick - a.tm > 180 / this.pace && !a.ford.some(f => f.t1 > a.clock)) { P.pop += a.troops; this.ev('halte', { a: a.from, b: a.to, n: a.troops, x: a.cx, y: a.cy, k: a.hold && a.hold.size ? [...a.hold.keys()][0] : -1 }); /* k : la ville qui a tenu bon */ return false; } }
    for (let n = 0; n < 700; n++) {
      if (!a.heap.size) { if (this.besieges(a)) return true; a.dry = (a.dry || 0) + 1; if (a.dry < 3) { this.seed_(a, 1); if (a.heap.size) return true; } P.pop += a.troops; return false; }
      if (a.heap.k[0] > a.clock) break;
      const t = a.heap.k[0], i = a.heap.pop(); this.mark[i] = 0; const o = owner[i]; if (!this.prey(a, o)) continue;
      let ok = false; for (const d of nb) if (owner[i + d] === a.base && ter[i + d] >= 2) ok = true; const f = ok || !a.ford.length ? null : a.ford.find(f => f.j === i); if (!ok && (!f || owner[f.i] !== a.base)) continue; if (this.core[i] >= 0 && this.stands(a, i, o)) continue;
      let loss = this.lossPer(a.from, o, a.troops, i) * (a.cut ? 1.25 : 1) * (this.open(i) ? 0.3 : 1) * (a.pc ? 1 - R.percee.loss * a.pc : 1); if (f && !f.b) { f.done = this.tick; loss += Math.min(a.troops * 0.5, 3 + a.troops * R.ford.loss * (o ? 1.6 : 1)); }
      if (a.troops < loss) { P.lost += a.troops; this.toll(a.from, o, 'f', a.troops); a.troops = 0; return false; }
      a.troops -= loss; P.lost += loss; this.toll(a.from, o, 'f', loss);
      if (o) { const E = this.players[o], dl = Math.min(E.pop, E.pop / Math.max(1, E.cells) * R.defLoss); E.pop -= dl; E.lost += dl; P.slain += dl; E.slain += loss; this.toll(o, a.from, 'f', dl); this.won(a.base, o, a.from); }
      this.take(i, a.base); a.won++; a.dry = 0;
      const x = i % w, y = (i / w) | 0; if (a.path) { const e = this.off(a, x + 0.5, y + 0.5); if (e < a.hw && this.mu > a.u) a.u = this.mu; if (e < a.hw && this.mu > a.u - 8) { a.cx += (x - a.cx) * 0.06; a.cy += (y - a.cy) * 0.06; } } else { a.cx += (x - a.cx) * 0.02; a.cy += (y - a.cy) * 0.02; }
      this.spread(a, i, Math.max(t, a.clock - 1));
      if (o && !this.players[o].cells) { this.fall(this.players[o], P); if (o === a.to) { P.pop += a.troops; return false; } }
    }
    return true;
  }
  /* Deux offensives qui se rencontrent se battent en rase campagne */
  /* Une offensive sans flèche tient toute la frontière commune */
  reachOf(a) { return a.path ? a.hw : Math.max(a.hw, this.borders(a.base, a.to) * 0.35); }
  clash() {
    const L = this.attacks; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (!a.to || !b.to || (a.to !== b.from && a.to !== b.base) || (b.to !== a.from && b.to !== a.base)) continue; const d = Math.hypot(a.cx - b.cx, a.cy - b.cy); if (d > 10 + (this.reachOf(a) + this.reachOf(b)) * 0.7) continue; const m = Math.min(a.troops, b.troops, 4 + Math.min(a.troops, b.troops) * 0.09), A = this.players[a.from], B = this.players[b.from]; a.troops -= m; b.troops -= m; A.lost += m; B.lost += m; A.slain += m; B.slain += m; this.toll(a.from, b.from, 'f', m); this.toll(b.from, a.from, 'f', m); a.melee = b.melee = this.tick; }
  }
  fall(D, by) {
    if (!D.alive) return; const s = D.suz; D.alive = false; this.unbind(D.id); if (by) { by.gold += D.gold * 0.6 + 100; by.kills++; } D.gold = 0; D.pop = 0; D.rank = this.players.filter(p => p && p.alive && p.kind !== 'minor').length + 1;
    for (const q of this.players) if (q && q.suz === D.id) this.unbind(q.id);
    this.attacks = this.attacks.filter(t => { if (t.to === D.id && t.from !== (by && by.id)) { this.players[t.from].pop += t.troops; return false; } return t.from !== D.id; }); this.ships = this.ships.filter(s => s.from !== D.id);
    this.ev('chute', { a: by ? by.id : 0, b: D.id, s });
  }

  /* ---------- Mer ---------- */
  bfs(starts, goal) {
    const { w, n, ter } = this; if (!this.prev) { this.prev = new Int32Array(n); this.q = new Int32Array(n); } const P = this.prev.fill(-2), Q = this.q; let h = 0, t = 0;
    for (const s of starts) { P[s] = -1; Q[t++] = s; }
    const D8 = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1];
    while (h < t) { const i = Q[h++]; if (goal(i)) { const path = []; let j = i; while (j >= 0) { path.push(j); j = P[j]; } return path; } const x = i % w; for (const d of D8) { const j = i + d; if (j < 0 || j >= n || P[j] !== -2 || ter[j] !== 0) continue; const X = j % w; if (X - x > 1 || x - X > 1) continue; P[j] = i; Q[t++] = j; } }
    return null;
  }
  /* La même recherche, d'une case à une autre, étalée sur plusieurs tours : certaines mers ont plus d'un million de cases, et tout chercher d'un trait figerait un petit téléphone.
     Un octet par case : 0 terre, 1 mer, 2 départ, 3 à 10 d'où l'on vient. Même chemin que bfs. */
  sonde(de, but) {
    if (!this.eaux) { this.eaux = new Uint8Array(this.n); for (let i = 0; i < this.n; i++) if (this.ter[i] === 0) this.eaux[i] = 1; }
    const C = this.eaux.slice(); C[de] = 2; return { C, A: [de], B: [], h: 0, but };
  }
  /* Rend le chemin, null s'il n'y en a pas, ou undefined s'il faut continuer plus tard */
  vogue(S, cases) {
    const { w, n } = this, { C, but } = S, D = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1], X = [1, -1, 0, 0, 1, -1, 1, -1]; let { A, B, h } = S;
    while (C[but] < 2 && cases-- > 0) {
      if (h === A.length) { if (!B.length) return null; const t = A; A = B; B = t; B.length = h = 0; }
      const i = A[h++], x = i % w, bord = x === 0 || x === w - 1 || i < w || i >= n - w;
      for (let k = 0; k < 8; k++) { const j = i + D[k]; if (C[j] !== 1 || bord && (j < 0 || j >= n || x + X[k] < 0 || x + X[k] >= w)) continue; C[j] = k + 3; B.push(j); }
    }
    if (C[but] < 2) { S.A = A; S.B = B; S.h = h; return undefined; }
    const path = [but]; for (let j = but; C[j] !== 2;) { j -= D[C[j] - 3]; path.push(j); } return path;
  }
  shore(cx, cy, ok, rad = 60) { let best = null, bd = 1e9; for (let y = Math.max(1, cy - rad); y < Math.min(this.h - 1, cy + rad); y++) for (let x = Math.max(1, cx - rad); x < Math.min(this.w - 1, cx + rad); x++) { const i = y * this.w + x, d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bd && this.ter[i] >= 2 && ok(this.owner[i], i) && this.coastal(i)) { bd = d; best = i; } } return best; }
  /* Un rivage où débarquer : celui d'un autre, ou le nôtre s'il est coupé du royaume */
  landable(from, o, i) { return o === from ? !!this.cut[i] : !this.allied(from, o); }
  /* Route d'une flotte vers un rivage : notre rivage le plus proche, hors des poches coupées, sert de départ */
  fleetRoute(from, cx, cy) {
    const i = this.shore(cx, cy, (o, k) => this.landable(from, o, k), 50); if (i == null) return null;
    const st = this.nb.map(d => i + d).filter(j => this.ter[j] === 0);
    const path = this.bfs(st, j => { for (const d of this.nb) { const k = j + d; if (k >= 0 && k < this.n && this.owner[k] === from && !this.cut[k]) return true; } return false; });
    return path && { land: i, path, to: this.owner[i] };
  }
  hasPort(p) { return this.blds.some(b => b && b.type === 'ville' && b.owner === p && b.bld.port && !b.ruin); }
  fleet(from, cx, cy, troops, route) {
    const P = this.players[from]; route = route || this.fleetRoute(from, cx, cy); if (!route) return 'route'; const but = this.owner[route.land]; if (but !== from) { if (this.truce(from, but)) return 'treve'; if (this.leash(from, but)) return 'lien'; }
    const port = this.hasPort(from); if (!port && P.gold < R.fleetGold) return 'or'; troops = Math.min(troops | 0, P.pop | 0); if (troops < 50) return 'troupes';
    if (!port) P.gold -= R.fleetGold; P.pop -= troops; this.ships.push({ id: this.aid++, from, troops, path: route.path, land: route.land, way: route.way, p: 0, v: (port ? 0.8 : 0.5) * Math.sqrt(this.pace) });
    if (route.to && route.to !== from) { const f = !this.hostile(from, route.to); this.arm(from, route.to); if (f) { this.quarrel(from, route.to); this.comb(from); this.comb(route.to); this.mood(route.to, from, -30); this.ev('flotte', { a: from, b: route.to }); } }
    return null;
  }
  ashore(s, i, o) { this.beach(s.from, i, s.path); this.ev('pied', { a: s.from, b: o === s.from ? 0 : o, i, n: Math.round(s.troops) }); }
  landShip(s) {
    const P = this.players[s.from], o = this.owner[s.land]; if (!P.alive) return;
    if (o === s.from || this.allied(s.from, o)) { P.pop += s.troops; if (o === s.from && this.cut[s.land]) this.ashore(s, s.land, o); return; }
    const cx = s.land % this.w, cy = (s.land / this.w) | 0; let t = s.troops * (1 - R.ford.loss * (o ? 1.6 : 1)); let near = 0; for (let y = cy - 4; y <= cy + 4 && !near; y++) for (let x = cx - 4; x <= cx + 4; x++) { const i = y * this.w + x; if ((x - cx) ** 2 + (y - cy) ** 2 <= 18 && this.ter[i] >= 2 && this.owner[i] === o && !this.stands(null, i, o)) { near = 1; break; } } // sous les murs d'un port, on prend pied au bord de l'eau
    for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) { if ((x - cx) ** 2 + (y - cy) ** 2 > 18) continue; const i = y * this.w + x; if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1 || this.ter[i] < 2 || this.owner[i] !== o) continue; if (this.stands(null, i, o) && (near || (x - cx) ** 2 + (y - cy) ** 2 > 3 || this.bAt[i] >= 0)) continue; const l = this.lossPer(s.from, o, t, i); if (t < l) continue; t -= l; P.lost += l; if (o) { const D = this.players[o], x = Math.min(D.pop, l * 0.5); D.pop -= x; D.lost += x; P.slain += x; D.slain += l; this.toll(s.from, o, 'f', l); this.toll(o, s.from, 'f', x); this.won(s.from, o, s.from); } this.take(i, s.from); }
    let pied = -1, pd = 1e9; for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) { const i = y * this.w + x, d = (x - cx) ** 2 + (y - cy) ** 2; if (x > 0 && y > 0 && x < this.w - 1 && y < this.h - 1 && d < pd && this.owner[i] === s.from && this.ter[i] >= 2 && this.coastal(i)) { pd = d; pied = i; } } if (pied >= 0) this.ashore(s, pied, o);
    if (o && !this.players[o].cells) this.fall(this.players[o], P);
    if (t < 10) return; P.pop += t; this.adj[s.from * this.N + o] = Math.max(1, this.adj[s.from * this.N + o]); const s2 = s.path[Math.max(0, s.path.length - 14)], vx = cx - s2 % this.w, vy = cy - ((s2 / this.w) | 0), l = Math.hypot(vx, vy) || 1; this.attack(s.from, o, t, s.way && s.way.length > 1 ? s.way : [[cx + 0.5, cy + 0.5], [cx + vx / l * 34, cy + vy / l * 34]]);
  }

  /* ---------- Ordres (joueur et IA passent par ici) ---------- */
  offerPact(from, to) { const B = this.players[to]; if (this.allied(from, to)) return [false, tr('Vous êtes déjà liés.')]; if (this.dip(from) !== from) return [false, tr('Une marche n’a d’autre paix que celle de son suzerain.')]; if (this.dip(to) !== to) return [false, tr`Nous n’avons d’autre paix que celle de ${nom(this.players[B.suz].name)}, notre suzerain. Voyez avec lui.`]; if (B.kind === 'human') { if (!this.events.some(e => e.type === 'offre' && e.a === from)) this.ev('offre', { a: from, b: to }); return [false, '']; } if (B.kind === 'minor' && !this.hostile(from, to) && this.r(to, from) > -30) { this.setPact(from, to); return [true, tr('Un petit seigneur ne refuse pas la paix.')]; } const r = this.pactAnswer(from, to); if (r[0]) this.setPact(from, to); else this.mood(to, from, -2); return r; }
  breakPact(from, to) { const N = this.N, P = this.players[from]; if (this.pact[from * N + to] > this.tick) { this.pact[from * N + to] = this.pact[to * N + from] = 0; P.traitor = this.tick + R.traitor; this.mood(to, from, -60); for (const q of this.players) if (q && q.alive && q.id !== from) this.mood(q.id, from, -18); this.ev('parjure', { a: from, b: to }); } }
  gift(from, to, g) { const P = this.players[from]; if (P.gold < g) return false; P.gold -= g; this.players[to].gold += g; this.mood(to, from, Math.min(45, 10 + g / 12)); return true; }
  retreat(id, aid) { this.attacks = this.attacks.filter(a => { if (a.id === aid && a.from === id) { const x = a.troops * (a.cut ? 0.6 : 0.15), P = this.players[id]; P.pop += a.troops - x; if (a.to) { P.lost += x; this.toll(id, a.to, 'h', x); } return false; } return true; }); }
  ev(type, o) { this.events.push(Object.assign({ type, t: this.tick }, o)); if (this.events.length > 400) this.events.splice(0, 200); }

  /* ---------- Un tour ---------- */
  step() {
    if (this.over) return; this.tick++; const T = this.tick, ps = this.players;
    if (T === R.truce) this.ev('treve', {});
    if (T % R.season === 0) this.ev('saison', { s: this.season.key });
    this.scan(T % 20); if (T % 10 === 1) { this.townTick(); for (const p of ps) if (p && p.alive) this.recalc(p); this.tributes(); for (const p of ps) if (p) p.inc = p.gross + p.trib; }
    for (const p of ps) if (p && p.alive && !p.waiting) { p.pop = Math.max(0, p.pop + this.growthOf(p) / R.tps); p.gold += (p.inc || 0) / R.tps; }
    if (this.attacks.length) { const l = this.attacks, keep = []; for (const a of l) if (this.attacks.includes(a) && this.stepAttack(a)) keep.push(a); const live = new Set(this.attacks); this.attacks = keep.filter(a => live.has(a) && ps[a.from].alive).concat(this.attacks.filter(a => !l.includes(a))); }
    for (const s of this.ships) s.p += s.v; const arr = this.ships.filter(s => s.p >= s.path.length - 1); if (arr.length) { this.ships = this.ships.filter(s => s.p < s.path.length - 1); for (const s of arr) this.landShip(s); }
    this.pilote(); for (const s of this.traders) s.p += s.v; if (T % 5 === 0) { this.traders = this.traders.filter(s => s.p < s.path.length - 1 || this.berth(s)); this.trade(); }
    this.caravans(); this.roadworks(); if (T % 5 === 2 && this.attacks.length > 1) this.clash();
    if (T % 10 === 4) this.oaths();
    if (T % 5 === 3) this.sieges(); this.pockets(); if (T % 10 === 6) this.armistice();
    if (T % 100 === 3) this.politics();
    for (const p of ps) if (p && p.alive && p.kind !== 'human' && T >= p.think) root.FeodalisAI.think(this, p);
    if (T % 20 === 0) this.check();
  }
  politics() {
    const N = this.N; for (let k = 0; k < N * N; k++) if (this.rel[k]) this.rel[k] *= 0.985;
    this.bonds();
  }
  check() {
    for (const p of this.players) if (p && p.cells > (p.peak || 0)) p.peak = p.cells;
    for (const p of this.players) if (p && p.alive && !p.waiting && !p.cells) this.fall(p, null); this.crumbs();
    const h = this.players[1]; if (h && h.kind === 'human' && !h.waiting && !h.alive && !this.lostShown) { this.lostShown = true; this.ev('defaite', {}); }
    this.reigns(); this.audit();
  }

  /* Un monde déjà avancé, pour le décor du menu et les essais : chaque royaume grandit de quelques lieues */
  bloom(rounds) {
    let F = []; for (let i = 0; i < this.n; i++) if (this.owner[i] && this.ter[i] >= 2) F.push(i);
    for (let r = 0; r < rounds && F.length; r++) { const G = []; for (const i of F) { let left = false; const o = this.owner[i]; for (const d of this.nb) { const j = this.ter[i + d] >= 2 ? i + d : this.riv[i + d] ? this.across(i, d) : -1; if (j < 0 || this.owner[j]) continue; if (this.rnd() < 0.62 / R.cost[this.ter[j]] && this.players[o].cells < (this.players[o].kind === 'minor' ? this.fief() * 0.83 : 1e9)) { this.take(j, o); G.push(j); } else left = true; } if (left) G.push(i); } F = G; }
    this.touch = []; this.survey(); this.tick += rounds * 60; for (const b of this.blds) if (b && b.owner) { b.pros = 60; b.pop = this.townCap(b) * (0.5 + this.rnd() * 0.4); b.next += rounds * 60; }
    for (const p of this.players) if (p) { this.recalc(p); p.pop = p.cap * 0.6; p.gold = 400; p.think = this.tick + this.rnd() * 60 | 0; } this.touch = [];
  }

  /* ---------- Sauvegarde ---------- */
  save() {
    const rle = []; let c = this.owner[0], n = 0; for (let i = 0; i < this.n; i++) if (this.owner[i] === c) n++; else { rle.push(c, n); c = this.owner[i]; n = 1; } rle.push(c, n);
    return { v: 3, key: this.map.key, opt: this.opt, seed: this.seed, tick: this.tick, aid: this.aid, players: this.players, rel: Array.from(this.rel, Math.round), pact: Array.from(this.pact), war: Array.from(this.war), blds: this.blds, owner: rle, lostShown: this.lostShown,
      attacks: this.attacks.map(a => ({ from: a.from, base: a.base, to: a.to, troops: a.troops, sent: a.sent, path: a.path, len: a.len, via: a.via, xr: a.xr, hw: a.hw, u: a.u, pc: a.pc, dit: a.dit, end: a.end, cx: a.cx, cy: a.cy, won: a.won, t0: a.t0, sv: a.sv, cut: a.cut, tau: a.tau })), pokes: this.pokes.map(({ cells, ...q }) => q), feuds: [...this.feuds.values()], ...this.stow(), reign: this.reign, crowned: this.crowned, league: this.league, past: this.past, heads: this.heads, perdus: this.perdus, ships: this.ships, roads: this.roads, caras: this.caras, usedNames: this.usedNames };
  }
  static load(map, s) {
    const g = new Game(map, s.opt); g.seed = s.seed; g.tick = s.tick; g.aid = s.aid; g.players = s.players; g.N = s.players.length; for (const p of g.players) if (p && p.suz) { p.lien = p.lien || 'tribut'; p.lienT = p.lienT || p.since || 0; } // anciennes parties : tout vassal était tributaire
    let i = 0; for (let k = 0; k < s.owner.length; k += 2) { g.owner.fill(s.owner[k], i, i + s.owner[k + 1]); i += s.owner[k + 1]; }
    g.rel = Float32Array.from(s.rel); g.pact = Int32Array.from(s.pact); g.war = Int32Array.from(s.war); g.blds = s.blds; g.bAt.fill(-1); g.blds.forEach((b, k) => { if (b) g.bAt[b.i] = k; });
    g.lostShown = s.lostShown; g.events = []; g.ships = s.ships; g.roads = s.roads; g.caras = s.caras; g.usedNames = s.usedNames; g.traders = []; g.survey(); g.listBridges(); g.touch = []; g.listForts(); g.heads = s.heads || []; g.perdus = s.perdus || []; g.recut(s.pokes); for (const w of s.feuds || []) g.feuds.set(g.pair(w.a, w.b), w); g.unstow(s); g.reign = s.reign || null; g.crowned = s.crowned || null; g.league = s.league || null; g.past = s.past || g.past; for (const p of g.players) if (p && p.alive) { const inc = p.inc; g.recalc(p); p.inc = inc; }
    for (const b of g.blds) if (b && b.type === 'ville' && b.owner && b.why) b.why = g.whys(b);
    g.attacks = []; for (const a of s.attacks) { const t = Object.assign({ id: g.aid++, heap: new Heap(), clock: 0, ford: [], base: a.from }, a); g.seed_(t, 1); if (t.heap.size) g.attacks.push(t); else g.players[a.from].pop += a.troops; }
    return g;
  }
}

async function decodeMap(m) {
  if (m.terrain) return m; const bin = typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(m.cells, 'base64')) : Uint8Array.from(atob(m.cells), c => c.charCodeAt(0));
  m.terrain = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); return m;
}
root.Feodalis = { Game, R, Heap, decodeMap };
})(typeof self !== 'undefined' ? self : globalThis);
