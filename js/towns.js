/* Féodalis — villes, forteresses, routes et caravanes.
   Une ville est un être vivant : des habitants, une prospérité, des bâtiments, des routes. Tout le reste en découle. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype, { tr, plur, num } = root.FeodalisLangue;

R.town = { cost: 400, step: 0.45, gap: 46, start: 90,
  tiers: [[0, tr('Hameau')], [700, tr('Village')], [2000, tr('Bourg')], [5000, tr('Ville##taille')], [10000, tr('Cité')]] };
R.fortress = { cost: 350, step: 0.45, gap: 24, time: [240, 380, 560], names: [tr('Motte castrale'), tr('Donjon de pierre'), tr('Château fort')] };
/* tier : taille de ville requise pour chaque niveau. time : durée du chantier, en tours */
R.works = {
  ferme:     { name: tr('Ferme'),               lv: [tr('Champs'), tr('Ferme'), tr('Domaine et moulin')],        cost: 200, tier: [0, 1, 2], time: 230,  tip: tr('Nourrit la ville : elle grandit plus et plus vite.'), fx: l => tr`+${1500 * l} habitants possibles, +${R.capFarm * l} dans la campagne` },
  marche:    { name: tr('Marché'),              lv: [tr('Étals'), tr('Place du marché'), tr('Halles')],          cost: 300, tier: [0, 1, 3], time: 300,  tip: tr('Envoie davantage de caravanes, et attire de nouveaux habitants.'), fx: l => tr`+${num(0.5 * l, 1)} or/s, caravanes +${60 * l} %, prospérité +${8 * l}` },
  camp:      { name: tr('Camp d’entraînement'), lv: [tr('Champ de tir'), tr('Camp'), tr('Caserne')],             cost: 350, tier: [1, 2, 3], time: 340, tip: tr('Forme des recrues pour le royaume et garde les environs.'), fx: l => tr`Recrutement +${5 * l} %, défense locale +${12 * l} %` },
  port:      { name: tr('Port'),                lv: [tr('Ponton'), tr('Port'), tr('Grand port')],                cost: 350, tier: [0, 1, 3], time: 340, tip: tr('Commerce maritime, flottes gratuites et presque deux fois plus rapides.'), fx: l => plur(l) ? tr`${l} navires marchands, prospérité +${5 * l}` : tr`${l} navire marchand, prospérité +${5 * l}`, coast: 1 },
  eglise:    { name: tr('Église'),              lv: [tr('Chapelle'), tr('Église'), tr('Cathédrale')],            cost: 380, tier: [1, 2, 4], time: 440, tip: tr('Rend la ville prospère et la console après un siège.'), fx: l => tr`Prospérité +${9 * l}` },
  murailles: { name: tr('Murailles'),           lv: [tr('Palissade'), tr('Remparts'), tr('Double enceinte')],    cost: 420, tier: [1, 2, 3], time: 440, tip: tr('L’ennemi doit assiéger la ville, et il perd beaucoup d’hommes autour d’elle.'), fx: l => `${['', tr('Siège plus long de moitié'), tr('Siège deux fois plus long'), tr('Siège presque trois fois plus long')][l]}, ${tr`pertes ennemies ×${num(1.25 + 0.3 * l, 2, 2)} à ${11 + 4 * l} lieues`}` },
  pont:      { name: tr('Pont'),                lv: [tr('Passerelle de bois'), tr('Pont de pierre'), tr('Pont habité')], cost: 340, tier: [1, 2, 3], time: 360, tip: tr('Ouvre l’autre rive : la ville s’y étend, marchands et armées passent le fleuve.'), fx: l => tr`+${600 * l} habitants possibles, prospérité +${4 * l}, caravanes +${15 * l} %`, rive: 1 },
  forge:     { name: tr('Forge'),               lv: [tr('Forge'), tr('Armurerie'), tr('Arsenal')],               cost: 420, tier: [1, 2, 3], time: 370, tip: tr('De meilleures armes : toutes vos attaques coûtent moins d’hommes.'), fx: l => tr`Pertes à l’attaque −${4 * l} %` },
  guilde:    { name: tr('Halle des guildes'),   lv: [tr('Maison de guilde'), tr('Halle##guilde'), tr('Grande halle')],   cost: 600, tier: [2, 3, 4], time: 470, tip: tr('Les marchands s’installent : beaucoup plus d’or.'), fx: l => tr`Or de la ville +${20 * l} %, prospérité +${5 * l}` },
};
/* Les routes naissent sous les pas des marchands : un sentier d'abord, puis mieux si le commerce et les villes suivent.
   use : caravanes passées ; tier : taille de la plus petite des deux villes ; pop : habitants des deux réunis */
R.road = { reach: 240, pace: 0.11, links: [1, 2, 3, 3, 4], lv: [
  { name: tr('Sentier'), use: 0, tier: 0, pop: 0 },
  { name: tr('Chemin de terre'), use: 7, tier: 0, pop: 1200 },
  { name: tr('Grande route'), use: 38, tier: 1, pop: 6500 },
  { name: tr('Voie pavée'), use: 95, tier: 2, pop: 15000 }] };
const EMPTY = () => { const o = {}; for (const k in R.works) o[k] = 0; return o; };
const NAMES = {
  nord: 'Villeneuve,Châteauneuf,Beaulieu,Clairval,Rochefort,Belmont,Sauveterre,Beaumont,Hauterive,Montfort,Grandval,Longpré,Montclair,Saint-Aubin,Saint-Rémy,Saint-Gilles,Neuville,Aubépine,Bellefontaine,Franchevaux,Hautmont,Pierrefitte,Boisrobert,Malval,Tournebride,Chantemerle,Valfleury,Courtenay,Mortagne,Saint-Loup,Froidmont,Roncevaux,Brocéliande,Vertbois,Maisoncelle,Orval',
  sud: 'Villafranca,Montalto,Castelnuovo,Roccaforte,Santa Croce,San Marco,Monteverde,Civitella,Torrealta,Belforte,Portoverde,San Lorenzo,Castelvecchio,Montefiore,Valdoro,Pietralba,Acquaviva,Santa Fé,Villareal,Peñafiel,Miraflores,Montemayor,Fuenteclara,Castelblanco,San Millán,Roccabruna,Campodoro,Serravalle',
  maghreb: 'Ksar el-Kebir,Aïn Sefra,Souk Ahras,Ras el-Ma,Oued Zem,Kasbah Tadla,Aïn Témouchent,Beni Abbès,Medjana,Tit Mellil,Bordj Zemoura,Sidi Aïssa,Aïn Beïda,El Kalaa,Ouled Djellal,Taza el-Bali,Ghardimaou,Ksar Hellal,Tamentit,Aït Benhaddou,Oued Laou,Bir el-Ater,Moulay Idriss,Zaouïa,Dar Chaâbane,Timgad,Aïn Leuh,Tadjemout',
  andalou: 'Medina Azahara,Alcalá,Alhama,Guadix,Calatrava,Almodóvar,Benamejí,Zahara,Alcázar,Medina Sidonia,Alcántara,Ronda,Aznalcázar,Baza,Loja,Albarracín,Alcudia,Benidoleig',
  levant: 'Qalaat Jabar,Tell Bashir,Bosra,Ain Jalut,Deir ez-Zor,Khan Yunis,Ras al-Aïn,Kafr Tab,Shayzar,Maarrat,Qasr al-Azraq,Tell Afar,Bir Zeit,Wadi Musa,Salkhad,Hisn Kayfa,Bab al-Hawa,Dar es-Salam,Kafr Nabl,Ain Dara,Qalaat Salah',
  byzance: 'Néapolis,Chrysopolis,Arcadiopolis,Hiérapolis,Nicopolis,Philadelphie,Théodoropolis,Amorion,Dorylée,Laodicée,Sozopolis,Mésembrie,Castoria,Monemvasia,Mistra,Germia,Sébaste,Halicarnasse,Magnésie,Adramyttion' };

R.names = NAMES; // cultures.js y ajoute les siennes

/* ---------- Le pont de la ville ----------
   Une ville au bord d'un fleuve n'a qu'un seul passage, fixé par le terrain : l'endroit où son pont se dressera un jour. */
const BANK = R.bank = 0.85, LINK = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
/* Distance au milieu de la rivière la plus proche, en cases ; juste jusqu'à une case et demie, 9 au-delà. L'eau dessinée s'étend à BANK de part et d'autre. */
P.bed = function (X1, Y1) {
  const g = this, u = Math.floor(X1), v = Math.floor(Y1), w = g.w; let m = 9; if (!g.bank[v * w + u] && !g.riv[v * w + u]) return m;
  for (let y = v - 1; y <= v + 1; y++) for (let x = u - 1; x <= u + 1; x++) { const i = y * w + x; if (x < 1 || y < 1 || x >= w - 1 || y >= g.h - 1 || !g.riv[i]) continue; const p = X1 - x - 0.5, q = Y1 - y - 0.5; m = Math.min(m, Math.hypot(p, q));
    for (const [dx, dy] of LINK) if (g.riv[i + dx + dy * w] && (dx * dy === 0 || !g.riv[i + dx] && !g.riv[i + dy * w])) { const t = Math.max(0, Math.min(1, (p * dx + q * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(p - dx * t, q - dy * t)); } }
  return m;
};
/* Le passage d'une ville : { a : sa direction depuis la place, r, e : où l'eau commence et finit, en cases }, ou null.
   On le veut court, près de la place, loin du port, avec de la vraie terre en face, et qu'on ne puisse pas s'y rendre à pied sec. */
P.passage = function (b) {
  const M = this.pas || (this.pas = new Map()); let z = M.get(b.i); if (z !== undefined) return z; z = null; const { w, h, ter, riv } = this, cx = b.x + 0.5, cy = b.y + 0.5, L = [];
  let near = false; for (let y = -5; y <= 5 && !near; y++) for (let x = -5; x <= 5; x++) { const i = b.i + y * w + x; if (i >= 0 && i < this.n && riv[i]) { near = true; break; } } if (!near) { M.set(b.i, null); return null; }
  const firm = (x, y) => x > 2 && y > 2 && x < w - 3 && y < h - 3 && ter[Math.floor(y) * w + Math.floor(x)] >= 2 && this.bed(x, y) > BANK, sea = (x, y) => { const i = Math.floor(y) * w + Math.floor(x); return x < 2 || y < 2 || x > w - 3 || y > h - 3 || ter[i] < 2 && !riv[i]; }, dk = b.dock >= 0 ? Math.atan2(((b.dock / w) | 0) - b.y, b.dock % w - b.x) : null;
  for (let k = 0; k < 96; k++) {
    const a = k * Math.PI / 48, c = Math.cos(a), s = Math.sin(a); let r = -1, e = -1; for (let t = 0.3; t < 8; t += 0.1) { const x = cx + c * t, y = cy + s * t; if (sea(x, y)) break; if (this.bed(x, y) < BANK) { if (r < 0) r = t; else if (t - r > 3.4) break; } else if (r >= 0) { e = t; break; } else if (t > 4.7) break; }
    if (e < 0) continue; let n = 0, ok = 0; for (let u = 0.5; u < 4.6; u += 0.8) for (let v = -2.4; v < 2.5; v += 0.8) { n++; if (firm(cx + c * (e + u) - s * v, cy + s * (e + u) + c * v)) ok++; } let ahead = 0.3; while (ahead < 3 && firm(cx + c * (e + ahead), cy + s * (e + ahead))) ahead += 0.2; if (ok < n * 0.6 || ahead < 2.2) continue;
    L.push({ a, r, e, c: (e - r) * 1.2 + r * 0.4 - ok / n * 2 + (dk !== null && Math.abs(Math.atan2(Math.sin(a - dk), Math.cos(a - dk))) < 0.7 ? 3 : 0) });
  }
  L.sort((p, q) => p.c - q.c); if (L.length) { // à pied sec, combien de pas jusqu'à l'autre rive ?
    const m = 15, W = m * 2 + 1, D = new Int16Array(W * W).fill(-1), Q = [m * W + m]; D[Q[0]] = 0; for (let k = 0; k < Q.length; k++) { const q = Q[k], x = q % W, y = (q / W) | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= W || D[j] >= 0) continue; const i = (b.y + Y - m) * w + b.x + X - m; if (i < 0 || i >= this.n || ter[i] < 2) continue; D[j] = D[q] + 1; Q.push(j); } }
    z = L.find(q => { const x = Math.floor(cx + Math.cos(q.a) * (q.e + 0.8)) - b.x + m, y = Math.floor(cy + Math.sin(q.a) * (q.e + 0.8)) - b.y + m, d = D[y * W + x]; return d < 0 || d > 8 + q.e * 1.6; }) || null; }
  M.set(b.i, z); return z;
};
/* Les cases de fleuve sous le pont d'une ville */
P.sill = function (b) { const p = this.passage(b), L = new Set(); if (p) for (let t = p.r - 0.2; t <= p.e + 0.2; t += 0.25) { const x = b.x + 0.5 + Math.cos(p.a) * t, y = b.y + 0.5 + Math.sin(p.a) * t; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = Math.floor(x) + u, Y = Math.floor(y) + v, i = Y * this.w + X; if (this.riv[i] && Math.hypot(X + 0.5 - x, Y + 0.5 - y) < 0.95) L.add(i); } } return L; };

/* ---------- Géographie : la culture décide des toits, des noms et du lieu de culte (cartes lointaines et workName : cultures.js) ---------- */
P.geo = function (i) { const [a, b, c, d] = this.map.box, my = v => Math.log(Math.tan(Math.PI / 4 + v * Math.PI / 360)), x = i % this.w + 0.5, y = ((i / this.w) | 0) + 0.5, t = my(d) + (my(b) - my(d)) * y / this.h; return [a + (c - a) * x / this.w, (2 * Math.atan(Math.exp(t)) - Math.PI / 2) * 180 / Math.PI]; };
P.culture = function (i) {
  const [lo, la] = this.geo(i);
  if (lo < 24 && (lo < -1.2 ? la < 36 : lo < 11.6 ? la < 37.45 : la < 34.2)) return 'maghreb';
  if (lo < 0.2 && la < 39.4) return 'andalou';
  if (lo > 24 && la < 32.6 || lo > 34.2 && la < 37.2 || lo > 38.5 && la < 39 || lo > 45.5) return 'levant';
  if (lo > 19.4 && la < 42.6) return 'byzance';
  return la < 45.8 ? 'sud' : 'nord';
};
P.tier = b => { let t = 0; R.town.tiers.forEach(([n], i) => { if (b.pop >= n) t = i; }); return t; };
P.tierName = b => R.town.tiers[P.tier(b)][1];
P.pickName = function (c, i) { const l = (i != null && NAMES[this.pays(i)] || NAMES[c]).split(','), f = l.filter(n => !this.usedNames[n] && !this.blds.some(b => b && b.name === n)); const n = f.length ? f[(this.rnd() * f.length) | 0] : l[(this.rnd() * l.length) | 0] + '-la-Neuve'; this.usedNames[n] = 1; return n; };

/* ---------- Fondation ---------- */
P.slot = function () { const k = this.blds.indexOf(null); return k < 0 ? this.blds.length : k; };
P.dockOf = function (i) { let best = -1, bd = 1e9; const cx = i % this.w, cy = (i / this.w) | 0; for (let y = Math.max(1, cy - 5); y <= Math.min(this.h - 2, cy + 5); y++) for (let x = Math.max(1, cx - 5); x <= Math.min(this.w - 2, cx + 5); x++) { const j = y * this.w + x, d = (x - cx) ** 2 + (y - cy) ** 2; if (d >= bd || d > 25 || this.ter[j] !== 0) continue; let sea = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (this.ter[j + v * this.w + u] === 0) sea++; if (sea > 11) { bd = d; best = j; } } return best; };
/* Les routes passent le fleuve de préférence là où les villes ont, ou auront, leur pont */
P.gues = function () { if (!this.gue) { this.gue = new Uint8Array(this.n); for (const b of this.blds) if (b && b.type === 'ville') for (const i of this.sill(b)) this.gue[i] = 1; } return this.gue; };
P.addTown = function (i, name, rank) {
  const k = this.slot(), cul = this.culture(i), bld = EMPTY(); let pop = R.town.start; const dock = this.dockOf(i);
  if (rank) { pop = rank > 1 ? 1000 + this.rnd() * 500 : 380 + this.rnd() * 260; bld.ferme = 1; if (rank > 1) { bld.marche = 1; bld.eglise = 1; if (dock >= 0) bld.port = 1; } } const rive = this.passage({ i, x: i % this.w, y: (i / this.w) | 0, dock }) ? 1 : 0; if (rive && rank > 1) bld.pont = 1; // les cités anciennes ont déjà leur pont
  this.blds[k] = { type: 'ville', i, x: i % this.w, y: (i / this.w) | 0, name: name || this.pickName(cul, i), cul, pop, pros: rank ? 55 : 45, bld, work: null, owner: this.owner[i], old: rank || 0, dock, rive, faub: bld.pont, born: this.tick - (rank ? 5000 : 0), next: this.tick + 40 + (this.rnd() * 200 | 0), sea: this.tick + 100, sack: -9999, siege: 0, ruin: 0, fireT: 0, burn: 0, razed: {}, sg: null, seed: (this.rnd() * 1e9) | 0, why: [], trade: 0 };
  this.bAt[i] = k; if (rive && this.gue) for (const j of this.sill(this.blds[k])) this.gue[j] = 1; if (bld.pont) this.listBridges(); return k;
};
P.priceOf = function (p, type) { const C = type === 'fort' ? R.fortress : R.town; let n = 0; for (const b of this.blds) if (b && b.owner === p.id && b.type === type && !b.old) n++; if (type !== 'fort' && n) n--; /* la capitale ne compte pas */ return Math.round(C.cost * (1 + n * C.step) * (type === 'fort' && p.suz ? R.liens[p.lien].fort : 1) / 10) * 10; };
P.siteNear = function (id, type, cx, cy, rad = 20) {
  let best = null, bd = 1e9; const gap = type === 'fort' ? R.fortress.gap : R.town.gap;
  for (let y = Math.max(3, cy - rad); y <= Math.min(this.h - 4, cy + rad); y++) for (let x = Math.max(3, cx - rad); x <= Math.min(this.w - 4, cx + rad); x++) {
    const i = y * this.w + x, d = (x - cx) ** 2 + (y - cy) ** 2; if (d >= bd || this.owner[i] !== id || this.riv[i]) continue; let ok = true;
    for (const b of this.blds) if (b && (b.x - x) ** 2 + (b.y - y) ** 2 < (b.type === type ? gap * gap : 110)) { ok = false; break; } if (ok) { bd = d; best = i; } }
  return best;
};
P.build = function (id, type, i) {
  const p = this.players[id]; if (this.owner[i] !== id) return 'terre'; if (this.siteNear(id, type, i % this.w, (i / this.w) | 0, 0) !== i) return 'pres';
  const c = this.priceOf(p, type); if (p.gold < c) return 'or'; p.gold -= c; p.built = (p.built || 0) + 1;
  if (type === 'fort') { const k = this.slot(), near = this.blds.filter(b => b && b.type === 'ville').sort((a, b) => (a.x - i % this.w) ** 2 + (a.y - ((i / this.w) | 0)) ** 2 - (b.x - i % this.w) ** 2 - (b.y - ((i / this.w) | 0)) ** 2)[0]; this.blds[k] = { type, i, x: i % this.w, y: (i / this.w) | 0, name: 'Fort de ' + (near ? near.name.replace(/^Le /, '') : 'la Marche'), cul: this.culture(i), lvl: 0, owner: id, work: { k: 'fort', t0: this.tick, t1: this.tick + Math.round(R.fortress.time[0] / this.pace) }, born: this.tick, seed: (this.rnd() * 1e9) | 0 }; this.bAt[i] = k; }
  else { const k = this.addTown(i); this.ev('fondation', { a: id, k, name: this.blds[k].name, i }); }
  this.recalc(p); return null;
};
/* ---------- Chantiers ---------- */
const REQUIS = ['', tr('Village requis'), tr('Bourg requis'), tr('Ville requise'), tr('Cité requise')];
P.improveInfo = function (id, k, key) {
  const b = this.blds[k], p = this.players[id]; if (!b) return { why: tr('Ruines.') }; if (b.ruin) return { lvl: b.bld[key], max: false, cost: 0, time: 0, need: 0, why: b.ruin === 1 ? tr('La ville brûle') : b.ruin === 3 ? tr('Rénovation en cours') : tr('À rénover d’abord') };
  if (b.type === 'fort') { const l = b.lvl, cost = Math.round(R.fortress.cost * (1 + l) * 1.25 * (p.suz ? R.liens[p.lien].fort : 1) / 10) * 10; return { lvl: l, max: l >= 3, cost, time: Math.round(R.fortress.time[Math.min(2, l)] / this.pace), why: l >= 3 ? 'max' : b.work ? tr('Chantier en cours') : p.gold < cost ? 'or' : '' }; }
  const W = R.works[key], l = b.bld[key]; let n = 0; for (const q of this.blds) if (q && q.owner === id && q.type === 'ville') for (const x in q.bld) n += q.bld[x];
  const cost = Math.round(W.cost * Math.pow(l + 1, 1.45) * (1 + n * 0.025) / 10) * 10, need = W.tier[Math.min(2, l)];
  return { lvl: l, max: l >= 3, cost, time: Math.round(W.time * (1 + l * 0.6) / this.pace), need, why: l >= 3 ? 'max' : W.coast && b.dock < 0 ? tr('Loin de la mer') : W.rive && !b.rive ? tr('Loin d’un fleuve') : this.tier(b) < need ? REQUIS[need] : b.work ? (b.work.k === key ? tr('En chantier') : tr('Chantier en cours')) : p.gold < cost ? 'or' : '' };
};
P.improve = function (id, k, key) { const b = this.blds[k], p = this.players[id]; if (!b || b.owner !== id) return 'terre'; const o = this.improveInfo(id, k, key); if (o.why) return o.why; p.gold -= o.cost; p.built = (p.built || 0) + 1; b.work = { k: key, t0: this.tick, t1: this.tick + o.time }; return null; };
P.listForts = function () {
  const L = this.forts = [], w = this.w; for (const b of this.blds) if (b && b.owner && !b.ruin && !(b.sg && b.sg.open)) {
    if (b.type === 'fort') { if (b.lvl) L.push({ owner: b.owner, x: b.x, y: b.y, r: 20 + b.lvl * 6, l: 1.4 + b.lvl * 0.45, s: 0.62 - b.lvl * 0.06 }); }
    else { const m = b.bld.murailles, c = b.bld.camp; if (m) L.push({ owner: b.owner, x: b.x, y: b.y, r: 11 + 4 * m, l: 1.25 + 0.3 * m + 0.12 * c, s: 0.72 - 0.05 * m }); else if (c) L.push({ owner: b.owner, x: b.x, y: b.y, r: 20, l: 1 + 0.12 * c, s: 0.9 }); } }
  this.walls();
};
P.townCap = b => { const L = b.bld; return (900 + 1500 * L.ferme + 900 * L.marche + 600 * L.eglise + 700 * L.guilde + 500 * L.port + 700 * L.murailles + 350 * L.camp + 350 * L.forge + 600 * (L.pont || 0) + 300 * Math.min(4, b.links || 0)) * (0.55 + b.pros / 100 * 0.9); };
P.townGold = b => b.ruin ? 0 : (0.35 + 0.8 * Math.pow(b.pop / 1000, 0.72)) * (0.45 + b.pros / 100) * (1 + 0.2 * b.bld.guilde) + 0.5 * b.bld.marche;
/* Ce qui fait la prospérité d'une ville, dans la langue du joueur : [raison, points]. Une reprise le recalcule : la sauvegarde a pu être faite dans une autre langue. */
P.whys = function (b) {
  const L = b.bld, siege = b.siege, why = [[tr('Vie quotidienne'), 30]]; if (L.marche) why.push([tr('Marché'), 8 * L.marche]); if (L.eglise) why.push([this.workName(b, 'eglise', L.eglise), 9 * L.eglise]); if (L.port) why.push([tr('Port'), 5 * L.port]); if (L.guilde) why.push([tr('Guildes'), 5 * L.guilde]); if (L.pont) why.push([tr('Pont'), 4 * L.pont]);
  if (b.links) why.push([b.links > 1 ? tr`${b.links} routes sûres` : tr('Une route sûre'), 5 * Math.min(4, b.links)]); if (b.trade > 0.5) why.push([tr('Commerce récent'), Math.min(12, Math.round(b.trade * 2))]);
  if (siege) why.push(siege > 1 ? [tr('Assiégée'), -45] : [tr('Ennemi proche'), -15]);
  if (b.ruin) why.push([[tr('La ville brûle'), -40], [tr('Ville dévastée'), -30], [tr('Rénovation en cours'), -12]][b.ruin - 1]); if (this.tick - b.sack < 1800) why.push([tr('Pillage récent'), -25]); const S = this.season; if (S.key === 'hiver') why.push([tr('Hiver'), -6]); if (S.key === 'automne') why.push([tr('Moissons'), 5]); return why;
};
/* Tous les 10 tours : prospérité, naissances, chantiers */
P.townTick = function () {
  const T = this.tick, S = this.season;
  for (const b of this.blds) { if (!b) continue; if (b.ruin) this.ruins(b, this.bAt[b.i]);
    if (b.work && T >= b.work.t1) { const k = b.work.k; b.work = null; if (b.type === 'fort') b.lvl++; else { b.bld[k]++; if (k === 'pont') { if (b.bld.pont < 2) b.faub = 0; this.listBridges(); } } b.done = T; if (b.owner) this.ev('chantier', { a: b.owner, k: this.bAt[b.i], w: k, name: b.name, i: b.i }); }
    if (b.type === 'ville' && !b.bld.pont && b.arche) this.dropBridge(b);
    if (b.type !== 'ville' || !b.owner) continue;
    let siege = 0; for (const a of this.attacks) if (a.to === b.owner) { const d = Math.hypot(a.cx - b.x, a.cy - b.y); siege = Math.max(siege, d < 9 + a.hw ? 2 : d < 34 + a.hw ? 1 : 0); } if (b.sg) siege = 2; b.siege = siege;
    const L = b.bld, why = this.whys(b);
    b.why = why; b.goal = Math.max(0, Math.min(100, why.reduce((s, w) => s + w[1], 0))); b.pros += Math.max(-1.4, Math.min(0.3, (b.goal - b.pros) * 0.03)); b.trade *= 0.985;
    const cap = this.townCap(b); b.cap = cap; b.grow = b.pop < cap ? (1 + b.pop * 0.0034) * (1 - b.pop / cap) * S.growth * (0.5 + b.pros / 100) * this.pace : -(b.pop - cap) * 0.01; if (b.ruin) b.grow = b.ruin === 3 ? Math.min(0, b.grow) : -b.pop * (b.ruin === 1 ? 0.0015 : 0.0002); if (siege > 1) b.grow = Math.min(b.grow, -b.pop * (b.sg ? 0.0025 : 0.004)); if (b.sg && b.grow < 0) this.toll(b.owner, b.sg.by, 'v', Math.min(-b.grow, Math.max(0, b.pop - 60))); b.pop = Math.max(60, b.pop + b.grow);
    // l'autre rive se peuple peu à peu, en quatre minutes de paix
    if (L.pont && siege < 2 && !b.ruin) b.faub = Math.min(1, (b.faub || 0) + 10 * this.pace / 2400);
  }
  this.listForts();
};

/* ---------- Routes ---------- */
/* Un relief imaginaire, doux et fixe : les routes contournent les mauvais terrains au lieu de filer tout droit */
const WAVE = (() => { let s = 7919; return Float32Array.from({ length: 4096 }, () => (s = (s * 16807) % 2147483647) / 2147483647); })();
const wave = (x, y) => { x /= 13; y /= 13; const i = x | 0, j = y | 0, u = x - i, v = y - j, f = (a, b) => WAVE[(b & 63) << 6 | a & 63]; return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v; };
P.landPath = function (a, b) {
  const gue = this.gues(), { w, h, ter, riv, look } = this, ax = a % w, ay = (a / w) | 0, bx = b % w, by = (b / w) | 0, m = 34, x0 = Math.max(1, Math.min(ax, bx) - m), x1 = Math.min(w - 2, Math.max(ax, bx) + m), y0 = Math.max(1, Math.min(ay, by) - m), y1 = Math.min(h - 2, Math.max(ay, by) + m), W = x1 - x0 + 1, H = y1 - y0 + 1;
  const D = new Float32Array(W * H).fill(1e9), V = new Int32Array(W * H).fill(-1), Q = new root.Feodalis.Heap(), id = i => ((i / w | 0) - y0) * W + i % w - x0; D[id(a)] = 0; Q.push(0, a);
  while (Q.size) { const i = Q.pop(), c = id(i); if (i === b) break; const base = D[c]; if (Q.last > base + Math.hypot(i % w - bx, (i / w | 0) - by) * 0.52 + 0.01) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const x = i % w + dx, y = (i / w | 0) + dy; if (x < x0 || x > x1 || y < y0 || y > y1) continue; const j = y * w + x; if (ter[j] < 2 && !riv[j]) continue; const t = look[j], n = Math.fround(base + (dx && dy ? 1.41 : 1) * (this.rdAt[j] ? 0.45 : riv[j] ? (gue[j] ? 2.5 : 7) : (t === 5 ? 4.5 : t === 4 ? 1.9 : t === 3 ? 1.3 : 1) * (0.55 + 1.5 * wave(x, y)))), e = id(j); if (n < D[e]) { D[e] = n; V[e] = i; Q.push(n + Math.hypot(x - bx, y - by) * 0.52, j); } } }
  if (V[id(b)] < 0) return null; const p = []; for (let i = b; i >= 0; i = V[id(i)]) p.push(i); return p.reverse();
};
P.addRoad = function (a, b) {
  if (a === b || this.roads.some(r => (r.a === a && r.b === b) || (r.a === b && r.b === a))) return false; const A = this.blds[a], B = this.blds[b], no = this.noRoad || (this.noRoad = new Set()), key = A.i + ':' + B.i; if (no.has(key)) return false;
  if (!this.rdAt) this.markRoads(); const path = this.landPath(A.i, B.i); if (!path || path.length > R.road.reach * 1.7) { no.add(key); no.add(B.i + ':' + A.i); return false; }
  for (const i of path) this.rdAt[i] = 1; this.roads.push({ a, b, path, t0: this.tick, lv: 0, p: 0, use: 0 }); return true;
};
P.markRoads = function () { this.rdAt = new Uint8Array(this.n); for (const r of this.roads) for (const i of r.path) this.rdAt[i] = 1; };
/* Un pont se dresse quand le chantier de la route atteint l'eau */
P.bridge = function (i) { if (!this.riv[i]) return; this.brg[i] = 1; for (const d of this.nb) if (this.riv[i + d]) this.brg[i + d] = 1; };
P.listBridges = function () {
  this.brg.fill(0); for (const r of this.roads) for (let k = 0, n = r.lv ? r.path.length : r.p; k < n; k++) this.bridge(r.path[k]);
  for (const b of this.blds) if (b && b.type === 'ville') { if (b.rive == null) b.rive = this.passage(b) ? 1 : 0; /* une ancienne sauvegarde ignore les ponts */ if (b.bld.pont == null) b.bld.pont = 0; b.arche = b.bld.pont ? 1 : 0; if (b.arche) for (const i of this.sill(b)) this.brg[i] = 1; }
};
/* Le pont de la ville est tombé : le passage se ferme, l'autre rive se vide, et les routes qui le prenaient s'arrêtent au bord de l'eau ; elles seront refaites, plus vite, dès que la paix le permet */
P.dropBridge = function (b) {
  b.faub = 0; const S = this.sill(b), cut = new Set(); this.roads.forEach((r, n) => { const k = r.path.findIndex(i => S.has(i)); if (k < 0 || !r.lv && r.p <= k) return; r.lv = 0; r.p = Math.max(0, k - 2); r.ok = 0; cut.add(n); });
  if (cut.size) this.caras = this.caras.filter(c => { if (!cut.has(c.r)) return true; const A = this.blds[c.a]; if (A && A.owner) this.lose(A.owner, c.gold, b.i); return false; }); this.listBridges();
};
P.roadWhy = function (r) { const N = R.road.lv[r.lv], A = this.blds[r.a], B = this.blds[r.b]; if (!N) return ''; if (r.use < N.use) { const n = N.use - r.use; return plur(n) ? tr`${N.name} après ${n} caravanes` : tr`${N.name} après ${n} caravane`; } return Math.min(this.tier(A), this.tier(B)) < N.tier || A.pop + B.pop < N.pop ? tr`${N.name} quand les villes auront grandi` : ''; };
P.roadworks = function () {
  const T = this.tick;
  for (const r of this.roads) { if (r.p < 0) continue; if (T % 10 === 5) r.ok = this.safeRoad(r) && !this.blds[r.a].ruin ? 1 : 0; if (!r.ok) continue; const A = this.blds[r.a], q = r.p | 0; r.p += R.road.pace * (r.lv ? 0.85 : 1) * (0.7 + A.pros / 160) * this.pace;
    if ((r.p | 0) > q) { const e = Math.min(r.path.length - 1, r.p | 0); if (!r.lv) this.bridge(r.path[e]); if (r.p >= r.path.length - 1) { r.p = -1; r.lv++; r.t1 = T; const B = this.blds[r.b], id = A.owner; this.ev('route', { a: id, c: B.owner, lv: r.lv, k: r.a, name: A.name, to: B.name }); } } }
  if (T % 10 !== 8) return; const n = this.blds.length; if (!n) return;
  // un village à la fois : tracer une nouvelle route, ou améliorer une route fréquentée
  this.rw = ((this.rw || 0) + 1) % n; const k = this.rw, b = this.blds[k]; if (!b || b.type !== 'ville' || !b.owner || b.siege || b.ruin) return; const mine = this.roads.filter(r => r.a === k || r.b === k); if (mine.some(r => r.p >= 0)) return;
  const up = mine.find(r => r.lv && r.lv < R.road.lv.length && this.safeRoad(r) && !this.roadWhy(r)); if (up) { up.p = 0; if (up.a !== k) { up.path.reverse(); const a = up.a; up.a = up.b; up.b = a; up.sm = null; for (const c of this.caras) if (this.roads[c.r] === up) c.back = !c.back; } return; }
  if (mine.length >= R.road.links[this.tier(b)] || T - b.born < 0) return;
  const L = this.blds.map((q, i) => [q, i]).filter(([q, i]) => q && i !== k && q.type === 'ville' && q.owner && !this.hostile(b.owner, q.owner) && !mine.some(r => r.a === i || r.b === i)).map(([q, i]) => [Math.hypot(q.x - b.x, q.y - b.y) * (q.owner === b.owner ? 0.7 : 1), i]).filter(d => d[0] < R.road.reach).sort((x, y) => x[0] - y[0]);
  for (const [, i] of L.slice(0, 2)) if (this.addRoad(k, i)) return;
};
/* Chaque souverain part avec le même hameau, bâti sur la cité de son domaine s'il y en a une */
P.capitals = function () { for (const p of this.players) if (p && p.kind !== 'minor' && p.home) { let k = this.blds.findIndex(b => b && b.owner === p.id); if (k < 0) { let best = -1, bd = 1e9; for (let y = p.home[1] - 8; y <= p.home[1] + 8; y++) for (let x = p.home[0] - 8; x <= p.home[0] + 8; x++) { const i = y * this.w + x; if (this.owner[i] !== p.id || this.ter[i] < 2 || this.ter[i] === 5 && p.kind !== 'human') continue; const d = (x - p.home[0]) ** 2 + (y - p.home[1]) ** 2 + (this.ter[i] === 5 ? 9 : 0) + (this.blds.some(b => b && (b.x - x) ** 2 + (b.y - y) ** 2 < 120) ? 200 : 0); if (d < bd) { bd = d; best = i; } } if (best < 0) continue; k = this.addTown(best); } const b = this.blds[k]; b.pop = 160; b.pros = 45; b.bld = EMPTY(); b.bld.ferme = 1; p.capital = k; } };
P.safeRoad = function (r) { const A = this.blds[r.a], B = this.blds[r.b]; return A && B && A.owner && B.owner && !this.hostile(A.owner, B.owner); };
/* Caravanes : elles portent de l'or, et des familles qui s'installent */
P.caravans = function () {
  const T = this.tick; for (const c of this.caras) c.p += c.v;
  if (T % 5) return;
  this.caras = this.caras.filter(c => { const r = this.roads[c.r]; if (c.p < r.path.length - 1) return true; const A = this.blds[c.a], B = this.blds[c.b]; if (!A || !B || !A.owner || !B.owner || B.ruin || this.hostile(A.owner, B.owner)) { if (A && A.owner) this.lose(A.owner, c.gold, B && B.i); return false; } r.use++; this.deal(c.a, c.b, A.owner, B.owner, c.gold, 0, c.r); B.pop += c.pop; A.trade += 1; B.trade += 1; for (const id of A.owner === B.owner ? [A.owner] : [A.owner, B.owner]) { const p = this.players[id]; p.gold += c.gold; if (p.kind === 'human') this.ev('commerce', { g: c.gold, i: B.i, n: c.pop }); } return false; });
  if (T % 20) return; for (const b of this.blds) if (b && b.type === 'ville') b.links = 0;
  const by = {}; this.roads.forEach((r, i) => { if (r.lv && this.safeRoad(r) && !this.blds[r.a].ruin && !this.blds[r.b].ruin) { this.blds[r.a].links++; this.blds[r.b].links++; (by[r.a] = by[r.a] || []).push(i); (by[r.b] = by[r.b] || []).push(i); } });
  for (const k in by) { const b = this.blds[k]; if (T < b.next || b.siege > 1 || b.ruin) continue; b.next = T + 520 / (1 + 0.6 * b.bld.marche + 0.15 * (b.bld.pont || 0)) / (0.6 + b.pros / 100) * (0.7 + this.rnd() * 0.6) | 0; const ri = by[k][(this.rnd() * by[k].length) | 0], r = this.roads[ri], to = r.a === +k ? r.b : r.a, d = this.blds[to]; this.caras.push({ a: +k, b: to, r: ri, back: r.a !== +k, p: 0, v: 0.1 + 0.03 * r.lv + this.rnd() * 0.03, gold: Math.round((4 + r.path.length * 0.05) * (1 + 0.12 * (r.lv - 1)) * (1 + 0.15 * (b.bld.marche + d.bld.marche))), pop: Math.round((3 + this.rnd() * 6) * (1 + 0.4 * d.bld.marche)), s: this.rnd() }); }
};
P.trade = function () {
  const T = this.tick, ports = []; this.blds.forEach((b, k) => { if (b && b.type === 'ville' && b.owner && b.bld.port && b.dock >= 0 && !b.ruin) ports.push(k); }); if (ports.length < 2) return;
  for (const k of ports) { const b = this.blds[k]; if (T < b.sea) continue; b.sea = T + 420 / b.bld.port + this.rnd() * 150; const o = ports[(this.rnd() * ports.length) | 0], c = this.blds[o]; if (o === k || this.hostile(b.owner, c.owner)) continue;
    const r = this.chart(k, o); if (r && r.length > 8) { this.traders.push({ a: b.owner, b: c.owner, ka: k, kb: o, path: r, p: 0, v: 0.55, gold: Math.round(8 + r.length * 0.06) }); b.trade += 1; c.trade += 1; } }
};
})(typeof self !== 'undefined' ? self : globalThis);
