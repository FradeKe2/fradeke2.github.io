/* Féodalis — les cultures du monde : où elles vivent, les noms de leurs villes et de leurs sanctuaires.
   Une culture décide des dessins (js/styles.js). Un pays est plus fin : il choisit les noms de lieux et le nom du sanctuaire.
   Les cartes d'origine n'ont que des cultures ; chaque carte lointaine a sa petite géographie, en longitude et latitude. */
(function (root) {
'use strict';
const { Game, R } = root.Feodalis, P = Game.prototype, { tr } = root.FeodalisLangue;

/* ---------- Pays → culture ---------- */
const DE = { roum: 'perse', caucase: 'byzance', turkmene: 'steppe', arabie: 'levant', egypte: 'levant', sud_inde: 'inde', lanka: 'inde', birmanie: 'inde', tai: 'inde', tibet: 'steppe', jurchen: 'chine', viet: 'chine', aino: 'japon', sahara: 'sahel', foret: 'guinee',
  sami: 'nordique', finnois: 'nordique', eston: 'nordique', baltes: 'nordique', rus: 'nordique', baltique: 'nord' };
/* Latitude d'une ligne brisée à la longitude lo */
const ligne = (L, lo) => { let k = 1; while (k < L.length - 1 && lo > L[k][0]) k++; const [a, b] = [L[k - 1], L[k]]; return a[1] + (b[1] - a[1]) * (lo - a[0]) / (b[0] - a[0]); };
const HIMALAYA = [[65, 38], [73, 35.4], [75, 34.9], [77, 33], [79, 31.4], [81.5, 30.2], [84, 28.9], [86.5, 28.1], [92, 28], [95, 29], [98, 28.8]],
  STEPPE = [[96, 41], [100.5, 40.1], [105, 39.7], [106.5, 41], [111, 41], [116, 42.2], [119, 43], [122, 44.6], [125, 48], [130, 60]],
  YALU = [[124, 39.7], [124.5, 40.1], [126.5, 41.5], [128.2, 41.7], [129.8, 42.9], [130.7, 42.2]],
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
  nordique: [tr('Église'), tr('Chapelle de bois'), tr('Église en bois debout'), tr('Cathédrale')], rus: [tr('Église'), tr('Chapelle de bois'), tr('Église de bois'), tr('Cathédrale')], finnois: bois, eston: bois, baltes: bois, sami: bois };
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
  sami: 'Jokkmokk,Arjeplog,Arvidsjaur,Gällivare,Karesuando,Lycksele,Åsele,Sorsele,Tärna,Kemijärvi,Sodankylä,Salla,Rovaniemi,Kvikkjokk,Saltdal,Pajala' });
})(typeof self !== 'undefined' ? self : globalThis);
