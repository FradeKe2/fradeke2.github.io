/* Féodalis — les têtes de pont : là où une flotte débarque, un camp fortifié relie les hommes au reste du royaume. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype;

/* r, l, s : portée de la palissade, pertes et lenteur qu'elle impose à l'ennemi. gap : deux débarquements plus proches partagent le même camp */
R.tete = { r: 6, l: 1.5, s: 0.65, gap: 16 };

/* Planter une tête de pont. path : la route de la flotte, du rivage de départ à la grève. Une poche coupée respire de nouveau. */
P.beach = function (id, i, path) {
  const x = i % this.w, y = (i / this.w) | 0; let h = this.heads.find(h => h.id === id && this.owner[h.i] === id && Math.hypot(h.x - x, h.y - y) < R.tete.gap);
  if (!h) { h = { id, i, x, y, t: this.tick, n: 0, ok: true, path }; this.heads.push(h); this.listForts(); } else if (!h.ok) { h.ok = true; h.path = path; }
  for (const j of [i, h.i]) if (this.pid[j]) this.relieve(this.pid[j]); return h;
};
/* Les têtes de pont comptent comme de petits forts : voir listForts */
P.stockades = function (L) { for (const h of this.heads) if (this.owner[h.i] === h.id) L.push({ owner: h.id, x: h.x, y: h.y, r: R.tete.r, l: R.tete.l, s: R.tete.s, tete: 1 }); };
/* Celles qui viennent de tomber. La terre qu'elles nourrissaient est aussitôt réexaminée (pockets). */
P.stormed = function () {
  const { w, ter, owner } = this; let lost = false; if (this.perdus.length) this.perdus = this.perdus.filter(q => q.L.some(i => owner[i] === q.id)); this.heads = this.heads.filter(h => { const o = this.owner[h.i]; if (o === h.id) return true; lost = true; this.touch.push(h.i);
    if (o && this.hostile(o, h.id)) { const L = []; for (let r = 1; r < 40 && L.length < 60; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x += Math.abs(y) === r ? 1 : 2 * r) { const X = h.x + x, Y = h.y + y, i = Y * w + X; if (X > 0 && Y > 0 && X < w - 1 && Y < this.h - 1 && owner[i] === h.id && ter[i] >= 2) L.push(i); } if (L.length) { this.perdus.push({ id: h.id, by: o, L }); this.touch.push(...L); } } // la terre qu'elle laisse orpheline
    if (this.players[h.id].alive) this.ev('tete', { a: o, b: h.id, i: h.i, n: h.n }); return false; }); if (lost) this.listForts();
};
/* La terre d'un seul tenant autour d'une case, notée dans this.air. Rend le nombre de cases. */
P.expanse = function (s) {
  const { owner, ter, riv, nb, n } = this, a = owner[s], A = this.air = this.air || new Uint8Array(n), Q = this.q = this.q || new Int32Array(n); if (!this.prev) this.prev = new Int32Array(n); let h = 0, t = 0; A.fill(0); A[s] = 1; Q[t++] = s;
  while (h < t) { const i = Q[h++]; for (const d of nb) { let j = i + d; if (ter[j] < 2 && (!riv[j] || (j = this.across(i, d)) < 0) || owner[j] !== a || A[j]) continue; A[j] = 1; Q[t++] = j; } } return t;
};
/* Une à une, sans hâte : que nourrit-elle, d'où vient la mer qui la nourrit, sert-elle encore ? */
P.quays = function () {
  if (!this.heads.length) return; const h = this.heads[(this.tick / 40 | 0) % this.heads.length], { owner, ter, cut, nb } = this, id = h.id, D = this.players[id]; if (owner[h.i] !== id) return;
  h.n = this.expanse(h.i); const A = this.air, cap = this.blds[D.capital], far = k => owner[k] === id && ter[k] >= 2 && !A[k] && !cut[k], quai = j => nb.some(d => far(j + d)), P0 = h.path && h.path[0];
  if (h.ok && this.perdus.length) this.perdus = this.perdus.filter(q => q.id !== id || !q.L.some(i => A[i])); // de nouveau ravitaillée
  // la terre a rejoint le cœur du royaume : les chariots remplacent les navires
  if (cap && cap.owner === id && A[cap.i] && (h.n * 2 >= D.cells || P0 != null && nb.some(d => A[P0 + d]))) { this.heads = this.heads.filter(q => q !== h); this.listForts(); return; }
  if (P0 != null && quai(P0)) { h.ok = true; return; } if (this.tick < (h.w || 0)) return;
  h.path = this.bfs(nb.map(d => h.i + d).filter(j => ter[j] === 0), quai); h.w = this.tick + 600; const ok = !!h.path; if (ok !== h.ok) this.touch.push(h.i, ...nb.map(d => h.i + d).filter(j => owner[j] === id)); h.ok = ok;
};
})(typeof self !== 'undefined' ? self : globalThis);
