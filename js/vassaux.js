/* Féodalis — suzerains et vassaux : l'hommage, ce que chacun doit à l'autre, le secours, la révolte.
   Deux liens. Le TRIBUTAIRE paie beaucoup, sert peu et reste maître de ses guerres. La MARCHE paie peu, sert beaucoup :
   elle épouse la paix et les guerres de son suzerain, garde la frontière, et devient redoutable si elle se retourne.
   Un domaine n'a que deux étages : le vassal d'un vassal est libre. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype, { tr, nom, num } = root.FeodalisLangue;

/* tribute : part de l'or versée. service : part des hommes due. ward : pertes de qui l'attaque chez lui. fort : prix de ses châteaux.
   wait, cost : délai et prix de l'annexion. hold : tant que le suzerain est tant de fois plus fort, même un mécontent se tient tranquille.
   drift : ce que son humeur gagne ou perd toutes les dix secondes. trust : humeur qu'il faut pour accepter ce lien */
Object.assign(R, { maxVassals: 5,
  liens: {
    tribut: { name: tr('Tributaire'), tribute: 0.30, service: 0.05, ward: 1, fort: 1, wait: 1500, cost: 0.8, hold: 2.2, drift: -0.45, trust: -75 },
    marche: { name: tr('Marche##vassal'), tribute: 0.10, service: 0.30, ward: 1.2, fort: 0.6, wait: 3600, cost: 1.5, hold: 3, drift: 0.25, trust: -30 } },
  lienWait: 2400, lienMood: { marche: 10, tribut: -25 }, // changer de lien : délai entre deux changements, humeur selon le sens
  levy: 0.4, levyWait: 2400, levyMood: -20,              // l'aide extraordinaire : part du trésor, délai, rancune
  patience: 300, sulk: -6 });                            // un vassal attaqué attend trente secondes, puis en veut à son maître

/* ---------- Le domaine ---------- */
P.lord = function (id) { return id && this.players[id].suz || id; }; // 0, une terre libre, n'a pas de seigneur
/* Par où ce royaume peut en attaquer un autre : sa propre frontière, sinon la terre d'un vassal qui n'est pas en paix avec lui (ce qu'on y prend revient au vassal). 0 : aucun chemin par la terre. */
P.via = function (id, foe) { if (this.reach(id, foe)) return id; let b = 0, l = 0; if (foe) for (const v of this.vassals(id)) { const n = this.borders(v.id, foe); if (n > l && !this.allied(v.id, foe)) { l = n; b = v.id; } } return b; };
P.vassals = function (s) { return this.players.filter(p => p && p.alive && p.suz === s); };
/* Qui décide de la paix pour lui : une marche suit son suzerain, un tributaire décide seul */
P.dip = function (id) { const p = this.players[id]; return p.suz && p.lien === 'marche' ? p.suz : id; };
/* Une marche n'ouvre pas de guerre à elle seule, sauf contre un petit seigneur sans maître */
P.leash = function (a, b) { const p = this.players[a], q = this.players[b]; return !!b && this.dip(a) !== a && !(q.kind === 'minor' && !q.suz) && !this.hostile(a, b) && !this.hostile(p.suz, b); };
P.unbind = function (v) { const V = this.players[v]; V.suz = 0; V.lien = null; V.calls = null; V.ask = null; };
/* Oublier un pacte sans déshonneur */
P.unpact = function (a, b) { const N = this.N; for (const [x, y] of [[a, b], [this.dip(a), this.dip(b)]]) this.pact[x * N + y] = this.pact[y * N + x] = 0; };
/* Celui qui ouvre une guerre la doit à lui seul : son suzerain n'est pas tenu de l'y suivre */
P.quarrel = function (a, b) { const A = this.players[a], B = this.players[b]; (A.casus = A.casus || {})[b] = this.tick; if (B.casus) delete B.casus[a]; };
/* Un tributaire qui a lui-même ouvert la guerre à c se bat seul */
P.guilty = function (V, c) { return V.lien === 'tribut' && !!(V.casus && V.casus[c]) && this.hostile(V.id, c); };
/* La paix d'un suzerain vaut pour ceux de ses vassaux qui sont en guerre avec l'autre camp */
P.widen = function (a, b) { const D = id => this.players[id].suz ? [id] : [id, ...this.vassals(id).map(p => p.id)], N = this.N; for (const x of D(a)) for (const y of D(b)) if (this.hostile(x, y)) this.pact[x * N + y] = this.pact[y * N + x] = this.tick + R.pact; };
/* Les offensives qui n'ont plus lieu d'être rentrent : ennemis devenus alliés, terre de départ perdue, lien rompu */
P.sweep = function () { const ps = this.players; this.attacks = this.attacks.filter(a => { if (!(a.to && this.allied(a.from, a.to)) && (a.base === a.from || ps[a.base].alive && this.allied(a.from, a.base) && !this.allied(a.base, a.to))) return true; ps[a.from].pop += a.troops; return false; }); };

/* ---------- L'hommage ---------- */
P.vassalAnswer = function (from, to, lien = 'tribut') {
  const A = this.players[from], B = this.players[to], q = this.power(A) / Math.max(1, this.power(B)), need = B.kind === 'minor' ? 2.5 : 4 + Math.round(this.zeal(to, from) * 8) / 2;
  if (B.kind === 'human') return [false, ''];
  if (B.suz) return [false, B.suz === from ? tr('Nous vous servons déjà.') : tr`Nous servons déjà ${nom(this.players[B.suz].name)}.`];
  if (A.suz) return [false, tr('Un vassal ne peut exiger l’hommage.')];
  if (A.traitor > this.tick) return [false, tr('Jamais nous ne plierons devant un parjure.')];
  if (this.vassals(from).length >= R.maxVassals) return [false, tr`Un suzerain ne peut tenir plus de ${R.maxVassals} vassaux. Annexez-en un d’abord.`];
  if (!this.borders(from, to) && !this.hostile(from, to)) return [false, tr('Vos terres sont trop loin des nôtres.')];
  if (q < need) return [false, tr`Il faudrait ${num(need, 1)} fois nos forces (vous : ${num(q, 1, 1)}).`];
  if (A.cells < B.cells * 1.5) return [false, tr('Votre domaine n’est pas assez vaste.')];
  if (lien === 'marche' && this.r(to, from) < R.liens.marche.trust) return [false, tr('Payer, s’il le faut. Mourir pour vous, jamais. Un présent aiderait.')];
  if (this.r(to, from) < R.liens.tribut.trust && q < need * 2) return [false, tr('Plutôt mourir. Vous nous avez trop offensés.')];
  return [true, lien === 'marche' ? tr('Nous garderons vos frontières, et marcherons avec vous.') : tr('Nous mettons nos mains dans les vôtres.')];
};
P.demandVassal = function (from, to, lien = 'tribut') { const r = this.vassalAnswer(from, to, lien); if (r[0]) this.swear(to, from, lien); else this.mood(to, from, -8); return r; };
/* v se met sous la protection de s */
P.homageAnswer = function (v, s, lien = 'tribut') {
  const V = this.players[v], S = this.players[s], foe = this.attacks.filter(a => a.to === v && a.from !== s).sort((a, b) => b.troops - a.troops)[0], C = foe && this.players[this.lord(foe.from)], say = t => [false, t];
  if (V.suz) return say(tr('Vous avez déjà un suzerain.'));
  if (S.suz) return say(tr`Je sers moi-même ${nom(this.players[S.suz].name)}.`);
  if (V.traitor > this.tick) return say(tr('Je ne veux pas d’un parjure à ma table.'));
  if (this.vassals(s).length >= R.maxVassals) return say(tr('J’ai déjà plus de vassaux que je n’en peux protéger.'));
  if (!this.borders(v, s) && !this.hostile(v, s)) return say(tr('Vos terres sont trop loin des miennes.'));
  if (this.power(S) < this.power(V) * 1.3 || S.cells < V.cells * 1.1) return say(tr('Vous êtes trop puissant pour me servir.'));
  if (this.r(s, v) < -60) return say(tr('Vos offenses sont trop fraîches.'));
  if (C && C.id !== s && this.host(C.id) > this.host(s) * 1.8) return say(tr`Je ne peux rien contre ${nom(C.name)}.`);
  if (C && C.id !== s && this.allied(s, C.id) && this.r(s, C.id) > this.r(s, v) + 25) return say(tr`${nom(C.name)} est mon ami. Je ne le combattrai pas pour vous.`);
  return [true, tr('Relevez-vous. Vos ennemis sont désormais les miens.')];
};
P.offerHomage = function (v, s, lien = 'tribut') {
  if (this.players[s].kind === 'human') { if (!this.events.some(e => e.type === 'hommage' && e.a === v && this.tick - e.t < 900)) this.ev('hommage', { a: v, b: s, lien }); return [false, '']; }
  const r = this.homageAnswer(v, s, lien); if (r[0]) { this.swear(v, s, lien); this.mood(s, v, 12); } return r;
};
P.swear = function (v, s, lien = 'tribut') {
  const V = this.players[v], T = this.tick; if (v === s || this.players[s].suz) return false; for (const q of this.vassals(v)) this.unbind(q.id); // jamais de chaîne
  V.suz = s; V.lien = R.liens[lien] ? lien : 'tribut'; V.since = V.lienT = V.levyT = T; V.calls = {}; V.casus = {}; V.banT = V.doubt = 0; // ses guerres en cours passent sous la protection du suzerain
  if (V.lien === 'marche') { this.renounce(v); this.mood(v, s, 8); } this.sweep(); this.ev('vassal', { a: s, b: v, lien: V.lien }); return true;
};
/* Une marche oublie ses propres pactes : ceux de son suzerain les remplacent */
P.renounce = function (v) { const N = this.N; for (let q = 1; q < N; q++) this.pact[v * N + q] = this.pact[q * N + v] = 0; };
P.free = function (s, v) { if (this.players[v].suz !== s) return; this.unbind(v); this.mood(v, s, 30); this.sweep(); };
/* L'indépendance se paie d'une guerre. Une marche qui se retourne frappe aussitôt, et entraîne les autres mécontents. */
P.secede = function (v) {
  const V = this.players[v], s = V.suz, N = this.N, l = V.lien; if (!s) return tr('Vous ne servez personne.'); this.unbind(v); this.unpact(v, s);
  this.quarrel(v, s); this.arm(v, s); this.mood(s, v, -60); this.mood(v, s, -20); this.ev('revolte', { a: v, b: s, lien: l }); if (this.reign && this.reign.id === s) this.reign.rebel = v; this.sweep(); if (l !== 'marche') return null;
  for (const q of this.vassals(s)) if (q.kind !== 'human' && this.r(q.id, s) < -35 && this.rnd() < 0.6) this.secede(q.id);
  if (V.kind !== 'human') { V.think = Math.max(V.think, this.tick + 30); this.attack(v, s, V.pop * 0.5); } return null;
};

/* ---------- Ce que le suzerain peut exiger. why : '' si c'est possible, 'attente' (encore wait tours), 'or', ou une phrase ---------- */
P.lienInfo = function (s, v, lien) {
  const V = this.players[v], wait = Math.max(0, Math.ceil(V.lienT + R.lienWait / this.pace - this.tick)) || 0;
  return { wait, why: V.suz !== s ? tr('Il ne vous sert pas.') : V.lien === lien ? tr('C’est déjà son lien.') : wait ? 'attente' : lien === 'marche' && this.r(v, s) < R.liens.marche.trust ? tr('Il ne vous aime pas assez pour se battre à vos côtés.') : '' };
};
P.setLien = function (s, v, lien) {
  const o = this.lienInfo(s, v, lien), V = this.players[v]; if (o.why) return o.why; V.lien = lien; V.lienT = this.tick; if (lien === 'marche') { this.renounce(v); this.sweep(); }
  this.mood(v, s, R.lienMood[lien]); this.ev('lien', { a: s, b: v, lien }); return null;
};
P.levyInfo = function (s, v) {
  const V = this.players[v], gold = Math.floor(V.gold * R.levy), wait = Math.max(0, Math.ceil((V.levyT ?? V.since) + R.levyWait / this.pace - this.tick));
  return { gold, wait, why: V.suz !== s ? tr('Il ne vous sert pas.') : V.lien !== 'tribut' ? tr('Une marche doit ses hommes, pas son trésor.') : wait ? 'attente' : gold < 30 ? tr('Son trésor est vide.') : '' };
};
P.levy = function (s, v) { const o = this.levyInfo(s, v), V = this.players[v]; if (o.why) return o.why; V.gold -= o.gold; this.players[s].gold += o.gold; V.levyT = this.tick; this.mood(v, s, R.levyMood); this.ev('levee', { a: s, b: v, g: o.gold }); return null; };
/* Un royaume conquis dont il ne reste que des miettes, sans une ville : quelques cases entre des voisins en paix, que personne ne peut plus prendre. Il vivrait ainsi pour toujours, et occuperait une place de vassal.
   Au bout d'un moment il s'éteint, et chaque lopin revient au voisin qui l'entoure le plus ; à défaut à son suzerain. Jamais le joueur. */
R.miettes = { cells: 150, part: 0.03, wait: 300 };
P.crumbs = function () {
  const M = R.miettes, T = this.tick; for (const p of this.players) if (p && p.alive && p.cells && p.kind !== 'human' && !p.waiting) {
    if (p.cells >= Math.max(M.cells, p.peak * M.part) || p.cells > p.peak * 0.1 || this.blds.some(b => b && b.type === 'ville' && !b.ruin && b.owner === p.id)) { if (p.bout) p.bout = 0; continue; }
    if (!p.bout) p.bout = T; else if (T - p.bout >= M.wait) this.fade(p);
  }
};
P.fade = function (p) {
  const { owner, ter, nb, n } = this, id = p.id, vu = new Set(), lots = [], tous = {}; for (let s = 0; s < n && vu.size < p.cells; s++) { if (owner[s] !== id || ter[s] < 2 || vu.has(s)) continue;
    const L = [s], V = {}; vu.add(s); for (let h = 0; h < L.length; h++) for (const d of nb) { let j = L[h] + d; if (this.riv[j]) j = this.across(L[h], d); if (j < 0 || ter[j] < 2) continue; const o = owner[j]; if (o === id) { if (!vu.has(j)) { vu.add(j); L.push(j); } } else if (o) { V[o] = (V[o] || 0) + 1; tous[o] = (tous[o] || 0) + 1; } } lots.push([L, V]); }
  const plus = V => +(Object.entries(V).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] || [0])[0], tout = plus(tous) || p.suz; if (!tout) return; // seul sur son île, il y reste
  for (const [L, V] of lots) { const o = plus(V) || tout; for (const i of L) this.take(i, o); }
  this.attacks = this.attacks.filter(a => { if (a.to !== id) return true; this.players[a.from].pop += a.troops; return false; }); this.fall(p, this.hostile(tout, id) ? this.players[tout] : null);
};
P.annexCost = function (v) { const V = this.players[v], L = R.liens[V.lien] || R.liens.tribut; return Math.round((250 + V.cells * 0.05 + V.pop * 0.06) * L.cost / 10) * 10; };
P.annexInfo = function (s, v) {
  const V = this.players[v], L = R.liens[V.lien] || R.liens.tribut, cost = this.annexCost(v), wait = Math.max(0, Math.ceil(V.since + L.wait / this.pace - this.tick));
  return { cost, wait, why: V.suz !== s ? tr('Il ne vous sert pas.') : V.kind === 'human' ? tr('Il ne se laissera pas annexer.') : wait ? 'attente' : V.lien === 'marche' && this.r(v, s) < 0 ? tr('Une marche ne se livre qu’à un suzerain qu’elle aime.') : this.players[s].gold < cost ? 'or' : '' };
};
P.annex = function (s, v) {
  const S = this.players[s], V = this.players[v], o = this.annexInfo(s, v); if (o.why) return false; S.gold -= o.cost; S.pop += V.pop * 0.6; for (let i = 0; i < this.n; i++) if (this.owner[i] === v) this.take(i, s);
  for (const a of this.attacks) if (a.base === v && a.from !== v) a.base = s; // les secours partis de chez lui se battent maintenant sur nos terres
  this.unbind(v); this.fall(V, null); this.ev('annexion', { a: s, b: v }); this.survey(); return true;
};

/* ---------- Les hommes ---------- */
/* Le service d'un vassal : ce qu'il doit, ce qui est déjà en campagne, ce qu'il peut encore envoyer. Mécontent, il traîne les pieds. */
P.service = function (v) {
  const V = this.players[v], m = V.suz ? this.r(v, V.suz) : 0, will = V.kind === 'human' || m > -25 ? 1 : m > -55 ? 0.5 : 0; let out = 0; for (const a of this.attacks) if (a.from === v && a.sv) out += a.troops;
  const due = V.suz ? this.power(V) * R.liens[V.lien].service * will : 0; return { due, out, left: Math.max(0, Math.min(V.pop * 0.6, due - out)), will };
};
/* Ce qu'un royaume peut mener à l'attaque : ses hommes et le service de ses marches */
P.host = function (id) { let n = this.power(this.players[id]); for (const q of this.vassals(id)) if (q.lien === 'marche') n += this.service(q.id).due; return n; };
/* Ceux qui viendront s'il est attaqué par foe : [royaume, hommes] */
P.helpers = function (id, foe) {
  const p = this.players[id], S = p.suz && p.suz !== foe && this.players[p.suz], L = [];
  if (S) { const n = this.relievers(S); if (n > 50 && this.r(S.id, id) > -60 && !this.guilty(p, foe)) L.push([S, n]); }
  else if (!p.suz) for (const q of this.vassals(id)) if (q.id !== foe && q.lien === 'marche') { const n = this.service(q.id).left; if (n > 50) L.push([q, n]); }
  return L;
};
P.bulwark = function (id, foe) { return this.helpers(id, foe).reduce((n, h) => n + h[1], this.power(this.players[id])); };
/* Un suzerain au complet détache près de la moitié de ses hommes ; à bout de forces, presque rien */
P.relievers = function (S) { const f = Math.min(1, S.pop / S.cap); return f < 0.1 ? 0 : S.pop * Math.min(0.5, 0.12 + 0.45 * f); };

/* ---------- Le secours ---------- */
/* Chaque seconde : qui est attaqué, et qui lui doit secours */
P.oaths = function () {
  const T = this.tick, N = this.N, ps = this.players, W = new Map(); this.sweep(); if (!ps.some(p => p && p.suz)) return;
  for (const a of this.attacks) if (a.to) { const k = a.from * N + a.to; W.set(k, (W.get(k) || 0) + a.troops); }
  for (const [k, men] of W) {
    const C = ps[k / N | 0], V = ps[k % N]; if (V.suz && V.suz !== C.id) this.appeal(V, C, men);
    if (!V.suz) for (const M of this.vassals(V.id)) this.ban(M, V, C, men * 0.8);
    if (!C.suz) for (const M of this.vassals(C.id)) this.ban(M, C, V, men * 0.5);
  }
  for (const V of ps) if (V && V.suz) {
    if (V.ask && T > V.ask.t) this.refuse(V.id);
    // la guerre s'éloigne : le vassal secouru est reconnaissant
    for (const c in V.calls || {}) { const k = V.calls[c]; if (T - k.seen > R.hostile || !ps[c].alive || this.allied(V.id, +c)) { if (k.help) this.mood(V.id, V.suz, 10); delete V.calls[c]; } }
  }
};
/* Un vassal appelle son maître. k : { t0 début, seen dernier assaut, men hommes d'en face, own s'il a lui-même ouvert la guerre, come le maître est entré en guerre, help dernier renfort vu } */
P.appeal = function (V, C, men) {
  const T = this.tick, S = this.players[V.suz], v = V.id, c = C.id, L = V.calls || (V.calls = {}); let k = L[c]; const own = this.guilty(V, c) ? 1 : 0;
  if (!k) k = L[c] = { t0: T, seen: T, men: 0, own, help: 0 }; else if (T - k.seen > 300 / this.pace) { k.t0 = T; k.told = k.left = 0; } k.seen = T; k.men = men | 0; k.own = own;
  if (this.truce(S.id, c)) { k.t0 = T; return; } // la Trêve de Dieu excuse tout le monde
  if (S.kind === 'human') { if (!k.told) { k.told = 1; this.ev('appel', { a: v, b: S.id, c, n: k.men, own }); } } else if (!own && !k.come && this.r(S.id, v) > -60) this.join(S.id, v, c);
  if (this.attacks.some(a => a.from === S.id && a.to === c) || this.ships.some(s => s.from === S.id && this.owner[s.land] === c)) { k.help = T; return; }
  if (own || T - Math.max(k.t0, k.help) < R.patience / this.pace || T < (k.sulk || 0)) return;
  k.sulk = T + 100 / this.pace; this.mood(v, S.id, R.sulk); if (!k.left) { k.left = 1; this.ev('abandon', { a: v, b: S.id, c }); }
};
/* Le suzerain entre en guerre pour son vassal. S'il avait un pacte avec l'agresseur, c'est l'agresseur qui l'a vidé de son sens : pas de déshonneur. */
P.join = function (s, v, c) {
  const S = this.players[s], k = this.players[v].calls && this.players[v].calls[c]; this.unpact(s, c); this.arm(s, c); if (k && k.come) return; if (k) k.come = this.tick;
  this.mood(c, s, -20); this.mood(v, s, 10); this.ev('secours', { a: s, b: v, c }); if (S.kind !== 'human') S.think = Math.min(S.think, this.tick + (15 + this.rnd() * 25) / this.pace | 0);
};
/* Par où porter secours : sa propre frontière, sinon la terre du vassal, sinon la mer. Rend [hommes partis, chemin] ou null. */
P.relief = function (s, v, c, n) {
  const S = this.players[s], C = this.players[c], p0 = S.pop, f = this.attacks.filter(a => a.from === c && a.to === v).sort((a, b) => b.troops - a.troops)[0], at = f ? [f.cx, f.cy] : [this.players[v].cx, this.players[v].cy];
  for (const b of [s, v]) {
    if (this.borders(b, c) < (b === s ? 8 : 1)) continue;
    // l'ennemi est tout près : une flèche le prend de flanc, à la racine de sa percée. Sinon, toute la frontière avance.
    const F = this.front(b, c, at[0], at[1]); let way = null; if (F && Math.hypot(F[0] - at[0], F[1] - at[1]) < 90) { let to = f && f.path ? f.path[0] : at; if (Math.hypot(to[0] - F[0], to[1] - F[1]) < 8) to = [C.cx, C.cy]; const d = Math.hypot(to[0] - F[0], to[1] - F[1]) || 1, l = Math.min(1, this.stretch(s, c, n) / d); way = [F, [F[0] + (to[0] - F[0]) * l, F[1] + (to[1] - F[1]) * l]]; }
    if (way && this.attack(s, c, n, way, b) || this.attack(s, c, n, null, b)) return [Math.round(p0 - S.pop), b === s ? 'terre' : 'vassal'];
  }
  if (this.tick < (S.seaT || 0) || n < 50 || !this.hasPort(s) && S.gold < R.fleetGold) return null; if (S.kind !== 'human') S.seaT = this.tick + 600 / this.pace;
  const i = this.shore(at[0] | 0, at[1] | 0, o => o === c, 90), r = i != null && this.fleetRoute(s, i % this.w, (i / this.w) | 0); return r && r.to === c && !this.fleet(s, 0, 0, n, r) ? [Math.round(p0 - S.pop), 'mer'] : null;
};
/* Voler au secours d'un vassal, sur ordre du joueur : [vrai, hommes, chemin] ou [faux, raison] */
P.defend = function (s, v, c, n) {
  const V = this.players[v], C = this.players[c]; if (V.suz !== s || !V.alive) return [false, tr('Il ne vous sert plus.')]; if (!C || !C.alive || this.lord(c) === s) return [false, tr('Cette guerre est finie.')];
  if (this.truce(s, c)) return [false, tr('La Trêve de Dieu tient encore.')]; if (n < 10) return [false, tr('Trop peu d’hommes. Laissez votre population grandir.')];
  this.join(s, v, c); const r = this.relief(s, v, c, n); return r ? [true, ...r] : [false, tr('Aucun chemin vers l’ennemi, ni par la terre ni par la mer.')];
};
/* L'ordinateur suzerain envoie ses hommes, par vagues, à la mesure du danger et de ses forces */
P.succour = function (p) {
  const T = this.tick, can = this.relievers(p); if (can < 50) return false; let b = null;
  for (const V of this.vassals(p.id)) for (const c in V.calls || {}) { const k = V.calls[c]; if (k.come && T - k.seen < 40 && T >= (k.skip || 0) && this.players[c].alive && !this.allied(p.id, +c) && !this.truce(p.id, +c) && (!b || k.men > b[2].men)) b = [V.id, +c, k]; }
  if (!b) return false; const [v, c, k] = b; let out = 0; for (const a of this.attacks) if (a.from === p.id && a.to === c) out += a.troops; const n = Math.min(can, k.men * 1.35 + 80 - out); if (n < Math.max(50, out * 0.2)) return false;
  const r = this.relief(p.id, v, c, n); if (r) k.help = T; else k.skip = T + 250 / this.pace; return !!r;
};

/* ---------- Le ban : les vassaux qui marchent avec leur suzerain ---------- */
/* Une marche suit son suzerain, à l'attaque comme à la défense, et lui seul. Un tributaire ne bouge que si l'ennemi est aussi le sien. */
P.ban = function (M, S, C, want) {
  const T = this.tick, m = M.id, c = C.id; if (m === c || T < (M.banT || 0) || !C.alive || this.lord(c) === S.id || M.lien === 'tribut' && !this.hostile(m, c) || this.truce(m, c) || M.pop < M.cap * 0.15) return;
  if (this.attacks.some(a => a.to === m && a.troops > M.pop * 0.35)) return; // assailli chez lui, il a mieux à faire
  const o = this.service(m), n = Math.min(o.left, want) | 0; if (n < 40 || n < Math.min(o.due, want) * 0.3) return; // de vrais contingents, pas des poignées d'hommes
  if (M.kind === 'human') { M.banT = T + 700 / this.pace; M.ask = { c, n, t: T + 600 / this.pace }; this.ev('appel', { a: S.id, b: m, c, n, ban: 1 }); return; }
  M.banT = T + 150 / this.pace; this.contingent(m, c, n);
};
/* Le contingent part : dans la flèche du suzerain, sinon par sa propre frontière, sinon depuis la terre du suzerain */
P.contingent = function (m, c, n) {
  const M = this.players[m], s = M.suz, p0 = M.pop, had = new Set(this.attacks), L = this.attacks.filter(a => a.from === s && a.to === c && a.base === s && a.path && !a.end && a.u < a.len * 0.6).sort((a, b) => b.troops - a.troops)[0];
  if (this.allied(m, c)) { if (this.dip(m) === m) return 0; this.unpact(m, c); } if (!this.hostile(m, c)) this.mood(c, m, -20); this.arm(m, c);
  const a = L && this.attack(m, c, n, L.path.map(q => [q[0], q[1]]), s) || this.borders(m, c) >= 8 && this.attack(m, c, n) || this.borders(s, c) > 0 && this.attack(m, c, n, null, s); if (!a) return 0;
  if (!had.has(a)) a.sv = s; const k = Math.round(p0 - M.pop); this.ev('renfort', { a: m, b: s, c, n: k }); return k;
};
/* Réponse du joueur vassal à l'appel de son suzerain */
P.heed = function (m) { const M = this.players[m], q = M.ask; M.ask = null; if (!q || !M.suz || !this.players[q.c].alive) return 0; const n = this.contingent(m, q.c, Math.min(q.n, M.pop * 0.6)); if (n) this.mood(M.suz, m, 8); return n; };
P.refuse = function (m) { const M = this.players[m]; if (!M.ask) return; M.ask = null; if (M.suz) { this.mood(M.suz, m, -14); this.ev('refus', { a: m, b: M.suz }); } };

/* ---------- Tribut, humeur, révolte ---------- */
/* Tous les dix tours : ce que chaque vassal verse à son suzerain */
P.tributes = function () { const ps = this.players; for (const p of ps) if (p && p.alive && p.suz) { const t = p.gross * R.liens[p.lien].tribute; p.trib -= t; ps[p.suz].trib += t; } };
/* Danger de révolte, de 0 à 1 : il faut un vassal mécontent et un maître affaibli, ou une ligue contre ce maître (tempt, dans victoire.js) */
P.unrest = function (v) { return Math.max(this.waver(v), this.tempt(v)); };
/* Un maître plus faible que lui n'est plus un maître. */
P.waver = function (v) {
  const V = this.players[v], S = this.players[V.suz]; if (!V.suz) return 0; const L = R.liens[V.lien]; let n = this.power(S); for (const q of this.vassals(S.id)) if (q.id !== v && q.lien === 'marche') n += this.service(q.id).due;
  const q = n / Math.max(1, this.power(V)), lim = this.r(v, S.id) > 25 ? 0.8 : 1.05; if (q < lim || S.cells < V.cells * 0.8) return 1; return Math.max(0, Math.min(1, (-20 - this.r(v, S.id)) / 50)) * Math.max(0, Math.min(1, (L.hold - q) / (L.hold - 1.05)));
};
/* Toutes les dix secondes : les humeurs glissent, les liens se défont */
P.bonds = function () {
  for (const p of this.players) if (p && p.alive && p.suz) { if (!this.players[p.suz].alive) { this.unbind(p.id); continue; } this.mood(p.id, p.suz, R.liens[p.lien].drift); if (p.kind === 'human') continue;
    // on ne trahit pas un maître qui se bat pour vous ; et il faut le voir faible un moment, pas le temps d'une bataille
    let aid = false; for (const c in p.calls || {}) if (this.tick - p.calls[c].help < 600) aid = true; const u = aid ? 0 : this.waver(p.id); p.doubt = u >= 1 ? (p.doubt || 0) + 1 : 0; if (p.doubt > 2 || u < 1 && this.rnd() < Math.max(u * 0.35, aid ? 0 : this.tempt(p.id) * R.ligue.rebel * this.pace)) this.secede(p.id); }
};

/* ---------- Le souverain ordinateur et son domaine ---------- */
/* Marche face à un voisin dangereux ou pour un conquérant, tribut sinon */
P.choice = function (p, q) {
  let s = (p.trait.bold - 1.05) * 1.6; for (let b = 1; b < this.N; b++) { const o = this.players[b]; if (b === p.id || b === q.id || !o.alive || !this.borders(q.id, b) || this.lord(b) === p.id || this.allied(p.id, b)) continue; s += Math.min(1, this.power(o) / Math.max(1, this.power(p))) * (this.hostile(p.id, b) ? 1.2 : 0.6); } if (p.gold < 400) s -= 0.3;
  return s > 0.55 ? 'marche' : 'tribut';
};
/* Demander l'hommage, sous le lien voulu ou à défaut l'autre */
P.subdue = function (p, q) { const l = this.choice(p, q); for (const k of [l, l === 'marche' ? 'tribut' : 'marche']) if (this.vassalAnswer(p.id, q.id, k)[0]) return this.demandVassal(p.id, q.id, k)[0]; return false; };
/* Soigner ses vassaux : apaiser, lever l'aide, changer un lien, annexer. pent : enfermé par ses vassaux, il annexe même un royaume, si son trésor le permet */
P.steward = function (p, pent) {
  const L = this.vassals(p.id); if (!L.length) return; let V = L[(this.rnd() * L.length) | 0]; if (this.reign && this.reign.id === p.id) for (const q of L) if (q.kind !== 'human' && this.unrest(q.id) > this.unrest(V.id)) V = q; /* il règne : d'abord le plus tenté de partir */ const v = V.id, u = V.kind === 'human' ? 0 : this.unrest(v);
  if (u > 0.1 && p.gold > 500) return void this.gift(p.id, v, 150);
  if (V.lien === 'tribut' && p.gold < 350 && this.r(v, p.id) > -30 && u < 0.05 && this.levyInfo(p.id, v).gold > 120) return void this.levy(p.id, v);
  const o = this.annexInfo(p.id, v); if ((V.kind === 'minor' || pent) && !o.why && p.gold > o.cost * (V.kind === 'minor' ? 2.5 : 1.5)) return void this.annex(p.id, v);
  const l = this.choice(p, V); if (l === 'marche' && V.lien !== l && V.kind !== 'human') this.setLien(p.id, v, l);
};
/* Un roi aux abois cherche un protecteur, ou plie devant son vainqueur */
P.plead = function (p, foes) {
  let men = 0; for (const f of foes) men += f.troops; if (p.suz || p.kind !== 'kingdom' || men < p.pop * 1.1 || p.cells > (p.peak || 0) * 0.75 || this.rnd() > 0.03 + 0.06 * p.trait.loyal) return false; let b = null, bs = -1e9;
  for (let k = 1; k < this.N; k++) { const q = this.players[k]; if (k === p.id || !q.alive || q.kind === 'minor' || !this.borders(p.id, k) || this.zeal(p.id, k) > 0.3 || !this.homageAnswer(p.id, k)[0]) continue; const s = this.r(p.id, k) + 20 * Math.min(3, this.power(q) / Math.max(1, this.power(p))) + (foes.some(f => f.from === k) ? 15 : 0); if (s > bs) { bs = s; b = q; } }
  return !!b && this.offerHomage(p.id, b.id, this.r(p.id, b.id) > -10 ? 'marche' : 'tribut')[0];
};
})(typeof self !== 'undefined' ? self : globalThis);
