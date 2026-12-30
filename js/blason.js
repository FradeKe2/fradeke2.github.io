/* Féodalis — héraldique : chaque royaume porte ses armes, peintes sur l'écu et dans ses couleurs.
   Les royaumes de l'ordinateur tirent les leurs de leur nom. Le joueur compose les siennes (js/atelier.js) : un objet { ch, dv, c2, cm, di, fo } où le nom n'entre jamais. */
(function (root) {
'use strict';
const IC = root.FEODALIS_ICONES, P2 = {}, path = k => P2[k] || (P2[k] = new Path2D(IC[k]));
const CHARGES = Object.keys(IC).filter(k => !k.startsWith('u_'));
const OR = '#e6bf62', ARGENT = '#efe8d8', SABLE = '#1d1714';
/* [meuble, partition] pour les royaumes historiques */
const KNOWN = { France: ['lys', 'seme'], Navarre: ['chateau', 'plain'], Bretagne: ['croix', 'chef'], Normandie: ['lion', 'fasce'], Anjou: ['lys', 'bordure'], Aquitaine: ['lion', 'plain'], Toulouse: ['croix', 'plain'], Bourgogne: ['lys', 'bande'], Champagne: ['calice', 'bande'], Flandre: ['lion', 'plain'], Angleterre: ['lion', 'plain'], Lorraine: ['faucon', 'bande'], Savoie: ['croix', 'croix'], Provence: ['lys', 'chef'], Aragon: [null, 'pals'], Catalogne: [null, 'pals'], Lombardie: ['corbeau', 'ecartele'], Souabe: ['cerf', 'plain'], Auvergne: ['dauphin', 'plain'], 'Rhénanie': ['aigle', 'plain'], Castille: ['chateau', 'plain'], Portugal: ['croix', 'bordure'], 'León': ['lion', 'ecartele'], Grenade: ['lune', 'bande'], 'Séville': ['etoile', 'ecartele'], Valence: ['tour', 'chef'], 'Fès': ['etoile', 'bordure'], Marrakech: ['lune', 'plain'], Tlemcen: ['lune', 'chef'], Alger: ['navire', 'plain'], 'Béjaïa': ['etoile', 'ondes'], Tunis: ['lune', 'bordure'], Sijilmassa: ['soleil', 'plain'], Ouargla: ['chene', 'plain'], 'Gênes': ['griffon', 'croix'], Sardaigne: ['cheval', 'ecartele'], Tripoli: ['ancre', 'ondes'], 'Tolède': ['couronne', 'plain'], Constantine: ['etoile', 'fasce'], 'Écosse': ['lion', 'bordure'], Irlande: ['harpe', 'plain'], 'Bavière': [null, 'losange'], Saxe: ['couronne', 'fasces'], Danemark: ['lion', 'croix'], 'Norvège': ['lion', 'plain'], 'Suède': ['couronne', 'croix'], Pologne: ['aigle', 'plain'], 'Bohême': ['lion', 'plain'], Hongrie: ['couronne', 'fasces'], Venise: ['pegase', 'bordure'], Sicile: ['aigle', 'sautoir'], Serbie: ['aigle', 'chef'], Bulgarie: ['lion', 'chef'], Byzance: ['aigle', 'bordure'], 'Nicée': ['croix', 'bordure'], Kiev: ['soleil', 'plain'], Lituanie: ['cheval', 'plain'], Galicie: ['corbeau', 'plain'], Wessex: ['dragon', 'plain'], Mercie: ['croix', 'sautoir'], 'Est-Anglie': ['couronne', 'chef'], Northumbrie: [null, 'pals'], York: ['rose', 'plain'], Gwynedd: ['dragon', 'ecartele'], Deheubarth: ['harpe', 'bordure'], Kent: ['cheval', 'plain'], Cornouailles: ['ancre', 'bordure'], Ulster: ['croix', 'croix'], Leinster: ['harpe', 'chef'], Munster: ['couronne', 'plain'], Connacht: ['faucon', 'pal'], Moray: ['etoile', 'plain'], Galloway: ['loup', 'plain'], Ross: ['corbeau', 'chef'], Milan: ['dragon', 'plain'], Florence: ['lys', 'plain'], Rome: ['clef', 'plain'], Naples: ['cheval', 'chef'], Pouille: ['coquille', 'plain'], Calabre: ['croix', 'ecartele'], Tyrol: ['aigle', 'plain'], Croatie: [null, 'echiquete'], Bosnie: ['lys', 'bande'], 'Épire': ['aigle', 'pal'], Thessalie: ['pegase', 'plain'], Corse: ['tour', 'ondes'], Carinthie: ['lion', 'pal'], Transylvanie: ['loup', 'chef'], Roum: ['aigle', 'plain'], 'Trébizonde': ['aigle', 'ondes'], Cilicie: ['lion', 'plain'], Chypre: ['lion', 'fasces'], Antioche: ['tour', 'croix'], 'Édesse': ['soleil', 'chef'], 'Jérusalem': ['jerusalem', 'plain'], Damas: ['lune', 'plain'], Alep: ['chateau', 'chef'], 'Le Caire': ['faucon', 'plain'], Alexandrie: ['navire', 'plain'], Mossoul: ['etoile', 'plain'], Bagdad: ['chene', 'chef'], 'Géorgie': ['croix', 'croix'], 'Arménie': ['aigle', 'ecartele'], 'Azerbaïdjan': ['soleil', 'fasce'], Bassora: ['navire', 'ondes'], Nadjd: ['cheval', 'bande'], Smyrne: ['dauphin', 'ondes'], Rhodes: ['croix', 'plain'] };
const DIV = ['plain', 'plain', 'plain', 'chef', 'bande', 'fasce', 'pal', 'ecartele', 'bordure', 'sautoir', 'pals', 'losange', 'ondes'];
const hash = s => { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const lum = c => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1, css = (c, k = 1) => `rgb(${c.map(v => Math.min(255, v * k) | 0).join(',')})`;
/* ---------- Les armes composées par le joueur ---------- */
/* ch : le meuble, ou null. dv : la partition. c2 : la seconde couleur. cm : la couleur du meuble. di : la disposition. fo : la forme de l'écu.
   La couleur « auto » se règle sur celle du royaume : elle reste lisible quand on en change. */
const MEUBLES = [...CHARGES, 'couronne', 'epees', 'heaume', 'navire', 'laurier', 'crane', 'livre'], FORMES = ['ecu', 'pointe', 'rond', 'cornes', 'amande', 'rondache'], DISPOS = ['un', 'grand', 'petit', 'trois', 'seme'];
const PARTITIONS = ['plain', 'parti', 'coupe', 'tranche', 'taille', 'ecartele', 'tierce', 'giron', 'chef', 'fasce', 'pal', 'bande', 'barre', 'chevron', 'croix', 'sautoir', 'bordure', 'fasces', 'pals', 'bandes', 'chevrons', 'echiquete', 'losange', 'ondes'];
const TEINTES = { or: OR, argent: ARGENT, sable: SABLE, gueules: '#a82c24', azur: '#2a5590', sinople: '#3c7339', pourpre: '#6d3568', orange: '#cf6d2c', brun: '#6e4226', ciel: '#86b2cc', rose: '#d08f9d' };
/* Les pièces posées sur le champ, les partages du champ, et les rayures */
const PIECES = new Set(['chef', 'fasce', 'pal', 'bande', 'barre', 'chevron', 'croix', 'sautoir', 'bordure', 'ondes']), RAYURES = new Set(['fasces', 'pals', 'bandes', 'chevrons', 'echiquete', 'losange']);
/* Où va le meuble : [x, y, taille] en parts de l'écu, et ce qu'il a sous lui : f le champ, s la seconde couleur. Sans mention, il est à cheval sur tout. */
const T3 = [[0.26, 0.25, 0.38], [0.74, 0.25, 0.38], [0.5, 0.65, 0.38]], ICI = {
  un: { '': [[0.5, 0.46, 0.74]], chef: [[0.5, 0.58, 0.6], 'f'], fasce: [[0.5, 0.475, 0.42], 's'], pal: [[0.5, 0.46, 0.42], 's'], bande: [[0.72, 0.25, 0.4], 'f'], barre: [[0.28, 0.25, 0.4], 'f'], chevron: [[0.5, 0.24, 0.42], 'f'], croix: [[0.5, 0.43, 0.56]], sautoir: [[0.5, 0.45, 0.56]], bordure: [[0.5, 0.45, 0.56], 'f'], ondes: [[0.5, 0.34, 0.56], 'f'] },
  grand: { '': [[0.5, 0.46, 0.88]], chef: [[0.5, 0.61, 0.72], 'f'], bordure: [[0.5, 0.45, 0.68], 'f'] },
  petit: { '': [[0.5, 0.46, 0.48]], chef: [[0.5, 0.135, 0.27], 's'], fasce: [[0.5, 0.17, 0.3], 'f'], pal: [[0.5, 0.2, 0.3], 's'], bande: [[0.75, 0.21, 0.29], 'f'], barre: [[0.25, 0.21, 0.29], 'f'], chevron: [[0.5, 0.8, 0.28], 'f'], croix: [[0.2, 0.16, 0.27], 'f'], sautoir: [[0.5, 0.15, 0.27], 'f'], bordure: [[0.5, 0.45, 0.38], 'f'], ondes: [[0.5, 0.33, 0.38], 'f'] },
  trois: { '': T3, chef: [[0.27, 0.43, 0.32], [0.73, 0.43, 0.32], [0.5, 0.74, 0.32], 'f'], fasce: [[0.25, 0.17, 0.29], [0.75, 0.17, 0.29], [0.5, 0.78, 0.29], 'f'], pal: [[0.5, 0.18, 0.28], [0.5, 0.46, 0.28], [0.5, 0.75, 0.28], 's'], bande: [[0.23, 0.25, 0.25], [0.52, 0.49, 0.25], [0.8, 0.72, 0.25], 's'], barre: [[0.77, 0.25, 0.25], [0.48, 0.49, 0.25], [0.2, 0.72, 0.25], 's'], chevron: [[0.22, 0.24, 0.32], [0.78, 0.24, 0.32], [0.5, 0.8, 0.28], 'f'], croix: [[0.19, 0.16, 0.27], [0.81, 0.16, 0.27], [0.2, 0.7, 0.27], [0.8, 0.7, 0.27], 'f'], sautoir: [[0.5, 0.15, 0.27], [0.17, 0.44, 0.27], [0.83, 0.44, 0.27], [0.5, 0.78, 0.27], 'f'], bordure: [[0.34, 0.31, 0.27], [0.66, 0.31, 0.27], [0.5, 0.6, 0.27], 'f'], ondes: [[0.26, 0.17, 0.29], [0.74, 0.17, 0.29], [0.5, 0.43, 0.29], 'f'] } };
const SERRE = { ecu: 1, pointe: 0.95, rond: 1, cornes: 0.94, amande: 0.87, rondache: 0.86 };
const teinte = s => s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : s.match(/\d+/g).map(Number);
const clarte = s => teinte(s).reduce((t, v, i) => t + [0.2126, 0.7152, 0.0722][i] * ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
/* De 1 (même clarté) à 21 (noir sur blanc) */
const contraste = (a, b) => { a = clarte(a); b = clarte(b); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }, pire = (c, L) => Math.min(...L.map(q => contraste(c, q)));
/* Un objet toujours complet et valable, quoi que contienne le réglage ou la sauvegarde. Avant l'atelier, on n'y gardait que le meuble, et la partition venait du nom :
   on la calcule une dernière fois, pour que le joueur retrouve l'écu qu'il avait. Ensuite le nom ne compte plus. */
function fixe(own, name) {
  if (typeof own === 'string') return fixe({ ch: own, dv: DIV[hash(name || 'x') % 9] });
  const o = own || {}, pris = (L, v, d) => L.includes(v) ? v : d, T = ['auto', ...Object.keys(TEINTES)];
  return { ch: o.ch === null ? null : pris(MEUBLES, o.ch, 'lion'), dv: pris(PARTITIONS, o.dv, 'plain'), c2: pris(T, o.c2, 'auto'), cm: pris(T, o.cm, 'auto'), di: pris(DISPOS, o.di, 'un'), fo: pris(FORMES, o.fo, 'ecu') };
}
const oppose = (col, clair = OR) => lum(col) < 128 ? clair : lum(col) > 185 ? css(col, 0.36) : SABLE;
/* Les vraies couleurs de ces armes sur ce champ, et ce que le meuble a sous lui */
function compose(own, col) {
  const F = css(col), D = css(col, 0.62), m = oppose(col), { ch, dv, di, fo } = own, piece = PIECES.has(dv), c2 = TEINTES[own.c2] || (dv === 'plain' ? m : piece || (RAYURES.has(dv) && !ch) ? m : D);
  const q = di === 'seme' ? null : ICI[di][dv] || ICI[di][''], pos = q ? q.filter(Array.isArray) : null, ou = di === 'seme' ? (piece ? 'f' : '') : q.find(x => typeof x === 'string') || (dv === 'plain' ? 'f' : ''), sous = ou === 'f' ? [F] : ou === 's' ? [c2] : dv === 'tierce' ? [F, c2, D] : [F, c2];
  const cm = TEINTES[own.cm] || (ou === 'f' ? m : ou === 's' ? (own.c2 === 'auto' || contraste(F, c2) >= 2.2 ? F : [OR, ARGENT, SABLE].sort((a, b) => pire(b, sous) - pire(a, sous))[0]) : pire(m, sous) >= 2 ? m : [OR, ARGENT, SABLE].sort((a, b) => pire(b, sous) - pire(a, sous))[0]);
  return { ch: ch && (IC[ch] ? ch : 'u_' + ch), dv, col, m: c2, cm, di, fo, pos, sous, cerne: !!ch && pire(cm, sous) < 1.9 };
}
/* own : les armes du joueur, qui ne dépendent jamais du nom ; sans elles, celles du royaume. Une simple chaîne est un ancien réglage. */
function armsOf(p, col, own) { if (own) return compose(fixe(own, p.name), col); const h = hash(p.name), K = KNOWN[p.name]; let ch, dv; if (K) [ch, dv] = K; else { ch = CHARGES[h % CHARGES.length]; dv = DIV[(h >>> 8) % DIV.length]; } if (ch && !IC[ch]) ch = IC['u_' + ch] ? 'u_' + ch : 'lion'; return { ch, dv, col, m: oppose(col, h & 16 ? OR : ARGENT) }; }
const shape = (c, x, y, w, h, fo) => {
  c.beginPath(); const P = (a, b) => [x + a * w, y + b * h], M = (a, b) => c.moveTo(...P(a, b)), L = (a, b) => c.lineTo(...P(a, b)), B = (a, b, d, e, f, g) => c.bezierCurveTo(...P(a, b), ...P(d, e), ...P(f, g));
  switch (fo) {
    case 'pointe': M(0, 0); L(1, 0); L(1, 0.3); B(1, 0.62, 0.76, 0.85, 0.5, 1); B(0.24, 0.85, 0, 0.62, 0, 0.3); return c.closePath();
    case 'rond': M(0, 0); L(1, 0); L(1, 0.56); B(1, 0.84, 0.78, 0.99, 0.5, 0.99); B(0.22, 0.99, 0, 0.84, 0, 0.56); return c.closePath();
    case 'cornes': M(0.02, 0.05); B(0.16, 0.13, 0.36, 0.11, 0.5, 0); B(0.64, 0.11, 0.84, 0.13, 0.98, 0.05); B(0.93, 0.2, 1.01, 0.32, 1, 0.5); B(0.99, 0.78, 0.7, 0.88, 0.5, 1); B(0.3, 0.88, 0.01, 0.78, 0, 0.5); B(-0.01, 0.32, 0.07, 0.2, 0.02, 0.05); return c.closePath();
    case 'amande': M(0.5, 0); B(0.84, 0, 1, 0.14, 1, 0.34); B(1, 0.62, 0.72, 0.82, 0.5, 1); B(0.28, 0.82, 0, 0.62, 0, 0.34); B(0, 0.14, 0.16, 0, 0.5, 0); return c.closePath();
    case 'rondache': c.arc(x + w / 2, y + h * 0.48, w / 2, 0, 7); return c.closePath();
  } c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h * 0.45); c.bezierCurveTo(x + w, y + h * 0.75, x + w * 0.72, y + h * 0.92, x + w / 2, y + h); c.bezierCurveTo(x + w * 0.28, y + h * 0.92, x, y + h * 0.75, x, y + h * 0.45); c.closePath(); };
function charge(c, k, x, y, s, f) { c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 512, s / 512); c.fillStyle = f; c.fill(path(k)); c.restore(); }
/* Un trait autour du meuble, quand sa couleur se perd dans celle de dessous */
function cerne(c, k, x, y, s, f) { c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 512, s / 512); c.lineJoin = 'round'; c.lineWidth = 30; c.strokeStyle = clarte(f) > 0.12 ? '#22130a' : '#f2dfae'; c.stroke(path(k)); c.restore(); }
function shield(c, x, y, w, h, A, rim) {
  const m = A.m, F = css(A.col), D = css(A.col, 0.62); c.save(); shape(c, x, y, w, h, A.fo); c.save(); c.clip(); c.fillStyle = F; c.fillRect(x, y, w, h); let cx = x + w / 2, cy = y + h * 0.46, s = w * 0.74, f = m; const R = (a, b, u, v, q) => { c.fillStyle = q; c.fillRect(x + a * w, y + b * h, u * w, v * h); }, Z = (q, ...L) => { c.fillStyle = q; c.beginPath(); for (let i = 0; i < L.length; i += 2) c.lineTo(x + L[i] * w, y + L[i + 1] * h); c.fill(); };
  const pose = (a, b, t) => { const k = SERRE[A.fo], u = x + w * (0.5 + (a - 0.5) * k), v = y + h * (0.46 + (b - 0.46) * k); t *= w * k; if (A.cerne) cerne(c, A.ch, u, v, t, A.cm); else if (w > 40) charge(c, A.ch, u + w * 0.012, v + w * 0.018, t, 'rgba(20,10,5,.4)'); charge(c, A.ch, u, v, t, A.cm); };
  const seme = () => { for (let j = 0; j < 5; j++) for (let i = -1; i < 2 + (j & 1); i++) pose(0.5 + (j & 1 ? i - 0.5 : i) * 0.34, 0.12 + j * 0.205, 0.21); };
  if (A.di === 'seme' && A.ch && PIECES.has(A.dv)) seme();
  switch (A.dv) {
    case 'chef': R(0, 0, 1, 0.27, m); cy = y + h * 0.58; s = w * 0.6; break;
    case 'fasce': R(0, 0.34, 1, 0.27, m); f = F; cy = y + h * 0.475; s = w * 0.42; break;
    case 'fasces': for (let i = 0; i < 4; i++) R(0, 0.12 + i * 0.24, 1, 0.12, m); f = D; s = w * 0.62; break;
    case 'pal': R(0.32, 0, 0.36, 1, m); f = F; s = w * 0.42; break;
    case 'pals': for (let i = 0; i < 4; i++) R(0.1 + i * 0.235, 0, 0.12, 1, m); break;
    case 'bande': c.save(); c.translate(x, y); c.beginPath(); c.moveTo(-w * 0.1, 0); c.lineTo(w * 0.18, 0); c.lineTo(w * 1.1, h * 0.76); c.lineTo(w * 1.1, h); c.lineTo(w * 0.9, h); c.lineTo(-w * 0.1, h * 0.2); c.fillStyle = m; c.fill(); c.restore(); cx = x + w * 0.72; cy = y + h * 0.25; s = w * 0.4; break;
    case 'croix': R(0.39, 0, 0.22, 1, m); R(0, 0.33, 1, 0.19, m); f = F; s = 0; break;
    case 'sautoir': c.strokeStyle = m; c.lineWidth = w * 0.17; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h * 0.9); c.moveTo(x + w, y); c.lineTo(x, y + h * 0.9); c.stroke(); s = w * 0.3; cy = y + h * 0.18; break;
    case 'ecartele': { const q = A.di ? m : D; R(0.5, 0, 0.5, 0.47, q); R(0, 0.47, 0.5, 0.6, q); break; }
    case 'bordure': c.strokeStyle = m; c.lineWidth = w * 0.2; shape(c, x, y, w, h, A.fo); c.stroke(); s = w * 0.56; cy = y + h * 0.45; break;
    case 'losange': for (let i = -1; i < 5; i++) for (let j = -1; j < 7; j++) if ((i + j) & 1) { c.fillStyle = m; c.beginPath(); const a = w / 4, b = h / 5, u = x + i * a, v = y + j * b; c.moveTo(u + a / 2, v - b * 0.1); c.lineTo(u + a, v + b / 2); c.lineTo(u + a / 2, v + b * 1.1); c.lineTo(u, v + b / 2); c.fill(); } s = 0; break;
    case 'echiquete': for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) if ((i + j) & 1) R(i / 5, j / 6, 1 / 5, 1 / 6, m); s = 0; break;
    case 'ondes': c.strokeStyle = m; c.lineWidth = h * 0.055; for (let i = 0; i < 3; i++) { c.beginPath(); for (let u = 0; u <= 20; u++) c.lineTo(x + w * u / 20, y + h * (0.68 + i * 0.12) + Math.sin(u * 0.95) * h * 0.025); c.stroke(); } cy = y + h * 0.34; s = w * 0.56; break;
    case 'parti': R(0.5, 0, 0.5, 1, m); break;
    case 'coupe': R(0, 0.47, 1, 0.53, m); break;
    case 'tranche': Z(m, 0, 0, 1, 0.94, 1, 1, 0, 1); break;
    case 'taille': Z(m, 1, 0, 0, 0.94, 0, 1, 1, 1); break;
    case 'tierce': R(1 / 3, 0, 1 / 3, 1, m); R(2 / 3, 0, 1 / 3, 1, D); break;
    case 'giron': for (const [a, b, d, e] of [[0, 0, 0.5, 0], [1, 0, 1, 0.46], [1, 1, 0.5, 1], [0, 1, 0, 0.46]]) Z(m, 0.5, 0.46, a, b, d, e); break;
    case 'barre': Z(m, 1.1, 0, 0.82, 0, -0.1, 0.76, -0.1, 1, 0.1, 1, 1.1, 0.2); break;
    case 'chevron': Z(m, 0.5, 0.42, 1.05, 0.83, 1.05, 1.06, 0.5, 0.65, -0.05, 1.06, -0.05, 0.83); break;
    case 'bandes': for (let i = -3; i < 4; i++) Z(m, -0.02, i * 0.28 - 0.02, 1.02, i * 0.28 + 0.8, 1.02, i * 0.28 + 0.94, -0.02, i * 0.28 + 0.12); break;
    case 'chevrons': for (let i = 0; i < 6; i++) { const b = i * 0.28 - 0.3; Z(m, 0.5, b, 1.02, b + 0.4, 1.02, b + 0.54, 0.5, b + 0.14, -0.02, b + 0.54, -0.02, b + 0.4); } break;
    case 'seme': s = 0; for (const [a, b] of [[0.27, 0.23], [0.73, 0.23], [0.5, 0.62]]) charge(c, A.ch, x + a * w, y + b * h, w * 0.42, m); break;
  }
  if (A.di) { if (A.ch && A.pos) for (const q of A.pos) pose(...q); else if (A.ch && !PIECES.has(A.dv)) seme(); } else if (s && A.ch) { if (w > 40) charge(c, A.ch, cx + w * 0.012, cy + w * 0.018, s, 'rgba(20,10,5,.4)'); charge(c, A.ch, cx, cy, s, f); }
  const G = c.createLinearGradient(x, y, x + w, y + h); G.addColorStop(0, 'rgba(255,246,220,.34)'); G.addColorStop(0.42, 'rgba(255,246,220,0)'); G.addColorStop(1, 'rgba(20,8,4,.42)'); c.fillStyle = G; c.fillRect(x, y, w, h); c.restore();
  if (rim !== 0) { shape(c, x, y, w, h, A.fo); c.lineJoin = 'round'; c.lineWidth = w * 0.1; c.strokeStyle = '#2a180c'; c.stroke(); c.lineWidth = w * 0.058; c.strokeStyle = '#b98a3e'; c.stroke(); c.lineWidth = w * 0.018; c.strokeStyle = '#f0d596'; c.stroke(); } c.restore();
}
const cache = new Map();
/* Pour l'atelier : peindre dans une toile à soi, sans rien garder en mémoire */
function peint(cv, A, w) { cv.width = Math.ceil(w * 1.12); cv.height = Math.ceil(w * 1.32); shield(cv.getContext('2d'), w * 0.06, w * 0.06, w, w * 1.18, A); return cv; }
function sprite(A, w) { const k = [A.ch, A.dv, A.col, A.m, A.cm, A.di, A.fo, w].join(); let cv = cache.get(k); if (!cv) { cv = peint(document.createElement('canvas'), A, w); cache.set(k, cv); } return cv; }
const url = (A, w) => { const cv = sprite(A, w); return cv.url || (cv.url = cv.toDataURL()); };
const icon = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 512 512" aria-hidden="true"><path d="${IC[k] || IC['u_' + k]}"/></svg>`;
root.FeodalisBlason = { armsOf, fixe, compose, contraste, shield, peint, sprite, url, icon, CHARGES, MEUBLES, PARTITIONS, PIECES, RAYURES, TEINTES, DISPOS, FORMES, path };
})(self);
