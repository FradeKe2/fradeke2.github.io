/* Féodalis — les comptes du commerce : ce que rapporte chaque route, chaque ville, chaque voisin ;
   les navires qui rentrent ou se perdent ; l'entente qui naît entre deux royaumes à force de commercer. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype;

/* Les livraisons des dernières minutes, pour tous les royaumes. span : tours gardés, divisés par le rythme de la partie ; keep : tours pendant lesquels un grand livre resservira tel quel */
R.compte = { span: 1800, keep: 10 };
/* Commercer rapproche. step : ce que vaut une pièce d'or échangée, en points d'humeur, de moins en moins à mesure qu'on approche de max. Cette part de l'humeur s'use comme le reste : il faut commercer beaucoup, et longtemps. */
R.entente = { step: 0.06, max: 40, wear: 0.985 };

/* ---------- Livraisons ---------- */
/* Ouvrir les livres. since : le tour où l'on a commencé à compter */
P.books = function () { this.deals = []; this.ties = new Map(); this.since = 0; this.kept = new Map(); };
/* Une livraison arrive. a, b : villes de départ et d'arrivée ; ida, idb : leurs maîtres à cet instant ; mer : 1 par bateau ; gold : l'or que touche chacun des deux royaumes ; r : numéro de la route, -1 en mer */
P.deal = function (a, b, ida, idb, gold, mer, r = -1) { this.deals.push([this.tick, a, b, ida, idb, gold, mer ? 1 : 0, r]); for (const id of ida === idb ? [ida] : [ida, idb]) { const p = this.players[id]; p.sold = (p.sold || 0) + gold; } if (ida !== idb) this.warm(ida, idb, gold); };
/* Une caravane ou un navire perdu en route : combien, et pour quelle valeur. i : la case où cela se passe */
P.lose = function (id, gold, i) { const p = this.players[id]; if (!p) return; p.missed = (p.missed || 0) + 1; p.gone = (p.gone || 0) + (gold || 0); if (p.kind === 'human' && p.alive && i != null) this.ev('commerce', { g: -gold, i }); };
/* Un navire touche au port. Il se vend au maître du port à cet instant ; il est perdu si la guerre, le feu ou la ruine du port l'attendaient, ou si son royaume n'est plus. */
P.berth = function (s) {
  const c = this.blds[s.kb], b = c ? c.owner : 0, i = s.path[s.path.length - 1]; if (!b || !c.bld.port || c.ruin || !this.players[s.a].alive || this.hostile(s.a, b)) return this.lose(s.a, s.gold, i);
  for (const id of s.a === b ? [s.a] : [s.a, b]) { const p = this.players[id]; p.gold += s.gold; if (p.kind === 'human') this.ev('commerce', { g: s.gold, i }); } this.deal(s.ka, s.kb, s.a, b, s.gold, 1);
};
/* Tous les vingt tours : on oublie les vieilles livraisons, et l'entente s'use */
P.audit = function () { const t = this.tick - R.compte.span / this.pace; let k = 0; while (k < this.deals.length && this.deals[k][0] < t) k++; if (k) this.deals.splice(0, k); if (this.tick % 100 === 0) for (const [q, v] of this.ties) if (v < 0.05) this.ties.delete(q); else this.ties.set(q, v * R.entente.wear); };

/* ---------- L'entente ---------- */
P.warm = function (a, b, gold) { const k = this.pair(a, b), v = this.ties.get(k) || 0, d = Math.min(R.entente.max, R.entente.step * gold) * (1 - v / R.entente.max); if (!(d > 0)) return; this.ties.set(k, v + d); this.mood(a, b, d); this.mood(b, a, d); };
/* Ce que l'humeur entre deux royaumes doit à leur commerce, de 0 à R.entente.max */
P.tie = function (a, b) { return this.ties.get(this.pair(a, b)) || 0; };

/* ---------- La mer ---------- */
/* La ligne de mer d'un port à l'autre, ou null. La carte ne change pas : on la garde, et le retour suit l'aller. */
P.chart = function (a, b) { const M = this.routes, k = a + ':' + b; let r = M.get(k); if (r === undefined) { const t = M.get(b + ':' + a); r = t ? t.slice().reverse() : t === null ? null : this.bfs([this.blds[b].dock], j => j === this.blds[a].dock); M.set(k, r); } return r; };
/* La même route, sans jamais figer l'image : connue, on la rend ; sinon on la met à l'étude (undefined) et `pilote` la cherche un peu à chaque tour. `part` : un navire attend au quai. */
P.cap = function (a, b, part) {
  const M = this.routes, r = M.get(a + ':' + b); if (r !== undefined) return r; if (M.get(b + ':' + a) !== undefined) return this.chart(a, b);
  const L = this.caps = this.caps || [], q = L.find(q => q.a === a && q.b === b || q.a === b && q.b === a); if (!q) L.push({ a, b, part: part ? [[a, b]] : [], S: null }); else if (part && q.part.length < 2) q.part.push([a, b]);
};
P.pilote = function (cases = 15000) {
  const q = this.caps && this.caps[0]; if (!q) return; const A = this.blds[q.a], B = this.blds[q.b]; if (!A || !B || !(A.dock >= 0) || !(B.dock >= 0)) return void this.caps.shift(); q.S = q.S || this.sonde(B.dock, A.dock);
  const r = this.vogue(q.S, cases); if (r === undefined) return; this.caps.shift(); this.routes.set(q.a + ':' + q.b, r); for (const [k, o] of q.part) this.appareille(k, o);
};
/* Un navire marchand quitte le port k pour le port o */
P.appareille = function (k, o) {
  const b = this.blds[k], c = this.blds[o]; if (!b || !c || b.ruin || c.ruin || !b.owner || !c.owner || !b.bld.port || !c.bld.port || this.hostile(b.owner, c.owner) || this.seaOf(b.dock) !== this.seaOf(c.dock)) return; const r = this.cap(k, o, true); if (!r || r.length <= 8) return;
  this.traders.push({ a: b.owner, b: c.owner, ka: k, kb: o, path: r, p: 0, v: 0.55, gold: Math.round(8 + r.length * 0.06) }); b.trade += 1; c.trade += 1;
};
/* Les mers séparées portent des numéros différents. Compté une fois, à la première question. */
P.seaOf = function (i) {
  if (!this.seas) { const { n, w, ter } = this, L = this.seas = new Uint16Array(n), Q = new Int32Array(n), D = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]; let c = 0; for (let s = 0; s < n; s++) { if (ter[s] || L[s]) continue; let h = 0, t = 1; Q[0] = s; L[s] = ++c; while (h < t) { const j = Q[h++], x = j % w; for (const d of D) { const q = j + d; if (q < 0 || q >= n || L[q] || ter[q] || Math.abs(q % w - x) > 1) continue; L[q] = c; Q[t++] = q; } } if (c > 65000) break; } }
  return i >= 0 ? this.seas[i] : 0;
};
/* Les ports du monde entier qui arment des navires en ce moment */
P.havens = function () { const L = []; this.blds.forEach((b, k) => { if (b && b.type === 'ville' && b.owner && b.bld.port && b.dock >= 0 && !b.ruin) L.push(k); }); return L; };
/* À vol de mouette, avec un détour pour les caps : la longueur probable d'une ligne */
P.lieues = function (a, b) { const w = this.w; return 1.3 * Math.max(Math.abs(a.dock % w - b.dock % w), Math.abs((a.dock / w | 0) - (b.dock / w | 0))); };
/* Ce qu'un port ouvre, ou ouvrirait, à une ville. n : cités en paix sur la même mer ; own : à ce royaume ; neuf : celles avec qui il ne commerce pas encore ; shut : fermées par la guerre ; gold : l'or qu'on peut en attendre par minute.
   Chaque navire part vers un port tiré au sort dans le monde entier (towns.js) : ce compte refait le même tirage. */
P.haven = function (id, k) {
  const c = this.blds[k], o = { n: 0, own: 0, neuf: 0, shut: 0, gold: 0 }; if (!c || c.dock < 0) return o; const sea = this.seaOf(c.dock), H = this.havens().filter(q => q !== k), near = H.filter(q => this.seaOf(this.blds[q].dock) === sea), sent = l => 600 / (420 / l + 75), has = near.some(q => this.blds[q].owner === id), road = new Set();
  for (const r of this.roads) if (r.lv) for (const [x, y] of [[r.a, r.b], [r.b, r.a]]) if (this.blds[x].owner === id) road.add(y);
  for (const q of near) { const b = this.blds[q], d = this.lieues(c, b); if (d <= 8) continue; if (this.hostile(id, b.owner)) { o.shut++; continue; } o.n++; if (b.owner === id) o.own++; else if (!has && !road.has(q)) o.neuf++; o.gold += (sent(Math.max(1, c.bld.port)) + sent(b.bld.port)) / (H.length + 1) * (8 + d * 0.06); }
  return o;
};

/* ---------- Le grand livre d'un royaume ----------
   L'or est donné par minute de jeu. why dit pourquoi une ville, une route ou une ligne ne rapporte rien ; a est toujours une ville à soi, b l'autre bout. */
P.ledger = function (id, fresh) {
  const T = this.tick, old = this.kept.get(id); if (old && !fresh && T >= old.tick && T - old.tick < R.compte.keep) return old;
  const S = R.compte.span / this.pace, m = 600 / Math.min(S, Math.max(600, T - this.since)), p = this.players[id], B = this.blds, mine = k => !!B[k] && B[k].owner === id, foe = (x, y) => this.hostile(B[x].owner, B[y].owner);
  const o = { tick: T, gold: 0, land: 0, sea: 0, share: 0, sold: Math.round(p.sold || 0), missed: p.missed || 0, gone: Math.round(p.gone || 0), out: 0, ships: 0, ports: 0, towns: [], partners: [], roads: [], lines: [] }, V = new Map(), Q = new Map(), W = new Map(), L = new Map();
  const who = w => { let q = Q.get(w); if (!q) Q.set(w, q = { id: w, gold: 0, n: 0, open: 0, shut: 0, out: 0, tie: w === id ? 0 : this.tie(id, w), why: '' }); return q; };
  const line = (x, y) => { if (!mine(x)) [x, y] = [y, x]; if (!mine(x) || !B[y]) return null; if (mine(y) && y < x) [x, y] = [y, x]; const k = x * 65536 + y; let q = L.get(k); if (!q) { const c = B[y]; L.set(k, q = { a: x, b: y, gold: 0, n: 0, out: 0, why: !c.owner ? 'libre' : foe(x, y) ? 'guerre' : B[x].ruin || c.ruin ? 'ruine' : !B[x].bld.port || !c.bld.port ? 'port' : '' }); } return q; };
  B.forEach((b, k) => { if (!b || b.owner !== id || b.type !== 'ville') return; V.set(k, { k, gold: 0, n: 0, out: 0, links: 0, port: b.bld.port, why: '' }); if (b.bld.port && !b.ruin) o.ports++; });
  // les routes de terre
  this.roads.forEach((r, i) => { if (!mine(r.a) && !mine(r.b)) return; const [a, b] = mine(r.a) ? [r.a, r.b] : [r.b, r.a], q = { r: i, a, b, lv: r.lv, gold: 0, n: 0, out: 0, why: !B[b].owner ? 'libre' : foe(a, b) ? 'guerre' : B[a].ruin || B[b].ruin ? 'ruine' : !r.lv ? 'chantier' : '' }; W.set(i, q); o.roads.push(q); });
  // ce qui est arrivé : chaque ville est créditée si elle était à nous ce jour-là ; entre deux villes à nous, l'or n'est compté qu'une fois
  for (const [t, a, b, ia, ib, g, mer, r] of this.deals) {
    if (ia !== id && ib !== id || t < T - S) continue; const v = g * m, both = ia === ib; o.gold += v; o[mer ? 'sea' : 'land'] += v; for (const [k, w] of [[a, ia], [b, ib]]) { const c = w === id && V.get(k); if (c) { c.gold += both ? v / 2 : v; c.n++; } }
    const q = who(ia === id ? ib : ia); q.gold += v; q.n++; const l = mer ? line(a, b) : W.get(r); if (l) { l.gold += v; l.n++; }
  }
  // ce qui est en chemin
  const go = (x, y, l) => { for (const k of [x, y]) { const c = V.get(k); if (c) c.out++; } if (l) l.out++; };
  for (const c of this.caras) if (mine(c.a) || mine(c.b)) { o.out++; go(c.a, c.b, W.get(c.r)); } for (const s of this.traders) if (s.a === id || mine(s.kb)) { o.ships++; go(s.ka, s.kb, line(s.ka, s.kb)); }
  // les ports que la guerre nous ferme : un par cité ennemie, depuis le nôtre qui en est le plus proche
  const H = o.ports ? this.havens() : [], ours = H.filter(mine), seas = new Map(); for (const k of H) if (!mine(k)) { const s = this.seaOf(B[k].dock), war = this.hostile(id, B[k].owner); if (!war) { seas.set(s, 1); continue; } if ([...L.values()].some(l => l.b === k)) continue; const N = ours.filter(q => this.seaOf(B[q].dock) === s).sort((x, y) => this.lieues(B[x], B[k]) - this.lieues(B[y], B[k])); if (N.length) line(N[0], k); }
  o.lines = [...L.values()];
  // pourquoi une ville ne commerce pas
  for (const l of [...o.roads, ...o.lines]) { const w = B[l.b].owner; if (w) { const q = who(w); q.out += l.out; if (l.why) q.shut += l.why === 'guerre' ? 1 : 0; else q.open++; } if (!l.why) for (const k of [l.a, l.b]) { const c = V.get(k); if (c) c.links++; } }
  for (const [k, c] of V) { const b = B[k], N = o.roads.filter(r => r.a === k || r.b === k), has = w => N.some(r => r.why === w); if (b.ruin) { c.why = 'ruine'; continue; } if (b.sg || b.siege > 1) { c.why = 'siege'; continue; } if (N.some(r => !r.why)) continue; if (c.port && b.dock >= 0) { const s = this.seaOf(b.dock); if (seas.has(s) || ours.some(q => q !== k && this.seaOf(B[q].dock) === s)) continue; } c.why = has('guerre') ? 'guerre' : has('ruine') ? 'coupee' : has('chantier') ? 'chantier' : c.port ? 'large' : 'isolee'; }
  for (const q of Q.values()) if (q.id !== id) q.why = !this.players[q.id].alive ? 'chute' : this.hostile(id, q.id) ? 'guerre' : '';
  o.share = o.gold / Math.max(1e-6, o.gold + Math.max(0, p.inc || 0) * 60); o.towns = [...V.values()].sort((a, b) => b.gold - a.gold || !!a.why - !!b.why || B[b.k].pop - B[a.k].pop); o.partners = [...Q.values()].sort((a, b) => b.gold - a.gold || b.open - a.open);
  const rang = l => ['', 'guerre', 'ruine', 'libre', 'port', 'chantier'].indexOf(l.why), tri = (a, b) => b.gold - a.gold || rang(a) - rang(b) || b.out - a.out; o.roads.sort(tri); o.lines.sort(tri); this.kept.set(id, o); return o;
};
/* Ce qu'un bon intendant dirait en ouvrant ce livre, le plus pressant d'abord : la guerre qui ferme le plus de routes, une ville en ruine sur les routes, puis ce qu'il faudrait bâtir. */
P.advise = function (id, o = this.ledger(id)) {
  const B = this.blds, L = [], F = new Map(); for (const l of [...o.roads, ...o.lines]) if (l.why === 'guerre') { const w = B[l.b].owner === id ? B[l.a].owner : B[l.b].owner, f = F.get(w) || { k: 'guerre', id: w, roads: 0, ports: 0 }; f[l.lv == null ? 'ports' : 'roads']++; F.set(w, f); }
  const f = [...F.values()].sort((a, b) => b.roads * 3 + b.ports - a.roads * 3 - a.ports)[0]; if (f) L.push(f);
  let r = null; for (const c of o.towns) if (B[c.k].ruin === 2) { const n = o.roads.filter(l => l.a === c.k || l.b === c.k).length; if (n && (!r || n > r.n)) r = { k: 'ruine', b: c.k, n }; } if (r) L.push(r);
  let h = null; for (const c of o.towns) { const b = B[c.k]; if (b.dock < 0 || b.bld.port || b.ruin || b.siege || b.work) continue; const q = this.haven(id, c.k); if (q.n && q.gold > (h ? h.gold : 12)) h = Object.assign(q, { k: 'port', b: c.k }); } if (h) L.push(h);
  else { const c = o.towns.find(c => { const b = B[c.k]; return !c.why && c.gold > 0 && !b.bld.marche && !b.work && !this.improveInfo(id, c.k, 'marche').why; }); if (c) L.push({ k: 'marche', b: c.k }); }
  return L;
};

/* ---------- Sauvegarde ----------
   Un navire se garde avec sa route : une case de départ, puis un chiffre par pas. */
const PAS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
P.stow = function () { const w = this.w, pas = PAS.map(([x, y]) => x + y * w); return { deals: this.deals, since: this.since, ties: [...this.ties].map(([k, v]) => [k, Math.round(v * 100) / 100]), traders: this.traders.map(({ path, ...s }) => Object.assign(s, { i: path[0], d: path.slice(1).map((q, k) => pas.indexOf(q - path[k])).join('') })) }; };
/* Une partie d'avant ces comptes les commence le jour où on la reprend ; ses navires d'alors sont perdus de vue */
P.unstow = function (s) {
  const w = this.w; this.deals = s.deals || []; this.since = s.since ?? (s.deals ? 0 : this.tick); this.ties = new Map(s.ties || []); this.kept = new Map(); this.traders = (s.traders || []).filter(t => this.blds[t.ka] && this.blds[t.kb]).map(({ i, d, ...t }) => { const path = [i]; for (const c of d) { i += PAS[c][0] + PAS[c][1] * w; path.push(i); } this.routes.set(t.ka + ':' + t.kb, path); return Object.assign(t, { path }); });
};
})(typeof self !== 'undefined' ? self : globalThis);
