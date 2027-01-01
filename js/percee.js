/* Féodalis — la percée : une flèche bien plus forte que ceux qui se trouvent en face enfonce le front et file droit devant. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype;

/* seuil, plein : combien d'hommes pour un défenseur sur place, où la percée commence et où elle est complète. fond : profondeur de terre ennemie
   qui compte devant le front. corps : une petite troupe n'enfonce rien, une armée si. libre : hommes qu'il faut sur une terre sans maître. croute : cases à enfoncer d'abord. speed : cases par seconde en
   plaine, au cœur de la flèche. loss : pertes épargnées. frein : tours d'arrêt après un combat en rase campagne */
R.percee = { seuil: 3, plein: 11, fond: 42, libre: [1200, 7000], corps: [800, 4000], croute: 9, speed: 4.6, loss: 0.45, frein: 25 };
const C = R.percee, borne = v => Math.max(0, Math.min(1, v));

/* Force d'une percée possible, de 0 à 1 : tout dépend de qui se trouve là, et non de la taille du royaume d'en face */
P.elan = function (from, to, n, hw, x, y) {
  if (!to) return borne((n - C.libre[0]) / (C.libre[1] - C.libre[0]));
  const D = this.players[to]; let m = D.pop / Math.max(1, D.cells) * 2 * hw * C.fond;
  if (x != null) for (const b of this.attacks) if (b.from === to || b.base === to) { const d = Math.hypot(b.cx - x, b.cy - y) - hw - (b.path ? b.hw : 12); if (d < 40) m += b.troops * borne(1 - d / 40); }
  return borne((n / Math.max(20, m) - C.seuil) / (C.plein - C.seuil)) * borne((n - C.corps[0]) / (C.corps[1] - C.corps[0]));
};
/* À chaque tour : l'élan monte en quelques secondes, et retombe vite devant une armée, un siège ou une fois la flèche parcourue */
P.enfonce = function (a, held) {
  if (!a.path || a.cut) { a.pc = 0; return; } const arret = held || a.end || a.u < C.croute || this.tick - (a.melee || -999) < C.frein, v = arret ? 0 : this.elan(a.from, a.to, a.troops, a.hw, a.cx, a.cy), p = a.pc || 0;
  a.pc = v > p ? Math.min(v, p + 0.03) : Math.max(v, p - 0.08); if (a.pc > 0.5 && !a.dit) { a.dit = 1; this.ev('percee', { a: a.from, b: a.to, x: a.cx, y: a.cy, n: a.troops }); }
};
/* Combien de fois plus vite une case se prend, à l'écart d du milieu de la flèche. En pointe : le cœur file, les ailes suivent à leur pas. */
P.fonce = function (a, d) { const k = 1 - (d / a.hw) ** 2; return k <= 0 || !a.pc ? 1 : 1 + a.pc * k * Math.max(0, C.speed * this.season.speed * this.pace / Math.max(0.1, a.allure || 1) - 1); };
})(typeof self !== 'undefined' ? self : globalThis);
