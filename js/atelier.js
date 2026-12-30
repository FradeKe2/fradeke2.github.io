/* Féodalis — l'atelier d'emblème : le joueur compose ses armes, pièce par pièce, et elles ne changent que par lui.
   Les armes sont l'objet { ch, dv, c2, cm, di, fo } décrit dans js/blason.js, gardé dans les réglages (prefs.arms) et dans la sauvegarde. */
(function (root) {
'use strict';
const B = root.FeodalisBlason, { tr } = root.FeodalisLangue, $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const NOMS = {
  ch: { lion: tr`Lion`, aigle: tr`Aigle`, lys: tr`Fleur de lys`, griffon: tr`Griffon`, dragon: tr`Dragon`, licorne: tr`Licorne`, cerf: tr`Cerf`, sanglier: tr`Sanglier`, loup: tr`Loup`, cheval: tr`Cheval`, ours: tr`Ours`, corbeau: tr`Corbeau`, faucon: tr`Faucon`, calice: tr`Calice`, jerusalem: tr`Croix de Jérusalem`, croix: tr`Croix##symbole du blason`, clef: tr`Clef`, rose: tr`Rose##fleur`, etoile: tr`Étoile`, soleil: tr`Soleil`, chateau: tr`Château##symbole du blason`, tour: tr`Tour##symbole du blason`, ancre: tr`Ancre`, ble: tr`Épi de blé`, coquille: tr`Coquille`, dauphin: tr`Dauphin`, coq: tr`Coq`, pegase: tr`Pégase`, harpe: tr`Harpe`, chene: tr`Chêne`, cor: tr`Cor de chasse`, lune: tr`Croissant de lune`, couronne: tr`Couronne`, epees: tr`Épées croisées`, heaume: tr`Heaume`, navire: tr`Navire`, laurier: tr`Laurier`, crane: tr`Crâne`, livre: tr`Livre` },
  dv: { plain: tr`Uni##motif du blason`, parti: tr`Parti##motif du blason`, coupe: tr`Coupé##motif du blason`, tranche: tr`Tranché##motif du blason`, taille: tr`Taillé##motif du blason`, ecartele: tr`Écartelé##motif du blason`, tierce: tr`Tiercé##motif du blason`, giron: tr`Gironné##motif du blason`, chef: tr`Chef##motif du blason`, fasce: tr`Fasce##motif du blason`, pal: tr`Pal##motif du blason`, bande: tr`Bande##motif du blason`, barre: tr`Barre##motif du blason`, chevron: tr`Chevron##motif du blason`, croix: tr`Croix##motif du blason`, sautoir: tr`Sautoir##motif du blason`, bordure: tr`Bordure##motif du blason`, fasces: tr`Fascé##motif du blason`, pals: tr`Palé##motif du blason`, bandes: tr`Bandé##motif du blason`, chevrons: tr`Chevronné##motif du blason`, echiquete: tr`Échiqueté##motif du blason`, losange: tr`Losangé##motif du blason`, ondes: tr`Ondes##motif du blason` },
  co: { auto: tr`Assortie##couleur`, or: tr`Or##couleur`, argent: tr`Blanc##couleur`, sable: tr`Noir##couleur`, gueules: tr`Rouge##couleur`, azur: tr`Bleu##couleur`, sinople: tr`Vert##couleur`, pourpre: tr`Pourpre##couleur`, orange: tr`Orange##couleur`, brun: tr`Brun##couleur`, ciel: tr`Bleu ciel##couleur`, rose: tr`Rose##couleur` },
  di: { un: tr`Un##symbole du blason`, grand: tr`Grand##symbole du blason`, petit: tr`Petit##symbole du blason`, trois: tr`Trois##symboles du blason`, seme: tr`Semé##symboles du blason` },
  fo: { ecu: tr`Classique##forme de l’écu`, pointe: tr`Pointu##forme de l’écu`, rond: tr`Arrondi##forme de l’écu`, cornes: tr`Échancré##forme de l’écu`, amande: tr`Amande##forme de l’écu`, rondache: tr`Rondache##forme de l’écu` } };

/* ---------- Au hasard ---------- */
/* On tire, et l'on ne garde que ce qui se lit de loin : le symbole tranche sur tout ce qu'il recouvre, les rayures vives restent sans symbole, et chaque écu porte un métal ou une couleur franche. */
const MENUES = ['lys', 'etoile', 'croix', 'coquille', 'rose', 'lune', 'ble', 'chene', 'couronne', 'clef', 'calice', 'soleil'], VIVES = ['or', 'argent', 'or', 'argent', 'or', 'argent', 'sable', 'gueules', 'azur', 'sinople', 'pourpre', 'orange', 'brun', 'ciel', 'rose'], RARES = ['orange', 'brun', 'ciel', 'rose'];
function tire(col, avant) {
  const de = L => L[Math.random() * L.length | 0], F = `rgb(${col.join(',')})`, ecart = c => Math.hypot(...(c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number)).map((v, i) => v - col[i])); avant = B.fixe(avant); const seul = Math.random() < 0.13; // un écu sur huit se passe de symbole
  for (let k = 0; k < 900; k++) {
    const dv = seul ? de([...B.RAYURES, 'ecartele', 'giron', 'croix', 'sautoir']) : Math.random() < 0.16 ? 'plain' : de(B.PARTITIONS), raye = B.RAYURES.has(dv), piece = B.PIECES.has(dv), ch = seul ? null : de(B.MEUBLES), u = Math.random();
    const di = !ch || u < 0.55 ? 'un' : u < 0.72 ? 'grand' : u < 0.76 ? 'petit' : u < 0.93 || !MENUES.includes(ch) ? 'trois' : 'seme', c2 = dv === 'plain' || (raye && ch) || (!piece && !raye && ch && Math.random() < 0.35) ? 'auto' : de(VIVES), cm = !ch ? 'auto' : piece && c2 !== 'auto' && Math.random() < 0.5 ? c2 : de(VIVES);
    if (dv === avant.dv && dv !== 'plain' || (ch && ch === avant.ch) || (RARES.includes(c2) && RARES.includes(cm) && c2 !== cm)) continue;
    const o = { ch, dv, c2, cm, di, fo: avant.fo }, a = B.compose(o, col), q = B.contraste(F, a.m);
    if (dv !== 'plain' && c2 !== 'auto' && (piece || raye ? q < 1.8 : q < 1.5 && ecart(a.m) < 120)) continue;
    if (ch && a.sous.some(s => B.contraste(a.cm, s) < 2.8)) continue;
    if (!['or', 'argent'].includes(c2) && !['or', 'argent'].includes(cm) && B.contraste(F, '#000') < 5) continue;
    return o;
  }
  return Object.assign(B.fixe(avant.ch === 'lion' ? 'lys' : 'lion'), { dv: 'plain', fo: avant.fo });
}

/* ---------- La fenêtre ---------- */
let M = null, racine = null, onglet = 'ch', passe = [];
const col = () => M.dyes[M.prefs.dye] || M.dyes[0], armes = (plus, w) => B.armsOf({}, col(), plus ? Object.assign({}, M.prefs.arms, plus) : M.prefs.arms), nomDi = v => v === 'trois' && ['croix', 'sautoir'].includes(M.prefs.arms.dv) ? tr`Quatre##symboles du blason` : NOMS.di[v];
const dit = () => { const o = M.prefs.arms; return (o.ch ? [NOMS.ch[o.ch], NOMS.dv[o.dv]] : [tr`Sans symbole`, NOMS.dv[o.dv]]).join(' · '); };
/* L'écu du menu */
function ecu() { const b = $('grandEcu'); let c = b.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); b.prepend(c); } B.peint(c, armes(), 248); b.title = tr`Composer mon emblème`; b.setAttribute('aria-label', tr`Votre emblème : ${dit()}. Le composer`); }
function change(plus, dye) {
  const p = M.prefs; if (dye === undefined && Object.keys(plus).every(k => p.arms[k] === plus[k])) return; passe.push([p.arms, p.dye]); if (passe.length > 60) passe.shift();
  p.arms = B.fixe(Object.assign({}, p.arms, plus)); if (dye !== undefined) p.dye = dye; M.garde(dye !== undefined); M.son('clic'); if (racine) montre();
}
function hasard() { change(tire(col(), M.prefs.arms)); const c = (racine || $('grandEcu')).querySelector('canvas'); c.classList.remove('pose'); void c.offsetWidth; c.classList.add('pose'); }
function retour() { const a = passe.pop(); if (!a) return; const d = M.prefs.dye !== a[1]; [M.prefs.arms, M.prefs.dye] = a; M.garde(d); M.son('clic'); montre(); }

const vignettes = (k, L, nom, titre, cl = '') => `<h3>${titre} <em data-dit="${k}"></em></h3><div class="at-grille ${cl}" role="group" aria-label="${titre}">${L.map(v => { const n = esc(nom(v)); return `<button data-k="${k}" data-v="${v === null ? '' : v}" title="${n}" aria-label="${n}"><canvas></canvas>${cl ? `<span>${n}</span>` : ''}</button>`; }).join('')}</div>`;
const pastilles = (k, titre) => `<h3>${titre} <em data-dit="${k}"></em></h3><div class="at-teintes" role="group" aria-label="${titre}">${['auto', ...Object.keys(B.TEINTES)].map(v => `<button data-k="${k}" data-v="${v}" class="${v === 'auto' ? 'auto' : ''}" title="${v === 'auto' ? tr`Assortie à la couleur du royaume` : NOMS.co[v]}" aria-label="${v === 'auto' ? tr`Assortie à la couleur du royaume` : NOMS.co[v]}" ${v === 'auto' ? '' : `style="--c:${B.TEINTES[v]}"`}></button>`).join('')}</div>`;
const PAGES = {
  ch: () => pastilles('cm', tr`Couleur du symbole`) + vignettes('ch', [null, ...B.MEUBLES], v => v ? NOMS.ch[v] : tr`Sans symbole`, tr`Symbole`),
  dv: () => pastilles('c2', tr`Seconde couleur`) + vignettes('dv', B.PARTITIONS, v => NOMS.dv[v], tr`Motif`) + `<h3>${tr`Couleur du royaume`}</h3><div class="at-teintes champ" role="group" aria-label="${tr`Couleur du royaume`}">${M.dyes.map((c, i) => `<button data-k="dye" data-v="${i}" style="--c:rgb(${c})" aria-label="${tr`Couleur ${i + 1}`}"></button>`).join('')}</div>`,
  di: () => vignettes('di', B.DISPOS, v => NOMS.di[v], tr`Disposition`, 'large cinq') + vignettes('fo', B.FORMES, v => NOMS.fo[v], tr`Forme de l’écu`, 'large') };
const ONGLETS = [['ch', tr`Symbole`], ['dv', tr`Motif`], ['di', tr`Disposition`]];

/* Remet la fenêtre d'accord avec les armes, sans recréer de bouton : le doigt et le clavier restent où ils sont */
function montre() {
  const o = M.prefs.arms, page = racine.querySelector('[role=tabpanel]'), a = armes(); B.peint(racine.querySelector('.at-ecu'), a, 420); racine.querySelector('.at-ecu').setAttribute('aria-label', tr`Votre emblème : ${dit()}`); racine.querySelector('.at-dit p').textContent = dit(); racine.querySelector('[data-fait=retour]').disabled = !passe.length;
  for (const b of racine.querySelectorAll('[role=tab]')) { const v = b.dataset.o === onglet; b.setAttribute('aria-selected', v); b.tabIndex = v ? 0 : -1; if (v) page.setAttribute('aria-labelledby', b.id); }
  if (page.dataset.o !== onglet) { page.dataset.o = onglet; page.innerHTML = PAGES[onglet](); page.scrollTop = 0; }
  const rien = { cm: !o.ch, di: !o.ch, c2: o.dv === 'plain' };
  for (const g of page.querySelectorAll('[role=group]')) {
    let un = null; for (const b of g.children) { const { k, v } = b.dataset, ici = k === 'dye' ? +v === M.prefs.dye : v === (o[k] || ''); b.setAttribute('aria-pressed', ici); b.tabIndex = -1; b.disabled = !!rien[k]; if (ici) un = b; if (b.firstElementChild) B.peint(b.firstElementChild, armes({ [k]: v || null }), k === 'ch' || k === 'dv' ? 110 : 170); else if (v === 'auto') b.style.setProperty('--c', armes({ [k]: 'auto' })[k === 'c2' ? 'm' : 'cm']); if (k === 'di') { b.title = b.lastElementChild.textContent = nomDi(v); b.setAttribute('aria-label', nomDi(v)); } }
    (un || g.firstElementChild).tabIndex = 0; g.classList.toggle('rien', !!rien[g.firstElementChild.dataset.k]);
  }
  for (const e of page.querySelectorAll('[data-dit]')) { const k = e.dataset.dit; e.textContent = k === 'ch' ? (o.ch ? NOMS.ch[o.ch] : tr`Sans symbole`) : k === 'dv' ? NOMS.dv[o.dv] : k === 'fo' ? NOMS.fo[o.fo] : rien[k] ? (k === 'c2' ? tr`le fond est uni` : tr`il n’y a pas de symbole`) : k === 'di' ? nomDi(o.di) : NOMS.co[o[k]]; }
  suite();
}
/* Une ombre au bas de la liste tant qu'il reste des choix plus bas */
function suite() { const e = racine && racine.querySelector('.at-page'); if (e) e.parentNode.classList.toggle('suite', e.scrollTop + e.clientHeight < e.scrollHeight - 12); }
function ferme() { M.ferme(); $('menu').inert = false; const b = racine.dataset.de; racine = null; $(b).focus({ preventScroll: true }); }
function ouvre(e) {
  passe = []; const n = esc(M.prefs.name.trim());
  M.ouvre(`<h2>${tr`Votre emblème`}</h2><div class="atelier"><div class="at-vue"><canvas class="at-ecu" role="img"></canvas><div class="at-dit">${n ? `<b>${n}</b>` : ''}<p aria-live="polite"></p><div class="at-actes"><button class="btn or" data-fait="hasard">${tr`Au hasard`}</button><button class="btn" data-fait="retour">${tr`Précédent`}</button></div></div></div><div class="at-choix"><div class="at-onglets" role="tablist">${ONGLETS.map(([k, t]) => `<button role="tab" id="at_${k}" data-o="${k}" aria-controls="at_page">${t}</button>`).join('')}</div><div id="at_page" class="at-page" role="tabpanel"></div></div></div>`, [[tr`Terminé`, ferme, 'rouge']], ferme);
  racine = $('modal').querySelector('.atelier'); racine.dataset.de = e.currentTarget.id; $('menu').inert = true; racine.querySelector('.at-page').onscroll = suite; montre();
  racine.onclick = q => { const b = q.target.closest('button'); if (!b || b.disabled) return; const { k, v, o, fait } = b.dataset; if (o) { onglet = o; M.son('clic'); montre(); } else if (fait) (fait === 'hasard' ? hasard : retour)(); else if (k === 'dye') { if (+v !== M.prefs.dye) change({}, +v); } else if (k) change({ [k]: v || null }); };
  /* Les flèches vont d'une vignette à l'autre, ou d'un onglet à l'autre ; Tab passe au groupe suivant */
  racine.onkeydown = q => {
    const b = q.target.closest('[role=tab],[role=group]>button'); if (!b) return; const L = [...b.parentNode.children], i = L.indexOf(b), c = Math.max(1, L.filter(x => x.offsetTop === L[0].offsetTop).length), j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + c, ArrowUp: i - c, Home: 0, End: L.length - 1 }[q.key]; if (j === undefined) return; q.preventDefault();
    const x = L[b.dataset.o ? (j + L.length) % L.length : j]; if (!x) return; if (x.dataset.o) { onglet = x.dataset.o; montre(); } else for (const y of L) y.tabIndex = y === x ? 0 : -1; x.focus();
  };
}
/* m : { prefs, dyes, garde(couleurChangee), son(nom), ouvre(html, boutons, fin), ferme() }, donnés par ui.js */
function branche(m) { M = m; $('grandEcu').onclick = $('composer').onclick = ouvre; $('hasard').onclick = hasard; root.addEventListener('resize', suite); }
root.FeodalisAtelier = { branche, ecu, tire, NOMS };
})(self);
