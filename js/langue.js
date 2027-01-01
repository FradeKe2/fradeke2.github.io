/* Féodalis — les langues. Le jeu est écrit en français ; chaque texte affiché passe par tr, et c'est lui qui le dit dans la langue du joueur.
   tr`Il reste ${n} hommes`  cherche « Il reste {0} hommes » dans js/langues/<langue>.js ; tr('…') fait de même avec un texte tout prêt.
   « Marche##vassal » : ce qui suit ## ne s'affiche pas, il distingue deux sens d'un même mot.
   Une langue peut demander la forme d'un mot d'après {0} : « {0} {0?miasto|miasta|miast} » en polonais (1, 2 à 4, 5 et plus), « {0}{0?e} » en turc (« Fransa’ya »). C'est son dictionnaire qui dit comment (formes) ; il peut aussi retoucher la phrase finie, pour souder un article en arabe.
   nom(x) : le nom d'un royaume, d'une ville ou d'une région, gardé en français par le moteur et dans les sauvegardes, traduit à l'affichage (js/langues/noms.js).
   Se charge avant tout le reste. Sans navigateur (tests), la langue est le français. */
(function (root) {
'use strict';
const doc = root.document, LISTE = [['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pl', 'Polski'], ['tr', 'Türkçe'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['zh', '简体中文'], ['ja', '日本語']], LOC = { en: 'en-GB', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', de: 'de-DE', it: 'it-IT', pl: 'pl-PL', tr: 'tr-TR', ar: 'ar-u-nu-latn', hi: 'hi-IN', zh: 'zh-CN', ja: 'ja-JP' };
/* Les écritures que nos polices gothiques n'ont pas : [titres, textes, ce qu'on demande à Google Fonts]. Chargées seulement pour la langue du joueur. */
const POLICES = { ar: ['Reem Kufi', 'Noto Naskh Arabic', 'Reem+Kufi:wght@400;700&family=Noto+Naskh+Arabic:wght@400;700'], hi: ['Rozha One', 'Laila', 'Rozha+One&family=Laila:wght@400;700'], zh: ['Ma Shan Zheng', 'Noto Serif SC', 'Ma+Shan+Zheng&family=Noto+Serif+SC:wght@400;700'], ja: ['Yuji Syuku', 'Shippori Mincho', 'Yuji+Syuku&family=Shippori+Mincho:wght@400;700'] };
let lang = 'fr', choisie = true, D = {}, NOMS = null, forme = null, fini = s => s;
if (doc) { let s = null; try { s = JSON.parse(localStorage.getItem('feodalis.langue')); } catch (e) {} const u = (/[?&]lang=(\w\w)/.exec(root.location.search) || [])[1]; if (LOC[u]) { s = u; try { localStorage.setItem('feodalis.langue', JSON.stringify(u)); } catch (e) {} } choisie = !!LOC[s]; lang = choisie ? s : 'en'; doc.documentElement.lang = lang; if (lang === 'ar') doc.documentElement.dir = 'rtl'; }
const manque = new Set(), cles = new WeakMap(), net = s => s.replace(/[\u00a0\u202f]/g, ' ').trim();
const pose = (s, v) => s.replace(/\{(\d+)(?:\?([^}]*))?\}/g, (q, i, f) => f === undefined ? v[i] : forme ? forme(String(v[i]).replace(/<[^>]*>/g, ''), f) : '');
function tr(s, ...v) {
  if (typeof s === 'string') { if (lang === 'fr') return v.length ? pose(s.split('##')[0], v) : s.split('##')[0]; }
  else if (lang === 'fr') { let r = s[0]; for (let i = 0; i < v.length; i++) r += v[i] + s[i + 1]; const k = r.indexOf('##'); return k < 0 ? r : r.slice(0, k); }
  let k = s; if (typeof s !== 'string') { k = cles.get(s); if (k === undefined) { k = s[0]; for (let i = 1; i < s.length; i++) k += `{${i - 1}}` + s[i]; cles.set(s, k); } }
  const d = D[net(k)]; if (d === undefined && k !== 'Féodalis' && /[a-zà-ÿ]/i.test(k.replace(/<[^>]*>|\{\d+\}/g, ''))) manque.add(net(k)); return fini(pose(d === undefined ? k.split('##')[0] : d, v));
}
/* Le nombre veut-il un pluriel dans cette langue ? plur(n) ? tr`${n} hommes` : tr`${n} homme` */
const plur = n => lang === 'fr' || lang === 'pt' ? Math.abs(n) >= 2 : Math.abs(n) !== 1;
const nf = {}, num = (v, d = 0, min = 0) => (nf[d + '/' + min] || (nf[d + '/' + min] = new Intl.NumberFormat(LOC[lang], { maximumFractionDigits: d, minimumFractionDigits: min }))).format(v);
/* Un pourcentage écrit comme il se doit : « 60 % » en français, « 60% » en anglais, « %60 » en turc */
const pc = (v, d = 0) => lang === 'tr' ? '%' + num(v, d) : num(v, d) + (/en|pt|it|pl|ar|hi|zh|ja/.test(lang) ? '%' : '\u00a0%');
/* « a, b et c » */
const liste = L => { L = [...L].map(String); if (typeof Intl.ListFormat === 'function') return new Intl.ListFormat(LOC[lang], { type: 'conjunction' }).format(L); return L.join(', '); };
/* Minuscule en milieu de phrase, sauf en allemand où les noms gardent leur capitale */
const bas = s => lang === 'de' ? s : s.toLocaleLowerCase(LOC[lang]), haut = s => s.charAt(0).toLocaleUpperCase(LOC[lang]) + s.slice(1), capitales = s => s.toLocaleUpperCase(LOC[lang]);
/* « de France », « d’Anjou » : en français seulement. Ailleurs, le nom tout seul : c'est la phrase traduite qui apporte sa préposition. */
const de = s => lang !== 'fr' ? s : (/^(<[^>]*>)*[aeiouyàâéèêëîïôûœ]/i.test(s) ? 'd’' : 'de ') + s;
function nom(s) { if (lang === 'fr' || !s) return s; const m = /^Fort (?:de |d’|d')(.+)$/.exec(s); if (m) return tr('Fort de {0}', nom(m[1])); const v = /^(.+)-la-Neuve$/.exec(s); if (v) return tr('{0}-la-Neuve', nom(v[1])); return NOMS && NOMS[s] || s; }
/* Sur la carte. police(titre) : le début d'une liste de polices, vide pour l'alphabet latin. traits(s) : ce qui se dessine d'un bloc le long d'une courbe, la lettre ou, en arabe et en hindi où les lettres se tiennent, le mot.
   place(s) : la largeur d'un texte, comptée en lettres latines. */
const police = titre => POLICES[lang] ? `"${POLICES[lang][titre ? 0 : 1]}", ` : '', LIE = /[\u0600-\u06ff\u0900-\u097f]/, traits = s => LIE.test(s) ? s.split(/(\s+)/).filter(Boolean) : [...s];
const place = s => { let n = 0; for (const c of s) n += c < '\u0590' ? 1 : /[\u064b-\u065f\u0670\u093c\u0941-\u0948\u094d\u0900-\u0902]/.test(c) ? 0 : c < '\u0700' ? 0.8 : c < '\u0980' ? 0.95 : 1.7; return n; };
/* Le texte écrit en dur dans la page */
function page(el) {
  if (lang === 'fr') return; const w = doc.createTreeWalker(el, 5), L = []; while (w.nextNode()) L.push(w.currentNode); L.push(el);
  for (const n of L) if (n.nodeType === 3) { const s = n.data.trim(); if (s && /[a-zà-ÿ]{2}/i.test(s) && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) n.data = n.data.replace(s, () => tr(s)); } else for (const a of ['title', 'aria-label', 'placeholder', 'alt']) if (n.getAttribute && n.getAttribute(a)) n.setAttribute(a, tr(n.getAttribute(a)));
}
const dico = (l, o) => { if (l === lang) Object.assign(D, o); }, formes = (l, f, r) => { if (l === lang) { forme = f; if (r) fini = r; } }, noms = (l, o) => { if (l === lang) NOMS = Object.assign(NOMS || {}, o); };
const choisir = l => { try { localStorage.setItem('feodalis.langue', JSON.stringify(l)); } catch (e) {} };
root.FeodalisLangue = { tr, nom, plur, num, pc, liste, bas, haut, capitales, de, police, traits, place, page, dico, noms, formes, choisir, manque, LISTE, get lang() { return lang; }, get choisie() { return choisie; }, get loc() { return LOC[lang]; }, essai(l, d, n) { lang = l; D = d || {}; NOMS = n || null; } };
if (doc && lang !== 'fr') { const v = (/v=(\d+)/.exec(doc.currentScript && doc.currentScript.src || '') || [])[1] || 0, base = doc.currentScript.src.replace(/langue\.js.*$/, 'langues/'); if (POLICES[lang]) doc.write(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${POLICES[lang][2]}&display=swap">`); for (const f of [lang, 'noms-' + lang]) doc.write(`<script src="${base}${f}.js?v=${v}"><\/script>`); }
if (typeof module !== 'undefined' && module.exports) module.exports = root.FeodalisLangue;
})(typeof self !== 'undefined' ? self : globalThis);
