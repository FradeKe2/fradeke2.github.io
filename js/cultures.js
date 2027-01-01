/* Féodalis — les cultures du monde : où elles vivent, les noms de leurs villes et de leurs sanctuaires.
   Une culture décide des dessins (js/styles.js). Un pays est plus fin : il choisit les noms de lieux et le nom du sanctuaire.
   Les cartes d'origine n'ont que des cultures ; chaque carte lointaine a sa petite géographie, en longitude et latitude. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype, { tr } = root.FeodalisLangue;

/* ---------- Pays → culture ---------- */
const DE = { roum: 'perse', caucase: 'byzance', turkmene: 'steppe', arabie: 'levant', egypte: 'levant', sud_inde: 'inde', lanka: 'inde', birmanie: 'siam', tai: 'siam', tibet: 'steppe', jurchen: 'chine', viet: 'chine', aino: 'japon', sahara: 'sahel', foret: 'guinee',
  sami: 'nordique', finnois: 'nordique', eston: 'nordique', baltes: 'nordique', baltique: 'nord',
  germanie: 'nord', flandre: 'nord', boheme: 'nord', pologne: 'nord', hongrie: 'nord', valaque: 'nord', lombardie: 'sud', dalmatie: 'sud', ruthenie: 'rus', volga: 'nordique', bulgares: 'perse', couman: 'steppe', crimee: 'byzance', bulgarie: 'byzance', serbie: 'byzance',
  champa: 'khmer', java: 'khmer', malais: 'khmer', borneo: 'khmer', celebes: 'khmer', philippines: 'khmer' };
/* Latitude d'une ligne brisée à la longitude lo */
const ligne = (L, lo) => { let k = 1; while (k < L.length - 1 && lo > L[k][0]) k++; const [a, b] = [L[k - 1], L[k]]; return a[1] + (b[1] - a[1]) * (lo - a[0]) / (b[0] - a[0]); };
const HIMALAYA = [[65, 38], [73, 35.4], [75, 34.9], [77, 33], [79, 31.4], [81.5, 30.2], [84, 28.9], [86.5, 28.1], [92, 28], [95, 29], [98, 28.8]],
  STEPPE = [[96, 41], [100.5, 40.1], [105, 39.7], [106.5, 41], [111, 41], [116, 42.2], [119, 43], [122, 44.6], [125, 48], [130, 60]],
  YALU = [[124, 39.7], [124.5, 40.1], [126.5, 41.5], [128.2, 41.7], [129.8, 42.9], [130.7, 42.2]],
  POLOVTSES = [[20, 40], [27.9, 40], [28, 47.2], [30, 48.6], [32, 49.2], [34.5, 49.2], [37, 49.9], [40, 51], [43, 52], [46, 52.3], [51, 52.8]],
  PERSIDE = [[44.3, 37.4], [45.8, 34.5], [47.9, 30.6], [50, 28.4], [52, 26.9], [56.3, 26.6], [57, 25], [62, 24]];
const PAYS = {
  perse(lo, la) {
    if (lo < 35 && la < 31.7) return 'egypte'; if (lo > 31.9 && lo < 34.8 && la < 35.9 && la > 34.4) return 'byzance';
    if (lo > 41 && la > 42.9 || lo > 50 && lo < 57.6 && la > 40.3 || lo > 57 && la > 42.9) return 'turkmene';
    if (lo > 39.9 && lo < 46.3 && la > 40.2) return 'caucase'; if (lo < 30.3 && la > 35.8 || la > 40.5 && lo < 40 || la < 37.5 && la > 35.9 && lo < 36.4) return 'byzance';
    if (lo < 44.3 && la > 37.45) return 'roum'; if (lo > 44.3 && la > ligne(PERSIDE, lo)) return 'perse';
    return la < 30.3 ? 'arabie' : 'levant';
  },
  asiesud(lo, la) {
    if (lo < 72.2 && la > 32.8 || lo < 70 && la > 31 || lo < 66.9) return 'perse'; if (la > ligne(HIMALAYA, lo)) return 'tibet';
    if (lo > 79.6 && la < 9.9) return 'lanka'; if (lo > 94.2 && la < 26.6 || lo > 92.4 && la < 21.6) return 'birmanie'; return la < 15.9 || lo > 77.8 && la < 19.4 && lo < 84 ? 'sud_inde' : 'inde';
  },
  chine(lo, la) {
    if (lo > 128.4 && la < 34.7 || lo > 125 && la < 30.5) return 'japon'; if (lo > 124.3 && la < ligne(YALU, lo)) return 'coree'; if (la > ligne(STEPPE, lo)) return 'steppe';
    if (lo < 102.9 && la > 27.8 && la < 38.4 - (lo - 96.6) * 0.27) return 'tibet'; if (lo > 103.2 && lo < 108.1 && la < 22.6) return 'viet'; if (lo < 98.4 && la < 25.6) return 'birmanie'; return lo < 104 && la < 22.6 ? 'tai' : 'chine';
  },
  japon(lo, la) {
    if (lo > 139 && la > 41.35) return 'aino'; if (lo > 129 && lo < 129.6 && la > 34 && la < 34.8 || lo > 128.3 && la < 34 || lo > 130 && la < 41.35 && lo > 130.75) return 'japon'; return lo < 130.75 && la < ligne(YALU, lo) ? 'coree' : 'jurchen';
  },
  afrique: (lo, la) => la > 17.15 ? 'sahara' : la > (lo > 11 ? 10 : lo > 5 ? 10.5 : lo < -13 ? 12.9 : 11.2) ? 'sahel' : lo > 0.6 ? 'guinee' : 'foret',
  scandinavie(lo, la) {
    if (la > 65.2 && lo > 15 && lo < 29 && !(lo > 21.4 && la < 66.2) || la > 66.6 && lo > 16.5) return 'sami'; if (la < (lo < 10 ? 54.75 : 54.6) && lo < 19.2) return 'baltique'; if (la > 59.75 && lo > 20.6 && !(la > 59.7 && la < 60.2 && lo > 28)) return lo > 31.3 && la < 61 ? 'rus' : 'finnois';
    if (lo > 27.5 && la < 60.2) return 'rus'; if (lo > 21.6 && la > 57.75) return 'eston'; return lo > 19.4 && la < 57.8 && !(lo < 20.2 && la > 56) ? 'baltes' : 'nordique';
  },
  empire(lo, la) {
    if (lo > 19.3 && la > 53.6) return 'baltes'; if (la > 52.95 && lo > 10.6 && lo < 16.6) return 'baltique'; if (lo > (la > 51.4 ? 14.7 : 15.3) && la > 50.3 || lo > 18.2 && la > 49.4) return 'pologne';
    if (lo > 12.4 && lo < 18.2 && la > 48.75) return la < 50.75 ? 'boheme' : 'germanie'; if (lo > 16.3 && la > 45.9 && (la < 48.1 || lo > 17)) return 'hongrie'; if (lo > 14 && la < 45.9) return 'dalmatie';
    if (lo > 6.9 && la < (lo < 8.3 ? 45.95 : 46.35)) return 'lombardie'; if (lo < 6.9 && la < 44.9) return 'sud'; if (la > 50.75 && lo < 6.5 && lo > 2.6) return 'flandre'; return lo < (la > 49.6 ? 5.8 : la > 47.6 ? 6.6 : 7) ? 'nord' : 'germanie';
  },
  rus(lo, la) {
    if (lo > 32.3 && lo < 38.4 && la < 45.45) return 'crimee'; if (lo > 28 && la < ligne(POLOVTSES, lo)) return 'couman'; if (lo > 47.4 && la < 55.9) return 'bulgares'; if (lo > 43.6 && la > 52.3 && la < 59 || lo > 46.8) return 'volga';
    if (la < 48.4) return lo < 25.9 && la > 45.4 ? 'hongrie' : 'valaque'; if (lo < 23.2 && la > 49.9 && la < 53.4) return 'pologne'; if (la > 53.4 && la < 57.8 && lo < (la > 56 ? 27.6 : la > 54.6 ? 26.2 : 23.4)) return 'baltes';
    if (la > 57.8 && la < 59.85 && lo < 27.6) return 'eston'; return la > 59.85 && lo < 31.6 || la > 60.3 && lo < 37 ? 'finnois' : la > 54.2 ? 'rus' : 'ruthenie';
  },
  byzance(lo, la) {
    if (lo > 32.3 && lo < 38.4 && la > 44.2 && la < 45.35) return 'crimee'; if (lo > 38.4 && la > 41.3 && la < 44.6) return 'caucase'; if (lo > 28.2 && la > 45.2 || lo > 36 && la > 43.5) return 'couman';
    if (la > 45.2 && lo < 25.6 && (lo < 22.4 || la > 45.75)) return 'hongrie'; if (lo > 22.4 && la > 43.85) return 'valaque'; if (lo < 18.7 && la < 41) return 'lombardie'; if (lo < 22.4 && la > 42.15) return lo < 17.6 ? 'dalmatie' : 'serbie'; if (lo > 22.4 && lo < 28.8 && la > 42.1) return 'bulgarie';
    if (lo > 35.7 && la < 36.55 || lo > 36.7 && la < 37.4) return 'levant'; if (lo > 34.2 && lo < 36.7 && la < 38) return 'byzance'; return lo > 30.6 && la > 37.35 && la < (lo > 38 ? 40.2 : 40.7) && lo < 39.9 || lo > 36.7 && la < 40.2 ? 'roum' : 'byzance';
  },
  asiesudest(lo, la) {
    if (lo > 119 && la > 21.5) return 'philippines'; if (la > 22.9 && lo > 104.8 || la > 21.55 && lo > 108 || la > 18 && lo > 108.4) return 'chine'; if (la < 15 && lo < 94.4) return 'malais';
    if (lo > 103.6 && la > 17.9 && !(lo < 104.8 && la < 19.4)) return 'viet'; if (la > 9.9 && lo < (la > 19.4 ? 97.2 : la > 15.9 ? 98.2 : 99)) return 'birmanie'; if (lo > (la > 16 ? 106 : la > 12.4 ? 107.6 : 107.4) && lo < 110 && la > 10.8) return 'champa'; if (lo > 105.6 && lo < 107 && la > 16.4) return 'champa';
    if (lo < 107.8 && la > 8.4 && !(lo < 101 && la < 11)) return la > 15.9 ? 'tai' : 'khmer'; if (lo > 116.8 && (la > 7.3 || lo > 119.2 && la > 4)) return 'philippines'; if (la < -5.7 && lo < 119.2) return 'java'; return lo > 118.7 ? 'celebes' : lo > 108.4 ? 'borneo' : 'malais';
  } };
const ancienne = P.culture; // les six cartes d'origine gardent leur règle, dans towns.js
P.pays = function (i) { const f = PAYS[this.map.key]; return f ? f(...this.geo(i)) : ancienne.call(this, i); };
P.culture = function (i) { const p = this.pays(i); return DE[p] || p; };

/* ---------- Sanctuaires : le nom général, puis les trois niveaux ---------- */
const mosquee = [tr('Mosquée'), tr('Oratoire'), tr('Mosquée'), tr('Grande Mosquée')], temple = [tr('Temple'), tr('Petit sanctuaire'), tr('Temple'), tr('Grand temple')], pagode = [tr('Pagode'), tr('Petit stûpa'), tr('Pagode'), tr('Grande pagode')], bois = [tr('Sanctuaire'), tr('Bois sacré'), tr('Enclos sacré'), tr('Grand sanctuaire')];
R.cultes = { maghreb: mosquee, andalou: mosquee, levant: mosquee, arabie: mosquee, egypte: mosquee, perse: mosquee, roum: mosquee, turkmene: mosquee, sahara: mosquee, sahel: [tr('Mosquée'), tr('Oratoire'), tr('Mosquée de banco'), tr('Grande Mosquée')],
  inde: temple, sud_inde: temple, lanka: pagode, birmanie: pagode, tai: pagode, tibet: [tr('Monastère'), tr('Chörten'), tr('Monastère'), tr('Grand monastère')], steppe: [tr('Sanctuaire'), tr('Autel du Ciel'), tr('Sanctuaire'), tr('Grand sanctuaire')],
  chine: [tr('Temple'), tr('Petit temple'), tr('Temple'), tr('Grande pagode')], jurchen: [tr('Temple'), tr('Petit temple'), tr('Temple'), tr('Grande pagode')], viet: [tr('Pagode'), tr('Petite pagode'), tr('Pagode'), tr('Grande pagode')], coree: [tr('Temple'), tr('Ermitage'), tr('Temple'), tr('Grande pagode')],
  japon: [tr('Sanctuaire'), tr('Sanctuaire shintô'), tr('Temple'), tr('Grande pagode')], aino: [tr('Autel'), tr('Autel des kamuy'), tr('Enclos sacré'), tr('Grand autel')], guinee: [tr('Sanctuaire'), tr('Bois sacré'), tr('Autel des ancêtres'), tr('Grand sanctuaire')], foret: [tr('Sanctuaire'), tr('Bois sacré'), tr('Autel des ancêtres'), tr('Grand sanctuaire')],
  nordique: [tr('Église'), tr('Chapelle de bois'), tr('Église en bois debout'), tr('Cathédrale')], rus: [tr('Église'), tr('Chapelle de bois'), tr('Église de pierre blanche'), tr('Cathédrale')], ruthenie: [tr('Église'), tr('Chapelle de bois'), tr('Église de pierre blanche'), tr('Cathédrale')], bulgares: mosquee, volga: bois,
  khmer: [tr('Temple'), tr('Petit sanctuaire'), tr('Temple'), tr('Temple-montagne')], champa: temple, java: temple, malais: temple, borneo: temple, celebes: temple, philippines: temple, finnois: bois, eston: bois, baltes: bois, sami: bois };
P.workName = function (b, k, l) { const c = k === 'eglise' && (R.cultes[this.pays(b.i)] || R.cultes[b.cul]); return c ? c[l] : l ? R.works[k].lv[l - 1] : R.works[k].name; };

/* ---------- Noms de lieux : par culture, puis par pays ---------- */
Object.assign(R.names, {
  nordique: 'Sigtuna,Birka,Kaupang,Borgund,Urnes,Lade,Avaldsnes,Kungahälla,Vadstena,Alvastra,Husaby,Strängnäs,Söderköping,Skänninge,Nyköping,Jelling,Ringsted,Lejre,Falsterbo,Dragør,Sorø,Vordingborg,Kalundborg,Randers,Horsens,Halmstad,Varberg,Sarpsborg,Voss,Veøy,Stiklestad,Levanger,Steinkjer,Konghelle,Arboga,Köping',
  steppe: 'Khorin Ordo,Kerulen,Bourkhan,Delioun,Köke Nor,Onon,Toula,Saari Keher,Baldjouna,Dalan,Boulagan,Khalkha,Ouldja,Onguin,Dolon Nor,Bouyant,Tamir,Khangaï,Bayan,Tsagan Nor,Altan Obo,Ergune,Khar Ous,Sarigol,Boro Obo,Khentei,Togla,Kara Tün,Khadasan,Ordou-Noyon',
  perse: 'Qazvin,Zandjan,Abhar,Sava,Kachan,Natanz,Naïn,Ardestan,Golpayegan,Nahavand,Dinavar,Estakhr,Firouzabad,Kazeroun,Siraf,Darabgerd,Sirdjan,Bam,Djiroft,Tabas,Toun,Qaïn,Djam,Farah,Merv er-Roud,Abivard,Nasa,Damghan,Bastam,Amol,Lahidjan,Ardabil,Maragha,Khoy,Nakhitchevan,Termez,Kech,Andkhoï',
  inde: 'Khajuraho,Vidisha,Sanchi,Mathura,Ayodhya,Prayaga,Kalinjar,Ranthambor,Nagor,Nadol,Chittor,Mandor,Modhera,Somnath,Dwarka,Girnar,Vallabhi,Ellora,Nasik,Kolhapour,Udayapour,Omkareshwar,Amarkantak,Gaya,Vaishali,Pataliputra,Champa,Tamralipti,Konarak,Puri,Bhubaneshwar,Sirpour,Kurukshetra,Thanesar,Ujjain',
  chine: 'Yangzhou,Mingzhou,Wenzhou,Shaoxing,Zhenjiang,Huzhou,Jiaxing,Jingdezhen,Raozhou,Yingtian,Zhending,Hejian,Luzhou,Fengxiang,Qingzhou,Weizhou,Yuezhou,Ezhou,Jizhou,Shaozhou,Zhangzhou,Meizhou,Huizhou,Langzhou,Zizhou,Kuizhou,Hezhong,Laizhou,Caizhou,Haozhou,Changzhou,Taizhou,Quzhou,Jiangzhou,Suizhou,Xuzhou',
  coree: 'Gangneung,Samcheok,Wonju,Chungju,Cheongju,Gongju,Buyeo,Iksan,Namwon,Gwangju,Suncheon,Jinju,Sangju,Miryang,Gimhae,Ulju,Yeongju,Anbyeon,Haeju,Suju,Ganghwa,Inju,Uiju,Anju,Yeongbyeon,Hwangju,Pungju,Damyang,Chunju,Icheon,Uiseong,Boseong,Hongju',
  japon: 'Nara,Uji,Ôtsu,Sakai,Naniwa,Sakamoto,Tsu,Kuwana,Sunpu,Mishima,Odawara,Kashima,Katori,Nikkô,Utsunomiya,Shirakawa,Sakata,Kisakata,Naoetsu,Tsuruga,Wakasa,Miyazu,Izushi,Akashi,Onomichi,Tomo,Naruto,Kotohira,Dazaifu,Aso,Kirishima,Munakata,Miyazaki,Yoshino,Kôya,Suwa',
  sahel: 'Dia,Kabara,Tirekka,Bamba,Goundam,Aoukar,Silla,Ghiyarou,Zaghari,Gaya,Bentia,Daoura,Rano,Garoun Gabas,Katsina,Manan,Kaka,Logone,Kousseri,Makari,Kangaba,Dakadjalan,Kirina,Narena,Tabou,Siby,Bambougou,Nioro,Goumbou,Méma,Sokolo,Kala,Ténenkou,Hombori,Douentza',
  guinee: 'Owo,Ilesha,Ijébou,Ondo,Kétou,Savé,Allada,Gléhoué,Idah,Aguleri,Awka,Nsoukka,Oudo,Esié,Oshogbo,Ila,Ekiti,Akouré,Ikaré,Notsé,Tado,Popo,Nembé,Warri,Offa,Ouromi,Ekpoma,Igbo-Ora,Ikoyi,Issélé',
  /* pays plus précis */
  roum: 'Sivas,Césarée,Aksaray,Nigdé,Tokat,Beyshehir,Laranda,Héraclée,Kirshehir,Mélitène,Divrigui,Erzincan,Kharpout,Elbistan,Akshehir,Kutahya,Van,Bitlis,Manzikert,Ardjich,Ahlat Kala,Tchoroum',
  caucase: 'Mtskheta,Koutaïssi,Ani,Kars,Gori,Dmanissi,Ouplistsikhé,Artanoudji,Roustavi,Télavi,Dvin,Lori,Haghpat,Sanahin,Guélati,Akhaltsikhé,Khertvissi,Tmogvi,Vardzia,Tsikhé-Goudji',
  turkmene: 'Djend,Sighnaq,Yanghikent,Barchkent,Saouran,Otrar,Dihistan,Ouzboï,Tarki,Semender,Madjar,Kyzyl-Kala,Ak-Tépé,Karadja,Sary-Kamych,Balkhan-Ata',
  arabie: 'Khaybar,Fadak,Taïf,Djeddah,Al-Oula,Tayma,Doumat,Fayd,Hadjr,Qatif,Al-Ahsa,Djoulfar,Sohar,Bahla,Rostaq,Qalhat,Mascate,Izki,Dibba,Tabouk',
  egypte: 'Assouan,Esna,Al-Ouqsour,Qina,Akhmim,Siout,Achmounein,Bahnasa,Fayoum,Atfih,Bilbeis,Damiette,Rosette,Tinnis,Mahalla,Fouwa,Samannoud,Aydhab,Qousseir',
  sud_inde: 'Chidambaram,Kumbakonam,Darasuram,Nagapattinam,Uraiyur,Karur,Srirangam,Mahabalipuram,Rameshwaram,Korkai,Kayal,Suchindram,Belur,Talakad,Banavasi,Hangal,Badami,Aihole,Balligavi,Srisailam,Hanamkonda,Palampet,Draksharama,Tirupati,Kollam,Muziris,Vengi,Tirukoyilur',
  lanka: 'Anuradhapura,Dambadeniya,Yapahuwa,Sigiriya,Dambulla,Mihintale,Gokanna,Mahiyangana,Kataragama,Panduvasnuvara,Kelaniya,Matara,Ritigala,Medirigiriya,Mahagama',
  birmanie: 'Srikshetra,Thaton,Halin,Beikthano,Kyaukse,Tagaung,Salé,Popa,Myinkaba,Bassein,Dala,Martaban,Minbou,Magwé,Taungdwin,Meiktila,Myinzaing,Launggyet',
  tai: 'Chiang Saen,Phayao,Khelang,Fang,Phrae,Nan,Muang Sing,Muang La,Muang Yong,Chiang Tung,Vieng Kham,Wiang Kum Kam,Wiang Kalong,Muang Hun,Muang Long,Muang Ou',
  tibet: 'Samyé,Sakya,Réting,Drigung,Tsourphou,Densatil,Toling,Tsaparang,Yarlung,Tsétang,Narthang,Ralung,Taklung,Khorchak,Tingri,Nyenang,Lhatsé,Nédong,Lithang,Nangchen,Karzé,Shalou',
  jurchen: 'Ningouta,Ningjiang,Binzhou,Xianping,Hanzhou,Shuangcheng,Wuguo,Helan,Hulun,Huifa,Yehe,Hada,Oula,Longzhou,Xinzhou,Chuhe,Zhaozhou,Pubei',
  viet: 'Hoa Lu,Thien Truong,Co Loa,Van Don,Dai La,Luy Lau,Phu Dong,Ai Chau,Dien Chau,Lam Son,Long Bien,Bac Giang,Lang Son,Yen Tu,Phat Tich,Chi Linh,Tam Dai,Quang Nguyen',
  aino: 'Kusur,Saru,Shibuchari,Usu,Mukawa,Yufutsu,Yoichi,Otarunai,Rumoi,Soya,Shari,Akkesi,Piratori,Kayabe,Uraka,Samani,Poropet,Esan',
  sahara: 'Azougui,Chinguetti,Tegdaoust,Tessalit,Essouk,Tadeliza,Azelik,Marandet,Iférouane,Fachi,Dirkou,Séguédine,Djado,Boudjbeha,Abalessa,Tin Téhoun,Akjoujt,Taghaza,Tichitt',
  foret: 'Bono-Manso,Wenchi,Adansemanso,Asantemanso,Bouna,Bondoukou,Séguéla,Odienné,Boundiali,Korhogo,Touba,Nzérékoré,Kissidougou,Beyla,Kouroussa,Labé,Timbo,Boké,Kansala,Farim,Mitombo,Yendi,Gambaga,Kintampo,Tengréla',
  finnois: 'Raisio,Koroinen,Hollola,Hattula,Rapola,Lempäälä,Sastamala,Ulvila,Eura,Laitila,Porvoo,Viipuri,Sortavala,Kurkijoki,Savilahti,Kokemäki,Liminka,Pirkkala,Tiuri,Halikko',
  eston: 'Varbola,Otepää,Viljandi,Soontagana,Valjala,Rakvere,Lihula,Mouhou,Kuusalu,Tarbatu,Lohu,Leole,Pöide,Jaani',
  baltes: 'Daugmale,Koknese,Jersika,Tricatene,Cesis,Mezotne,Tervete,Apuole,Trakai,Vilnia,Voruta,Kaunas,Merkine,Birzai,Truso,Kaup,Romuva,Palanga,Grobina,Dubingiai,Ukmerge,Satesele',
  baltique: 'Ratzebourg,Schwerin,Rostock,Wismar,Stargard,Arkona,Ralswiek,Demmin,Wolgast,Stettin,Cammin,Wolin,Stolp,Plön,Oldenbourg,Segeberg,Eutin,Itzehoe,Puck,Oliva,Belgard,Köslin',
  rus: 'Staraïa Roussa,Torjok,Porkhov,Izborsk,Gdov,Velikié Louki,Toropets,Vitebsk,Orcha,Droutsk,Minsk,Braslav,Oussviaty,Koporié,Valdaï,Bejetsk,Louga,Kholm,Opotchka,Nevel,Smolensk,Volotchok',
  sami: 'Jokkmokk,Arjeplog,Arvidsjaur,Gällivare,Karesuando,Lycksele,Åsele,Sorsele,Tärna,Kemijärvi,Sodankylä,Salla,Rovaniemi,Kvikkjokk,Saltdal,Pajala',
  /* cartes de la v21 */
  germanie: 'Goslar,Halberstadt,Hildesheim,Quedlinbourg,Naumbourg,Mersebourg,Paderborn,Corvey,Soest,Dortmund,Bonn,Coblence,Worms,Spire,Heilbronn,Esslingen,Ulm,Constance,Fribourg,Schaffhouse,Kempten,Memmingen,Landshut,Straubing,Passau,Linz,Melk,Krems,Klosterneubourg,Villach,Klagenfurt,Brixen,Innsbruck,Bamberg,Eger,Rothenbourg,Dinkelsbühl,Hall,Fulda,Marbourg,Gelnhausen,Kassel,Göttingen,Celle,Stade,Verden,Altenbourg,Zwickau,Freiberg,Torgau,Wittenberg,Francfort,Hambourg,Bâle,Münster,Bautzen',
  flandre: 'Bruges,Ypres,Courtrai,Audenarde,Alost,Termonde,Malines,Anvers,Lierre,Tirlemont,Saint-Trond,Tongres,Maastricht,Ruremonde,Nimègue,Tiel,Deventer,Zwolle,Kampen,Stavoren,Leeuwarden,Dordrecht,Haarlem,Leyde,Middelbourg,Breda,Bois-le-Duc',
  boheme: 'Vyšehrad,Kutná Hora,Kolín,Mělník,Litoměřice,Žatec,Plzeň,Písek,Tábor,Hradec Králové,Chrudim,Litomyšl,Sázava,Brno,Znojmo,Jihlava,Olomouc,Přerov,Velehrad,Opava,Loket,Kadaň,Teplá,Třebíč',
  pologne: 'Gniezno,Kruszwica,Płock,Włocławek,Łęczyca,Sieradz,Kalisz,Poznań,Santok,Międzyrzecz,Głogów,Legnica,Opole,Bytom,Wiślica,Sandomierz,Lublin,Tyniec,Bochnia,Radom,Czersk,Pułtusk,Łomża,Nakło,Bydgoszcz,Lubusz,Krosno,Nysa,Ostrów,Trzemeszno',
  hongrie: 'Győr,Sopron,Pécs,Veszprém,Székesfehérvár,Tihany,Eger,Vác,Buda,Pest,Szeged,Kalocsa,Bács,Csanád,Bihar,Nagyvárad,Nyitra,Pozsony,Trencsén,Zólyom,Gyulafehérvár,Torda,Dés,Szatmár,Munkács,Ungvár,Kapuvár,Somogyvár,Kőszeg',
  valaque: 'Severin,Curtea,Argeș,Câmpulung,Târgoviște,Buzău,Brăila,Giurgiu,Bacău,Roman,Neamț,Suceava,Siret,Iași,Hârlău,Vaslui,Bârlad,Tecuci,Galați,Orhei,Hotin,Slatina,Caracal',
  lombardie: 'Vérone,Pise,Aquilée,Côme,Lodi,Crema,Crémone,Plaisance,Pavie,Novare,Verceil,Asti,Alba,Alexandrie,Tortone,Savone,Turin,Suse,Ivrée,Aoste,Bergame,Brescia,Mantoue,Vicence,Padoue,Trévise,Chioggia,Udine,Parme,Modène,Reggio,Ferrare,Ravenne,Imola,Faenza,Rimini,Lucques,Pistoia,Otrante,Brindisi,Lecce,Gallipoli',
  dalmatie: 'Zadar,Nin,Šibenik,Split,Trogir,Knin,Senj,Krk,Rab,Karlovac,Sisak,Zagreb,Križevci,Požega,Vukovar,Osijek,Jajce,Travnik,Visoko,Banja Luka,Bihać,Cazin,Modruš',
  serbie: 'Studenica,Stari Ras,Žiča,Prizren,Pristina,Novo Brdo,Peć,Kotor,Bar,Ulcinj,Shkodër,Trebinje,Foča,Višegrad,Užice,Kruševac,Niš,Smederevo,Golubac,Šabac,Zvornik,Srebrenica,Blagaj,Ston',
  bulgarie: 'Preslav,Pliska,Madara,Shumen,Lovetch,Pleven,Vratsa,Vidin,Rila,Melnik,Kyoustendil,Samokov,Plovdiv,Stara Zagora,Sliven,Yambol,Bourgas,Sozopol,Nessebar,Provadia,Roussé,Svichtov,Nikopol,Tcherven,Kavarna,Kaliakra',
  ruthenie: 'Vychhorod,Belgorod,Vassiliev,Bogouslav,Kanev,Loubetch,Ovroutch,Iskorosten,Pinsk,Bérestié,Dorogobouj,Ostrog,Kremenets,Bouzsk,Zvenigorod,Terebovlia,Belz,Kholm,Sanok,Kolomyia,Bakota,Pryluky,Loubny,Poutivl,Rylsk,Troubtchevsk,Vchtchij,Karatchev,Mtsensk,Voronej,Ielets,Lipetsk',
  couman: 'Sougrov,Balin,Cherkessk,Bielaïa Veja,Oleshyé,Kosogorsk,Tor,Khortitsa,Azaq,Tana,Madjar,Kouman,Sharkel,Bogaz,Ak-Kermen,Oren,Tourla,Salnitsa,Kremen,Terter,Ourousba,Yailaq,Kichlaq,Kara Kobda,Sary-Taou,Bouzoulouk',
  bulgares: 'Souvar,Biliar,Oshel,Djouketaou,Kachan,Tetiouch,Bagdajik,Kermentchouk,Tankeïevka,Khouljach,Mourza,Kazan,Simbir,Samar,Bourtas,Zolotarevka',
  volga: 'Kokshaïsk,Sernour,Morki,Chernour,Alatyr,Ardatov,Temnikov,Kadom,Sarov,Arzamas,Obran-Och,Koudyma,Unja,Veles,Glazov,Idnakar,Sepytch,Kaï,Kotelnitch,Nikoulitsyn,Oust-Vym,Yarensk,Tcherdyn,Solvytchegodsk',
  crimee: 'Alouchta,Gourzouf,Partenit,Symbolon,Kalamita,Doros,Eski-Kermen,Kaffa,Bosporos,Phoulloi,Phanagoria,Hermonassa,Kerkinitis,Lambat,Foros',
  khmer: 'Hariharalaya,Koh Ker,Beng Mealea,Banteay Srei,Banteay Chhmar,Preah Vihear,Preah Khan,Phnom Bakheng,Phnom Kulen,Phnom Chisor,Phnom Da,Angkor Borei,Oudong,Lovek,Ta Prohm,Sdok Kak Thom,Muang Tam,Muang Singh,Phetchabun,Phetchaburi,Nakhon Pathom,Ratchaburi,Ayodhya,Chantaburi,Kratié,Stung Treng,Battambang,Pursat,Kampot,Samrong,Vat Phou',
  champa: 'My Son,Tra Kieu,Dong Duong,Khuong My,Chien Dan,Po Nagar,Po Klong Garai,Po Rome,Nha Trang,Phan Rang,Phan Ri,Quang Tri,Hue,Thi Nai,Banh It,Duong Long,Hung Thanh,Tuy Hoa,Kon Tum,Pleiku,Yang Prong',
  java: 'Prambanan,Borobudur,Dieng,Medang,Kahuripan,Singhasari,Panataran,Blitar,Gelgel,Goa Gajah,Tampaksiring,Banten Girang,Sunda Kelapa,Galuh,Kawali,Cirebon,Demak,Lasem,Gresik,Hujung Galuh,Pasuruan,Lumajang,Banyuwangi,Sumenep,Wonogiri,Salatiga,Selaparang,Taliwang,Pajajaran',
  malais: 'Muara Takus,Muaro Jambi,Pagaruyung,Barus,Padang Lawas,Perlak,Pasai,Tamiang,Aru,Kota Cina,Rokan,Siak,Inderagiri,Tulang Bawang,Bengkulu,Krui,Kota Kapur,Gangga Negara,Bernam,Klang,Muar,Pekan,Terengganu,Kelantan,Pattani,Songkhla,Phatthalung,Trang,Takuapa,Chaiya,Bujang',
  borneo: 'Santubong,Miri,Limbang,Bintulu,Mukah,Kuching,Sambas,Mempawah,Landak,Sintang,Sukadana,Kotawaringin,Sampit,Muara Kaman,Amuntai,Marabahan,Martapura,Pasir,Berau,Bulungan,Tarakan,Kinabatangan,Sandakan,Kinarut,Tempasuk',
  celebes: 'Malangke,Bantaeng,Bone,Soppeng,Wajo,Sidenreng,Mandar,Palu,Poso,Gorontalo,Limboto,Manado,Bolaang,Banggai,Kendari,Wolio,Selayar,Bima,Dompu,Larantuka,Ende,Dili,Kupang,Buru,Alor',
  philippines: 'Maynila,Namayan,Cainta,Lubao,Lingayen,Vigan,Laoag,Aparri,Tuguegarao,Sorsogon,Naga,Legazpi,Ibalon,Mamburao,Bulalacao,Oton,Aklan,Hamtik,Mactan,Limasawa,Tandag,Surigao,Dapitan,Kota Bato,Jolo,Taytay,Bohol' });
})(typeof self !== 'undefined' ? self : globalThis);
