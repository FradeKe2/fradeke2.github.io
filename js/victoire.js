/* Féodalis — la fin de partie : tenir sa part des terres assez longtemps, sous les yeux de tous, et la ligue de ceux qui n'en veulent pas. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype;

/* R.win : part des terres à tenir, vassaux compris. hold : durée du règne, en tours, divisée par le rythme de la partie ;
   last : dernière ligne droite, annoncée à tous ; again : le temps de souffler avant de recommencer un règne brisé, pour qu'une part qui oscille autour de 60 % n'annonce pas un règne toutes les deux secondes ; plate : à cette part des terres du but, on suit un royaume de près */
R.regne = { hold: 3000, last: 600, again: 600, plate: 0.15 };
/* La ligue contre celui qui va gagner. form, quit : part des terres où elle se forme, puis se défait. min : il faut être plusieurs.
   ardeur : au loin, au bord du règne, pendant le règne, la dernière ligne droite. zeal : ce qu'il en reste selon la difficulté (R.diff).
   front : tant de fois les forces du roi visé, à pleine ardeur ; au-delà, nul n'ose davantage que d'habitude. rebel : chance qu'un vassal tenté se révolte, toutes les dix secondes.
   lasse : ce qu'il reste d'ardeur après chaque règne cassé (plus court que brief, il compte moins). Le règne cassé, la ligue se défait et souffle un moment (rest) ; la paix entre ses rois ne tient plus que paix tours.
   told : une ligue qui se reforme contre le même roi n'est pas annoncée de nouveau avant ce temps. ami : humeur au-delà de laquelle un roi reste en dehors, avant puis pendant le règne */
R.ligue = { form: 0.45, quit: 0.4, min: 2, ardeur: [0.05, 0.2, 0.8, 1], zeal: [0.5, 0.7, 0.9, 1], front: 1.6, rebel: 0.018, lasse: 0.5, brief: 900, rest: 3000, paix: 600, told: 6000, ami: [40, 75] };
/* La lassitude des guerres, pour que toute partie finisse : entre ces deux moments (en tours, au rythme « Campagne »), les rois cessent peu à peu de s'acharner sur le plus grand d'entre eux (chef), puis de se liguer (ligue) ; et la part des terres à tenir descend, point par point, de R.win à R.least (terres) */
R.usure = { chef: [30000, 45000], terres: [42000, 66000], ligue: [54000, 72000] }; R.least = 0.4;
P.wane = function (k) { const [a, b] = R.usure[k]; return Math.max(0, Math.min(1, (this.tick * this.pace - a) / (b - a))); };
/* La part des terres à tenir aujourd'hui, toujours un nombre entier de centièmes */
P.bar = function () { return Math.round(R.win * 100 - Math.floor(Math.max(0, R.win - R.least) * 100 * this.wane('terres') + 1e-6)) / 100; };

P.share = function (id) { return this.realm(id) / this.landTotal; };
P.reignTime = function () { return Math.round(R.regne.hold / this.pace); };
/* Tours qu'il reste à tenir au royaume qui règne, ou à celui qui commencerait maintenant */
P.reignLeft = function () { return this.reign ? Math.max(0, this.reignTime() - (this.tick - this.reign.t0)) : this.reignTime(); };
/* Tours à attendre avant qu'un nouveau règne puisse commencer, après un règne brisé */
P.reignWait = function () { const Q = this.past; return Q.t && !this.reign ? Math.max(0, Math.ceil(Q.t + R.regne.again / this.pace - this.tick)) : 0; };
/* Tous les vingt tours. this.reign : { id, t0, last } quand un royaume tient assez de terres. Une fois la partie gagnée (this.crowned), le monde continue sans nouveau vainqueur ni ligue.
   Un règne se brise (« dechu », why) quand la part redescend ('terres'), quand un vassal se révolte ('revolte', même s'il reste assez de terres : on recommence de zéro), quand le roi plie le genou ('hommage') ou disparaît ('chute'). */
P.reigns = function () {
  if (this.crowned) return; const ps = this.players, T = this.tick, C = new Float64Array(ps.length), free = []; let W = this.reign, top = 0, up = false;
  for (const p of ps) if (p && p.alive) { C[p.suz || p.id] += p.cells; if (!p.suz) free.push(p); }
  for (const p of free) if (p.kind !== 'minor' && (!top || C[p.id] > C[top] || C[p.id] === C[top] && W && W.id === p.id)) top = p.id; // à égalité, celui qui règne reste devant
  const but = this.bar(), holds = id => C[id] / this.landTotal >= but, bas = but >= R.win ? 0 : but > R.least ? 1 : 2; if (bas > (this.past.bas || 0)) { this.past.bas = bas; this.ev('lasse', { bar: but, bas }); }
  if (W) { const p = ps[W.id], why = !p.alive ? 'chute' : p.suz ? 'hommage' : !holds(W.id) ? 'terres' : W.rebel ? 'revolte' : ''; if (why) { const held = T - W.t0; this.reign = null; const Q = this.past; Q.n += Math.max(0.25, Math.min(1, held * this.pace / R.ligue.brief)); Q.t = T; Q.id = W.id; this.disband(1); this.ev('dechu', { a: W.id, held, why: why === 'terres' && W.rebel ? 'revolte' : why, v: W.rebel || 0 }); } }
  if (free.length === 1 && T > 100) return this.crown(free[0].id); // le dernier debout, même sans tenir 60 %
  if (!this.reign && top && holds(top) && (top !== this.past.id || !this.reignWait())) { this.reign = { id: top, t0: T, last: 0 }; this.ev('regne', { a: top, left: this.reignLeft() }); up = true; }
  if (W = this.reign) { const left = this.reignLeft(); if (!left) return this.crown(W.id); if (!W.last && left <= R.regne.last / this.pace) { W.last = 1; this.ev('sacre', { a: W.id, left }); up = true; } }
  this.leagues(top, C); if (up) this.rouse();
};
P.crown = function (id) { this.over = this.crowned = { winner: id, tick: this.tick }; this.reign = this.league = null; this.ev('victoire', { a: id }); };
/* Continuer à jouer après la victoire de quelqu'un */
P.goOn = function () { this.over = null; };

/* ---------- La ligue ---------- */
/* this.league : { id, t0, ids, heat, men, out, want }. ids : les rois ligués ; heat : leur ardeur, de 0 à 1 ; men : tout ce qu'ils peuvent mener ensemble ; out : leurs hommes déjà lancés contre lui ; want : ce qu'ils osent y mettre.
   this.past : { n, t, id, told }, combien de règnes cassés, quand et pour qui le dernier ; told[id] : quand on a annoncé la dernière ligue contre ce roi ; bas : 1 quand on a annoncé que la part à tenir baisse, 2 quand elle ne baissera plus */
P.leagues = function (top, C) {
  const F = R.ligue, ps = this.players, T = this.tick, W = this.reign, s = top ? C[top] / this.landTotal : 0; let G = this.league;
  if (G && (G.id !== top || s < F.quit || this.grit() < 0.2)) { this.disband(); G = null; } if (!G && (s < F.form || !W && this.past.n && T - this.past.t < F.rest / this.pace || this.grit() < 0.2)) return;
  const keep = F.ami[W ? 1 : 0], ids = ps.filter(p => p && p.alive && !p.suz && p.kind === 'kingdom' && p.id !== top && this.r(p.id, top) < keep + (G && G.ids.includes(p.id) ? 15 : 0)).map(p => p.id);
  if (!G) { if (ids.length < F.min) return; G = this.league = { id: top, t0: T, ids }; const D = this.past.told = this.past.told || {}; if (!(T - D[top] <= F.told / this.pace)) { D[top] = T; this.ev('ligue', { a: top, n: ids.length, ids: ids.slice() }); } } else if (!ids.length) return this.disband();
  G.ids = ids; G.men = Math.round(ids.reduce((n, k) => n + this.host(k), 0)); G.heat = this.ardour(s); G.want = Math.round(G.heat * F.front * this.host(top)); G.out = 0; for (const a of this.attacks) if (a.to && this.lord(a.to) === top && ids.includes(this.lord(a.from))) G.out += a.troops;
};
/* Ce qu'il reste d'élan pour une ligue : il s'use à chaque règne cassé, puis avec les années. Sous un cinquième, plus personne n'y croit. */
P.grit = function () { return Math.pow(R.ligue.lasse, this.past.n) * (1 - this.wane('ligue')); };
/* La ligue se défait : la paix entre ses rois ne dure plus qu'une minute, et chacun retourne à ses querelles. home : le règne est cassé, ils ont ce qu'ils voulaient, leurs armées rentrent. */
P.disband = function (home) {
  const G = this.league, N = this.N, t = this.tick + R.ligue.paix / this.pace | 0; this.league = null; if (!G) return;
  if (home) this.attacks = this.attacks.filter(a => { if (!a.to || this.lord(a.to) !== G.id || !G.ids.includes(this.lord(a.from)) || this.players[a.from].kind === 'human') return true; this.players[a.from].pop += a.troops; return false; });
  for (const a of G.ids) for (const b of G.ids) if (this.pact[a * N + b] > t) this.pact[a * N + b] = t;
};
/* Un moment après son règne cassé, il ne fait plus peur : on l'attaque ni plus ni moins qu'un autre */
P.spared = function (id) { const Q = this.past; return Q.n > 0 && this.lord(id) === Q.id && this.tick - Q.t < R.ligue.rest / this.pace; };
P.ardour = function (s) {
  const F = R.ligue, [a, b, c, d] = F.ardeur, W = this.reign, h = W ? W.last ? d : c : a + (b - a) * Math.max(0, Math.min(1, (s - F.form) / Math.max(0.01, this.bar() - F.form)));
  return h * F.zeal[this.opt.diff] * this.grit();
};
/* Ce que ce roi met d'ardeur contre celui-là, ou contre un de ses vassaux : 0 s'ils ne sont pas pris dans la même ligue */
P.zeal = function (id, foe) { const G = this.league; return G && foe && this.lord(foe) === G.id && G.ids.includes(id) ? G.heat || 0 : 0; };
P.leagued = function (a, b) { const G = this.league; return !!G && G.ids.includes(this.lord(a)) && G.ids.includes(this.lord(b)); };
/* Un règne commence, ou s'achève : ceux qui se battaient entre eux font la paix, et tous se remettent en selle sans attendre leur tour */
P.rouse = function () {
  if (!this.league) return; const roi = id => this.players[id].kind !== 'human'; for (const a of this.attacks.slice()) if (a.to && this.leagued(a.from, a.to) && !this.allied(a.from, a.to) && roi(a.from) && roi(a.to)) this.setPact(this.dip(a.from), this.dip(a.to));
  for (const k of this.league.ids) { const p = this.players[k]; p.think = Math.min(p.think, this.tick + (10 + this.rnd() * 60) / this.pace | 0); }
};
/* Un roi ligué parle à ses voisins : la paix avec les autres, et pendant le règne il se dédit du pacte qui le lie au plus fort, s'il n'est ni loyal ni son ami. Les ligués ne le tiennent pas pour parjure. */
P.pledge = function (p, ns) {
  const G = this.league, h = G.heat, t = G.id; if (this.reign && this.pact[p.id * this.N + t] > this.tick && this.r(p.id, t) < 40 && p.trait.loyal < h * 0.8 && this.rnd() < 0.3) { this.breakPact(p.id, t); for (const k of G.ids) if (k !== p.id) this.mood(k, p.id, 18); }
  const L = ns.filter(([q]) => G.ids.includes(q.id) && !this.allied(p.id, q.id)); if (L.length && this.rnd() < h * 0.2) this.offerPact(p.id, L[this.rnd() * L.length | 0][0].id);
};
/* Ce qui pousse un vassal du plus fort à le lâcher, de 0 à 1 : sa rancune, son peu de loyauté et l'ardeur de la ligue. La peur ne le tient plus, il n'est plus seul. */
P.tempt = function (v) { const G = this.league, V = this.players[v]; return !G || V.suz !== G.id ? 0 : Math.min(0.95, G.heat * Math.max(0, Math.min(1, (20 * G.heat - 10 - 20 * V.trait.loyal - this.r(v, G.id)) / 40))); };
})(typeof self !== 'undefined' ? self : globalThis);
