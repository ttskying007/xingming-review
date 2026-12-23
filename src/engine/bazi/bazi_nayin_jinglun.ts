/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字纳音·释六十甲子精论：逐甲子柱对组合吉忌规则（B280）
 *
 * 权威原文（《三命通会》卷一 @16245 起「甲子从革之金……癸亥具纯阳之数」段，30 组
 * 纳音对逐段精论+十家引注）。落表原则：逐段直录，吉柱对（xi）/忌柱对（ji）为原文
 * 明文组合规则；十家引注以 source 标记保留。解释型+结构化规则数据，本体不计分（红线 5）。
 *
 * OCR 校勘登记：原文「巳卯自死之土」为「己卯」形讹；「已丑」为「己丑」之讹；
 * 尅→克、葢→盖、玅→妙、乆→久等从今文。
 * 段落附论（丙戌库气/乙巳戊午盛炎/乙卯癸巳死绝清明/神头禄诸则/十二纳音定性长论）
 * 未入本表，登记为 B281 候选。
 */

export interface NayinPairRuleComment {
  source: string;
  text: string;
}

export interface NayinPairMember {
  jiazi: string;
  status: string;
  statusNote: string;
}

export interface NayinPairTarget {
  target: string;
  note: string;
}

export interface NayinPairRule {
  pair: string;              // '甲子乙丑'（两柱连写）
  nayin: string;
  members: NayinPairMember[];
  perMember: Record<string, { xi: NayinPairTarget[]; ji: NayinPairTarget[] }>;
  comments: NayinPairRuleComment[];
  raw: string;
}

export const NAYIN_PAIR_RULES: NayinPairRule[] = [
  {
    pair: '甲子乙丑', nayin: '海中金',
    members: [
      { jiazi: '甲子', status: '从革之金', statusNote: '其气散' },
      { jiazi: '乙丑', status: '自库之金', statusNote: '火不能克，盖已藏之金自无克害' },
    ],
    perMember: {
      '甲子': {
        xi: [
          { target: '戊申', note: '土相之则吉，戊申乃金临官之地，土者更旺于子必能生成' },
          { target: '癸巳', note: '水相之则吉，癸巳系金生于巳水旺于子，纳音各有所归，又为朝元禄' },
        ],
        ji: [
          { target: '丁卯', note: '火忌' }, { target: '丁酉', note: '火忌' }, { target: '戊午', note: '火忌' },
        ],
      },
      '乙丑': {
        xi: [],
        ji: [{ target: '己丑', note: '独忌己丑己未之火' }, { target: '己未', note: '独忌己丑己未之火' }],
      },
    },
    comments: [
      { source: '阎东叟', text: '甲子金为进神，禀沈潜虚中之德，四时皆吉；入贵格承旺气则术业精微，主夺魁之荣' },
      { source: '阎东叟', text: '乙丑为正印，具大福德；秋冬富贵寿考，春夏吉中有凶；入格则建功享福，带煞类为凶会' },
      { source: '玉霄宝鉴', text: '甲子乙丑未成器金，见火则成，多见则吉' },
    ],
    raw: '甲子从革之金其气散……忌丁卯丁酉戊午之火；乙丑自库之金火不能克……独忌己丑己未之火。',
  },
  {
    pair: '丙寅丁卯', nayin: '炉中火',
    members: [
      { jiazi: '丙寅', status: '赫曦之火', statusNote: '无水制之则有燔灼炎烈之患，水不可过' },
      { jiazi: '丁卯', status: '伏明之火', statusNote: '气弱，宜木生之，遇水则凶' },
    ],
    perMember: {
      '丙寅': { xi: [{ target: '甲寅', note: '独爱甲寅之水就位济之，又名朝元禄' }], ji: [] },
      '丁卯': { xi: [], ji: [{ target: '乙卯', note: '乙卯乙酉水最毒' }, { target: '乙酉', note: '乙卯乙酉水最毒' }] },
    },
    comments: [
      { source: '五行要论', text: '丙寅火含灵明冲粹之气，四时生生之德，入贵格则文彩发应，主魁甲之贵' },
      { source: '五行要论', text: '丁卯沐浴之火，含雷动风作之气；水济则达，土载之则基厚，以木资之为文彩，以金槖之；更逢夏令则凶暴' },
      { source: '鬼谷遗文', text: '丙寅丁卯秋冬宜以保持（注：火无西旺，火至秋冬势恐不久）' },
    ],
    raw: '丙寅赫曦之火……独爱甲寅之水就位济之又名朝元禄；丁卯伏明之火气弱宜木生之遇水则凶乙卯乙酉水最毒。',
  },
  {
    pair: '戊辰己巳', nayin: '大林木',
    members: [
      { jiazi: '戊辰', status: '两土下木', statusNote: '众金不能克，盖土生金有子母之道，得水生之为佳' },
      { jiazi: '己巳', status: '近火之木', statusNote: '金自此生于我无伤' },
    ],
    perMember: {
      '戊辰': { xi: [], ji: [] },
      '己巳': { xi: [], ji: [{ target: '生旺之金', note: '忌见生旺之金' }] },
    },
    comments: [
      { source: '五行要论', text: '戊辰庚寅癸丑三辰挺刚德清健之数，生于春夏能特立独奋，随变成功，更逢旺气则有凌霄耸壑之志，惟忌秋生虽怀志节屈而不伸' },
      { source: '阎东叟', text: '己巳在巽为风动之木，根危易拔，和之以金土，运归东南方成材用；虽外阳内阴别无辅助则其气虚散，更为金鬼所克，乃不材之木也' },
      { source: '珞琭子', text: '己巳戊辰度干宫而脱厄（注：西方金鬼旺乡纳音之木至此绝矣；若度干亥之宫，木得水以长生故脱厄）' },
    ],
    raw: '戊辰两土下木众金不能克……己巳为近火之木金自此生于我无伤忌见生旺之金。',
  },
  {
    pair: '庚午辛未', nayin: '路旁土',
    members: [
      { jiazi: '庚午', status: '始生之土', statusNote: '木不能克，惟忌水多反伤其气' },
      { jiazi: '辛未', status: '始生之土', statusNote: '同上；木多却有归盖木归未' },
    ],
    perMember: {
      '庚午': { xi: [], ji: [{ target: '水多', note: '惟忌水多反伤其气' }] },
      '辛未': { xi: [], ji: [{ target: '水多', note: '惟忌水多反伤其气' }] },
    },
    comments: [
      { source: '阎东叟', text: '庚午辛未戊申己酉皆厚德之土，含容镇静，和气融洽，福禄优裕；入格则多历方岳之任，有普惠博爱之功' },
    ],
    raw: '庚午辛未始生之土木不能克惟忌水多反伤其气木多却有归盖木归未也。',
  },
  {
    pair: '壬申癸酉', nayin: '剑锋金',
    members: [
      { jiazi: '壬申', status: '临官之金', statusNote: '利见水土' },
      { jiazi: '癸酉', status: '坚成之金', statusNote: '火死于酉，见火何伤' },
    ],
    perMember: {
      '壬申': {
        xi: [{ target: '水土', note: '利见水土' }],
        ji: [{ target: '丙申', note: '火则为灾害' }, { target: '丙寅', note: '火则为灾害' }, { target: '戊午', note: '火则为灾害' }],
      },
      '癸酉': { xi: [], ji: [{ target: '丁酉', note: '惟忌丁酉火就位克之' }] },
    },
    comments: [
      { source: '阎东叟', text: '壬申金持天将之威，资临官之气，秋冬掌生杀之权，春夏吉少凶多；入格以功名自奋，带煞以刻剥为能' },
      { source: '阎东叟', text: '癸酉自旺之金，禀纯粹之气，春夏为性英明，秋冬尤贵；入格则功业节概挺持出伦，带煞则少年刚劲，四十之后渐成纯德' },
      { source: '玉霄宝鉴', text: '壬申癸酉金旺之位不可复旺，旺则伤物；不可见火，见火则自伤' },
    ],
    raw: '壬申临官之金利见水土若丙申丙寅戊午之火则为灾害；癸酉坚成之金火死于酉见火何伤惟忌丁酉火就位克之。',
  },
  {
    pair: '甲戌乙亥', nayin: '山头火',
    members: [
      { jiazi: '甲戌', status: '自库之火', statusNote: '不嫌众水' },
      { jiazi: '乙亥', status: '伏明之火', statusNote: '其气湮郁而不发' },
    ],
    perMember: {
      '甲戌': { xi: [], ji: [{ target: '壬戌', note: '只忌壬戌，所谓墓中受克其患难逃' }] },
      '乙亥': {
        xi: [
          { target: '己亥', note: '木生之则精神旺相' }, { target: '辛卯', note: '木生之则精神旺相' },
          { target: '己巳', note: '木生之则精神旺相' }, { target: '壬午', note: '木生之则精神旺相' },
        ],
        ji: [{ target: '癸亥', note: '水有之则不吉' }, { target: '丙午', note: '水有之则不吉' }],
      },
    },
    comments: [
      { source: '五行要论', text: '甲戌火为印为库，含至阳藏伏之气，贵格逢之富贵光大；惟忌夏生，防吉中有凶' },
      { source: '阎东叟', text: '乙亥火自绝，含明敏贞静之气，葆光晦迹，寂然无形；禀之得数者为妙道高人吉德君子' },
    ],
    raw: '甲戌自库之火不嫌众水只忌壬戌……乙亥伏明之火其气湮郁而不发借己亥辛卯己巳壬午木生之则精神旺相癸亥丙午水有之则不吉。',
  },
  {
    pair: '丙子丁丑', nayin: '涧下水',
    members: [
      { jiazi: '丙子', status: '流衍之水', statusNote: '不忌众土' },
      { jiazi: '丁丑', status: '福聚之水', statusNote: '最爱金生' },
    ],
    perMember: {
      '丙子': { xi: [], ji: [{ target: '庚子', note: '惟嫌庚子，乃旺中逢鬼，不祥莫大焉' }] },
      '丁丑': {
        xi: [{ target: '金', note: '最爱金生' }],
        ji: [{ target: '辛未', note: '相刑破' }, { target: '丙辰', note: '相刑破' }, { target: '丙戌', note: '相刑破' }],
      },
    },
    comments: [
      { source: '五行要论', text: '丙子自旺之水，阳上阴下，精神俱全；禀之者天资旷达，识量渊深；春夏为济物之气多建利泽之功' },
      { source: '五行要论', text: '丁丑乙酉在数为涣弱之水，阴盛阳弱；禀之者器识清明多慧少福；槖以水木旺气则阴阳均协，为贵达崇显之士' },
    ],
    raw: '丙子流衍之水不忌众土惟嫌庚子乃旺中逢鬼……丁丑福聚之水最爱金生忌辛未丙辰丙戌相刑破也。',
  },
  {
    pair: '戊寅己卯', nayin: '城头土',
    members: [
      { jiazi: '戊寅', status: '受伤之土', statusNote: '最为无力，要生旺火以资其气' },
      { jiazi: '己卯', status: '自死之土', statusNote: '抑又甚焉' },
    ],
    perMember: {
      '戊寅': {
        xi: [{ target: '生旺火', note: '要生旺火以资其气' }],
        ji: [{ target: '己亥', note: '木克主短折之凶' }, { target: '庚寅', note: '木克主短折之凶' }, { target: '辛卯', note: '诸色木克主短折之凶' }],
      },
      '己卯': {
        xi: [
          { target: '丁卯', note: '火由合而来以致其福' }, { target: '甲戌', note: '火由合而来以致其福' },
          { target: '乙亥', note: '火由合而来以致其福' }, { target: '己未', note: '火由合而来以致其福' },
        ],
        ji: [],
      },
    },
    comments: [
      { source: '五行要论', text: '戊寅丙戌此二位乘土德厚气，一含生火一含宿火，是谓阳灵袭中福庆之辰；贵格得之道德盖世贵极人臣，常格得之亦主福寿遐远始终安逸' },
      { source: '三命纂局', text: '戊寅己卯受伤之土，不可为木所损，其土无力' },
      { source: '玉霄宝鉴', text: '戊寅己卯土不宜见水，见水不为财；不畏木，见木愈坚；戊寅承土德旺气而含生火得之主福寿绵远，己卯不宜再见死绝见则凶' },
    ],
    raw: '戊寅受伤之土最为无力……忌己亥庚寅辛卯诸色木克主短折之凶；己卯自死之土抑又甚焉贵得丁卯甲戌乙亥己未之火由合而来以致其福。',
  },
  {
    pair: '庚辰辛巳', nayin: '白蜡金',
    members: [
      { jiazi: '庚辰', status: '气聚之金', statusNote: '不用火制其器自成，火盛反丧其器，病绝火无害' },
      { jiazi: '辛巳', status: '自生之金', statusNote: '精神具足体气完备，炎烈炽化而不亡' },
    ],
    perMember: {
      '庚辰': { xi: [], ji: [{ target: '甲辰', note: '火恶不可言' }, { target: '乙巳', note: '火恶不可言' }] },
      '辛巳': {
        xi: [],
        ji: [{ target: '丙辰', note: '火忌' }, { target: '乙巳', note: '火忌' }, { target: '戊午', note: '火忌' }],
      },
    },
    comments: [
      { source: '阎东叟', text: '庚辰之金具刚健沈厚之德，禀聪明疏通之性，春夏祸福倚伏，秋冬秀颖充实；入格则兼资文武，带煞则好弄兵权' },
      { source: '五行要论', text: '辛巳金为自生学堂，具英明瑰奇之德，秋冬得力十全，春夏七凶三吉；入贵格则主学行英伟致身清贵常怀济物之心' },
      { source: '玉霄宝鉴', text: '庚辰辛巳未成器金宜见火，兼辛巳是自生巳为火得之者光辉日新' },
    ],
    raw: '庚辰气聚之金不用火制其器自成……辛巳自生之金精神具足……忌丙辰乙巳戊午之火。',
  },
  {
    pair: '壬午癸未', nayin: '杨柳木',
    members: [
      { jiazi: '壬午', status: '柔和之木', statusNote: '枝干微弱，木能生火却忌见火多，多则烬矣' },
      { jiazi: '癸未', status: '自库之木', statusNote: '生旺则佳' },
    ],
    perMember: {
      '壬午': {
        xi: [{ target: '水土盛', note: '水土盛者亦贵；虽生旺之金亦不能伤盖金就我败得金反贵' }],
        ji: [{ target: '甲午', note: '惟忌甲午金伤之' }, { target: '火多', note: '忌见火多多则烬矣' }],
      },
      '癸未': {
        xi: [],
        ji: [{ target: '庚戌', note: '忌庚戌金' }, { target: '乙未', note: '忌乙未金' }],
      },
    },
    comments: [
      { source: '五行要论', text: '壬午自死之木，木死绝则魂游而神气灵秀；禀之者挺静明之德，抱仁者之勇，建立功行，可谓静而有勇延年益寿' },
      { source: '五行要论', text: '癸未木为正印，挺文明吉会之德；禀之者类抱间世之才享清华之福' },
      { source: '玉霄宝鉴', text: '壬午癸未谓之杨柳木者，盖木至午而死至未而墓故盛夏叶稠；得其时则富寿，非其时则贫夭' },
    ],
    raw: '壬午柔和之木枝干微弱……惟忌甲午金伤之；癸未自库之木生旺则佳虽乙丑金不能冲破……忌庚戌乙未金。',
  },
  {
    pair: '甲申乙酉', nayin: '泉中水',
    members: [
      { jiazi: '甲申', status: '自生之水', statusNote: '其气流衍宜有所归，亦借金生，不忌众土' },
      { jiazi: '乙酉', status: '自败之水', statusNote: '假众金以相之，盖我气既弱借母以育' },
    ],
    perMember: {
      '甲申': { xi: [], ji: [{ target: '戊申', note: '特嫌戊申土' }, { target: '庚子', note: '特嫌庚子土' }] },
      '乙酉': {
        xi: [{ target: '众金', note: '假众金以相之' }],
        ji: [
          { target: '己酉', note: '土忌则夭折穷贱' }, { target: '己卯', note: '土忌[按：原文巳卯为己卯形讹]' },
          { target: '戊申', note: '土忌' }, { target: '庚子', note: '土忌' }, { target: '辛丑', note: '土忌' },
        ],
      },
    },
    comments: [
      { source: '五行要论', text: '甲申水自生含天真学堂，得之入局主智识聪慧妙用无穷' },
    ],
    raw: '甲申自生之水……不忌众土特嫌戊申庚子之土；乙酉自败之水假众金以相之……忌己酉己卯戊申庚子辛丑之土则夭折穷贱。',
  },
  {
    pair: '丙戌丁亥', nayin: '屋上土',
    members: [
      { jiazi: '丙戌', status: '福壮禄厚之土', statusNote: '木不能克' },
      { jiazi: '丁亥', status: '临官之土', statusNote: '木不能克，嫌金多须得火生救之乃吉' },
    ],
    perMember: {
      '丙戌': { xi: [{ target: '火盛', note: '若遇火盛则贵不可言' }], ji: [{ target: '生旺之金', note: '忌见生旺之金' }] },
      '丁亥': { xi: [], ji: [{ target: '己亥', note: '忌己亥木' }, { target: '辛卯', note: '忌辛卯木' }] },
    },
    comments: [
      { source: '五行要论', text: '丁亥庚子二土中含金数，内刚外和；禀之者得有定力；土下济之以水火旺气，能建功立事敢为威果之行' },
    ],
    raw: '丙戌福壮禄厚之土木不能克忌见生旺之金若遇火盛则贵不可言；丁亥临官之土木不能克嫌金多须得火生救之乃吉忌己亥辛卯之木。',
  },
  {
    pair: '戊子己丑', nayin: '霹雳火',
    members: [
      { jiazi: '戊子', status: '水中之火（神龙之火）', statusNote: '遇水方贵，为六气之君火' },
      { jiazi: '己丑', status: '天将之火（天乙本家）', statusNote: '含威福光厚之气，发越峻猛' },
    ],
    perMember: {
      '戊子': { xi: [{ target: '水', note: '遇水方贵' }], ji: [] },
      '己丑': { xi: [{ target: '丙寅', note: '烛神经：若遇丙寅戊午之火助之可成济物之功' }, { target: '戊午', note: '同上' }], ji: [] },
    },
    comments: [
      { source: '五行要论', text: '戊子含精神辉光全实之气，作四时保生之福；入贵格则为大人君子器宇含宏富贵终吉' },
      { source: '烛神经', text: '丑胎养之火其气渐隆，若遇丙寅戊午之火助之可成济物之功' },
    ],
    raw: '戊子己丑水中之火又曰神龙之火遇水方贵为六气之君火也……巳丑为天将之火又为天乙本家……。',
  },
  {
    pair: '庚寅辛卯', nayin: '松柏木',
    members: [
      { jiazi: '庚寅', status: '岁寒之木', statusNote: '雪霜无以改其操，况金能克之乎；上有庚辛不假制治自然成材' },
      { jiazi: '辛卯', status: '自旺之木', statusNote: '春夏则气节挺拔建功立事' },
    ],
    perMember: {
      '庚寅': { xi: [], ji: [{ target: '壬申', note: '庚寅木逢壬申金相冲受克（附论段）' }] },
      '辛卯': { xi: [], ji: [{ target: '秋生', note: '生于秋则狂狷折剉劲气不伸' }] },
    },
    comments: [
      { source: '阎东叟', text: '辛卯木自旺，春夏则气节挺拔建功立事；生于秋则狂狷折剉，劲气不伸' },
    ],
    raw: '庚寅辛卯岁寒之木雪霜无以改其操……上有庚辛不假制治自然成材。',
  },
  {
    pair: '壬辰癸巳', nayin: '长流水',
    members: [
      { jiazi: '壬辰', status: '自库之水', statusNote: '若池沼水积之地，忌金来决破；若再见壬辰是谓自刑' },
      { jiazi: '癸巳', status: '自绝之水（涸流）', statusNote: '若丙戌丁亥庚子壮厚之土其涸可待' },
    ],
    perMember: {
      '壬辰': {
        xi: [{ target: '水土多', note: '遇多水土皆喜' }],
        ji: [{ target: '壬辰', note: '再见壬辰是谓自刑' }, { target: '金', note: '忌金来决破' }, { target: '壬戌', note: '惟畏壬戌癸亥丙子之水生旺太过汗漫无归' }, { target: '癸亥', note: '同上' }, { target: '丙子', note: '同上' }],
      },
      '癸巳': { xi: [{ target: '三合生旺之金', note: '生之则源泉混混盈科而进' }], ji: [{ target: '丙戌', note: '壮厚之土其涸可待' }, { target: '丁亥', note: '同上' }, { target: '庚子', note: '同上' }] },
    },
    comments: [
      { source: '五行要论', text: '壬辰水为正印，含清明润沃之德；禀之者含容大心识如镜；春夏得之作大福慧，秋冬得之类奸诈无德' },
      { source: '五行要论', text: '癸巳乙卯自绝自死之水，乃至阴退藏真精啬养凝成贵气；贵局乘之类是妙道君子夙体常德有功及物' },
    ],
    raw: '壬辰自库之水若池沼水积之地忌金来决破……癸巳为自绝之水名曰涸流……若得三合生旺之金生之则源泉混混盈科而进也。',
  },
  {
    pair: '甲午乙未', nayin: '砂石金',
    members: [
      { jiazi: '甲午', status: '自败之金（强悍之金）', statusNote: '遇火生旺其器乃成' },
      { jiazi: '乙未', status: '偏库之金', statusNote: '火制而土生之则福壮气聚' },
    ],
    perMember: {
      '甲午': { xi: [{ target: '火生旺', note: '遇火生旺其器乃成' }], ji: [{ target: '丁卯', note: '火凶' }, { target: '丁酉', note: '火凶' }, { target: '戊子', note: '火凶' }] },
      '乙未': { xi: [{ target: '土生', note: '火制而土生之则福壮气聚' }], ji: [{ target: '己未', note: '火忌' }, { target: '丙申', note: '火忌' }, { target: '丁酉', note: '火忌' }] },
    },
    comments: [
      { source: '五行要论', text: '甲午金为进神魁气，具刚明之德，秋冬则吉春夏或凶；入贵格主科场建统众之功；非时带煞则暴戾克忍寡恩少义' },
      { source: '烛神经', text: '甲午金伤强悍，或抑之乃沈潜（注：沙石金刚矿喜杀，抑之者火革之也）' },
      { source: '鬼谷遗文', text: '甲午爱官鬼' },
      { source: '李虚中', text: '甲午金伤强悍壬子木失之柔；或壬子得甲午或甲午得壬子，阴阳专位却有炳灵' },
      { source: '五行要论', text: '乙未金在数为木库又为天将，具纯仁厚义之德无往不吉；贵格得之是不世之英杰魁镇士伦；常格得之带煞冲犯亦作小人中之君子眉寿人也' },
    ],
    raw: '甲午自败之金亦曰强悍之金遇火生旺其器乃成忌丁卯丁酉戊子之火凶；乙未偏库之金亦火制而土生之则福壮气聚忌己未丙申丁酉之火。',
  },
  {
    pair: '丙申丁酉', nayin: '山下火',
    members: [
      { jiazi: '丙申', status: '自病之火', statusNote: '其气极微，假木相助其气方生' },
      { jiazi: '丁酉', status: '自死之火', statusNote: '其气极微，假木相助其气方生' },
    ],
    perMember: {
      '丙申': { xi: [{ target: '木', note: '假木相助其气方生' }], ji: [{ target: '甲申', note: '水忌' }, { target: '乙酉', note: '水忌' }, { target: '甲寅', note: '水忌' }, { target: '乙卯', note: '水忌' }] },
      '丁酉': { xi: [{ target: '木', note: '假木相助其气方生' }], ji: [{ target: '甲申', note: '水忌' }, { target: '乙酉', note: '水忌' }, { target: '甲寅', note: '水忌' }, { target: '乙卯', note: '水忌' }] },
    },
    comments: [
      { source: '阎东叟', text: '丙申病火以木为文明之德，以水为旷达之性，以土为福慧之基；惟金为暴虐，纵有吉辰革为不和之气' },
      { source: '五行要论', text: '丁酉火自死含韬晦寂静之气，外和内刚；贵格乘之类为有道君子自然之德行' },
    ],
    raw: '丙申自病之火丁酉自死之火其气极微假木相助其气方生忌甲申乙酉甲寅乙卯之水。',
  },
  {
    pair: '戊戌己亥', nayin: '平地木',
    members: [
      { jiazi: '戊戌', status: '土中之木', statusNote: '忌重见土，若纳音土多一生屯蹇；金不能克盖金气至戌而散' },
      { jiazi: '己亥', status: '自生之木', statusNote: '根本繁盛，不忌众金' },
    ],
    perMember: {
      '戊戌': { xi: [{ target: '金', note: '遇金乃能致福利' }, { target: '水多木盛', note: '为贵格' }], ji: [{ target: '重见土', note: '忌重见土' }] },
      '己亥': { xi: [{ target: '乙卯', note: '若见乙卯丁未水癸未木未有不大贵' }, { target: '丁未', note: '同上' }, { target: '癸未', note: '同上' }], ji: [{ target: '辛亥', note: '惟嫌辛亥辛巳癸酉之金' }, { target: '辛巳', note: '同上' }, { target: '癸酉', note: '同上' }] },
    },
    comments: [
      { source: '阎东叟', text: '戊戌之木孤根独立，和之以水火旺气则有英明秀实之德；入格则文章进达福禄始终；然乘天将之气主备历艰险节操不移方见晚福' },
      { source: '五行要论', text: '己亥木自生挺英才秀拔之德，得之于特达处类皆清贵少达' },
      { source: '阎东叟', text: '己亥之木得时则清贵非时则辛苦' },
    ],
    raw: '戊戌土中之木忌重见土……遇金乃能致福利见水多木盛而为贵格；己亥自生之木根本繁盛不忌众金惟嫌辛亥辛巳癸酉之金。',
  },
  {
    pair: '庚子辛丑', nayin: '壁上土',
    members: [
      { jiazi: '庚子', status: '厚德之土', statusNote: '能克众水，不忌他木盖木至子无气' },
      { jiazi: '辛丑', status: '福聚之土', statusNote: '众木不能克盖丑为金库丑中有金见木何伤' },
    ],
    perMember: {
      '庚子': { xi: [{ target: '壬申', note: '若遇壬申之金谓之明位禄其贵必矣' }], ji: [] },
      '辛丑': { xi: [{ target: '木', note: '爱木：见木为官' }], ji: [{ target: '水', note: '恶水：见水不相宜' }] },
    },
    comments: [
      { source: '玉霄宝鉴', text: '庚子辛丑土爱木而恶水，见木为官见水不相宜' },
      { source: '阎东叟', text: '辛丑巳酉之土中含金数厚德性刚和而不同；上下济以水火旺气则威名功烈见为果敢' },
    ],
    raw: '庚子厚德之土能克众水不忌他木……辛丑福聚之土众木不能克盖丑为金库丑中有金见木何伤。',
  },
  {
    pair: '壬寅癸卯', nayin: '金箔金',
    members: [
      { jiazi: '壬寅', status: '自绝之金', statusNote: '若见众火则丧气' },
      { jiazi: '癸卯', status: '气散之金', statusNote: '同壬寅；三命纂局：癸卯自胎之金' },
    ],
    perMember: {
      '壬寅': { xi: [{ target: '水土', note: '惟水土朝之则吉' }], ji: [{ target: '众火', note: '若见众火则丧气' }] },
      '癸卯': {
        xi: [{ target: '丙寅', note: '三命纂局：若逢丙寅丁卯炉中之火不为鬼以胎金炉中成器故也' }, { target: '丁卯', note: '同上' }],
        ji: [],
      },
    },
    comments: [
      { source: '五行要论', text: '壬寅癸卯为虚薄之金，具仁柔义刚之德；秋冬刚健无凶凶为吉兆，春夏则内凶外吉吉乃先凶；入贵格则志节英明，带煞则凶暴不能终也' },
      { source: '三命纂局', text: '癸卯自胎之金若逢丙寅丁卯炉中之火不为鬼，以胎金炉中成器故也' },
    ],
    raw: '壬寅自绝之金癸卯气散之金若见众火则丧气惟水土朝之则吉。',
  },
  {
    pair: '甲辰乙巳', nayin: '覆灯火',
    members: [
      { jiazi: '甲辰', status: '偏库之火', statusNote: '多火助之吉所谓同气之求以资其不足' },
      { jiazi: '乙巳', status: '临官之火', statusNote: '水不能克盖水绝于巳，得水济之则为纯粹' },
    ],
    perMember: {
      '甲辰': {
        xi: [{ target: '多火', note: '多火助之吉' }, { target: '戊辰', note: '若见戊辰戊戌木生之为贵格' }, { target: '戊戌', note: '同上' }],
        ji: [{ target: '壬辰', note: '水最毒' }, { target: '壬戌', note: '同上' }, { target: '丙午', note: '同上' }, { target: '丁未', note: '同上' }],
      },
      '乙巳': { xi: [{ target: '水济', note: '得水济之则为纯粹' }, { target: '二三火助', note: '若得二三火助之亦佳' }], ji: [] },
    },
    comments: [
      { source: '五行要论', text: '甲辰为天将之火，含敏速峻烈之气；入贵格则为特达为文魁，利秋冬不利于夏' },
      { source: '五行要论', text: '乙巳火含纯阳巽发之气，光辉充实；春冬向吉，夏秋向凶' },
    ],
    raw: '甲辰偏库之火多火助之吉……忌壬辰壬戌丙午丁未水最毒；乙巳临官之火水不能克盖水绝于巳得水济之则为纯粹。',
  },
  {
    pair: '丙午丁未', nayin: '天河水',
    members: [
      { jiazi: '丙午', status: '银汉之水', statusNote: '土不能克天上之水地，金不能生也' },
      { jiazi: '丁未', status: '银汉之水', statusNote: '同上；生旺太过反伤于万物，死绝太多又不能生万物' },
    ],
    perMember: {
      '丙午': { xi: [], ji: [] },
      '丁未': { xi: [], ji: [] },
    },
    comments: [
      { source: '五行要论', text: '丙午至崇之水，体南方温厚之气；禀之者类有道气虚变颖异有为魁众出伦' },
      { source: '五行要论', text: '丁未具足三才全数得冲正之气；禀之者主精神气全性根高妙尽变之道' },
    ],
    raw: '丙午丁未银汉之水土不能克天上之水地金不能生也生旺太过反伤于万物死绝太多又不能生万物。',
  },
  {
    pair: '戊申己酉', nayin: '大驿土',
    members: [
      { jiazi: '戊申', status: '重阜之土', statusNote: '木绝于申不能克' },
      { jiazi: '己酉', status: '自败之土', statusNote: '其气不足借火以相助之' },
    ],
    perMember: {
      '戊申': { xi: [{ target: '金水多助', note: '若见金水多助则富贵尊荣之格' }], ji: [] },
      '己酉': { xi: [{ target: '丁卯', note: '见丁卯丁酉火则吉' }, { target: '丁酉', note: '同上' }], ji: [{ target: '死绝', note: '切忌死绝' }, { target: '辛卯', note: '畏辛卯辛酉木灾蹇夭折' }, { target: '辛酉', note: '同上' }] },
    },
    comments: [
      { source: '阎东叟', text: '庚午辛未戊申己酉皆厚德之土，含容镇静和气融洽福禄优裕；入格则多历方岳之任有普惠博爱之功' },
    ],
    raw: '戊申重阜之土木绝于申不能克若见金水多助则富贵尊荣之格也；己酉自败之土其气不足借火以相助之见丁卯丁酉火则吉切忌死绝畏辛卯辛酉木灾蹇夭折。',
  },
  {
    pair: '庚戌辛亥', nayin: '钗钏金',
    members: [
      { jiazi: '庚戌', status: '坚成之金（火墓之金）', statusNote: '不可见火恐有所伤' },
      { jiazi: '辛亥', status: '坚成之金', statusNote: '禀干健纯明中正之气' },
    ],
    perMember: {
      '庚戌': { xi: [{ target: '水土相', note: '若得水土相之为贵' }], ji: [{ target: '火', note: '不可见火恐有所伤' }] },
      '辛亥': { xi: [{ target: '水土相', note: '若得水土相之为贵' }], ji: [{ target: '火', note: '不可见火恐有所伤' }] },
    },
    comments: [
      { source: '阎东叟', text: '庚戌火墓之金有刚烈自恃之暴，秋冬庶几沈厚春夏动生悔吝；君子执兵刑之权小人恣犷悍之性' },
      { source: '阎东叟', text: '辛亥金禀干健纯明中正之气，春秋冬三时吉夏七吉三凶；贵格乘之体仁守义；若带刑杀肆暴贪功' },
    ],
    raw: '庚戌辛亥坚成之金不可见火恐有所伤若得水土相之为贵。',
  },
  {
    pair: '壬子癸丑', nayin: '桑柘木',
    members: [
      { jiazi: '壬子', status: '专位之木', statusNote: '遇死绝则富贵生旺则贫贱' },
      { jiazi: '癸丑', status: '偏库之木', statusNote: '同上' },
    ],
    perMember: {
      '壬子': { xi: [{ target: '丙午', note: '五行要论：惟对以丙午水则为水木冲粹之德类入神仙异士标格非常流也' }], ji: [{ target: '水多', note: '水多则夭折' }] },
      '癸丑': { xi: [{ target: '金多土盛', note: '金多土盛为佳' }], ji: [{ target: '水多', note: '水多则夭折' }] },
    },
    comments: [
      { source: '五行要论', text: '壬子幽阴之木阳弱阴盛柔而无立类仁水德用事；惟对以丙午水则为水木冲粹之德类入神仙异士标格非常流也' },
      { source: '烛神经', text: '壬子之木失于优柔，其或扬之仁而高明（注：壬子木在水旺之乡假子中得微水滋润而生柔脆易折则自败木也；扬之者欲得火旺之气益之使敷荣则仁勇而高明）' },
    ],
    raw: '壬子专位之木癸丑偏库之木遇死绝则富贵生旺则贫贱水多则夭折金多土盛为佳。',
  },
  {
    pair: '甲寅乙卯', nayin: '大溪水',
    members: [
      { jiazi: '甲寅', status: '自病之水', statusNote: '虽然死病土不能克盖支干二木可以制土' },
      { jiazi: '乙卯', status: '自死之水', statusNote: '同上' },
    ],
    perMember: {
      '甲寅': { xi: [{ target: '壬寅', note: '若见壬寅癸卯之金则为优裕' }, { target: '癸卯', note: '同上' }], ji: [] },
      '乙卯': { xi: [{ target: '壬寅', note: '同上' }, { target: '癸卯', note: '同上' }], ji: [] },
    },
    comments: [
      { source: '五行要论', text: '甲寅壬戌二水为伏逆阴胜于阳主奸邪害物；惟济之以火土损益方成大器' },
    ],
    raw: '甲寅自病之水乙卯自死之水虽然死病土不能克盖支干二木可以制土若见壬寅癸卯之金则为优裕。',
  },
  {
    pair: '丙辰丁巳', nayin: '沙中土',
    members: [
      { jiazi: '丙辰', status: '自库之土', statusNote: '厚且壮，喜甲辰火恶戊辰木；此土凡木不能伤盖丙火也辰为火偏库土已成器' },
      { jiazi: '丁巳', status: '自绝之土（又不为绝）', statusNote: '一土居二火之下在父母之乡乘天属之恩故不为绝；木不能克火多益佳' },
    ],
    perMember: {
      '丙辰': { xi: [{ target: '甲辰', note: '喜甲辰火' }], ji: [{ target: '戊辰', note: '恶戊辰木' }, { target: '戊戌', note: '惟嫌戊戌己亥辛卯戊辰之木' }, { target: '己亥', note: '同上' }, { target: '辛卯', note: '同上' }] },
      '丁巳': { xi: [{ target: '火多', note: '火多益佳' }], ji: [] },
    },
    comments: [
      { source: '五行要论', text: '丙辰土为正印建五福吉会之德；禀之者类皆亨大有为不贵即富；惟犯冲者多为僧道' },
      { source: '玉霄宝鉴', text: '丁巳含东南火德旺数，得之者含容福寿' },
    ],
    raw: '丙辰自库之土厚且壮喜甲辰火恶戊辰木……丁巳自绝之土又不为绝……木不能克火多益佳。',
  },
  {
    pair: '戊午己未', nayin: '天上火',
    members: [
      { jiazi: '戊午', status: '自旺之火', statusNote: '居离明之方旺相之地其气极盛他水无伤' },
      { jiazi: '己未', status: '偏库之火', statusNote: '同上' },
    ],
    perMember: {
      '戊午': { xi: [], ji: [{ target: '丙午', note: '忌丙午丁未天上之水' }, { target: '丁未', note: '同上' }] },
      '己未': { xi: [], ji: [{ target: '丙午', note: '忌丙午丁未天上之水' }, { target: '丁未', note: '同上' }] },
    },
    comments: [
      { source: '阎东叟', text: '戊午自旺火含离明炎上之气无情治物动违于众；秋冬得之济以水土旺气则豁达高明福力坚壮；春夏乘之以金木虽腾光迅速命非久常' },
      { source: '五行要论', text: '己未衰火含余藏宝之气；春夏之月运入沈潜之乡则明达峻敏福庆深远；夏得之非和气也秋得之则先吉后凶' },
    ],
    raw: '戊午自旺之火己未偏库之火居离明之方旺相之地其气极盛他水无伤忌丙午丁未天上之水。',
  },
  {
    pair: '庚申辛酉', nayin: '石榴木',
    members: [
      { jiazi: '庚申', status: '自绝之木', statusNote: '金居木上因金以成器忌再见金致毁其器' },
      { jiazi: '辛酉', status: '失位之木', statusNote: '木困金乡乘之者涉世多艰' },
    ],
    perMember: {
      '庚申': { xi: [{ target: '甲申', note: '若见甲申乙酉水则入格' }, { target: '乙酉', note: '同上' }, { target: '戊午', note: '附论：戊午庚申彼我得之超异——火官旺而石榴木性得时' }], ji: [{ target: '再见金', note: '忌再见金致毁其器' }] },
      '辛酉': { xi: [{ target: '癸卯', note: '惟对癸卯金则刚柔相济挺拔出群决取巍科' }], ji: [] },
    },
    comments: [
      { source: '玉霄宝鉴', text: '庚申自绝木为魂游神变，遇此日生者类非凡器常格主赋性颖异家族不羁；入贵格则是英杰之才立不世之功' },
      { source: '烛神经', text: '魂贵天游故庚申之木不嫌于死绝，独坐而守庚申是也（注：木于五脏属肝肝藏魂，木休绝则魂游于天故庚申之木不嫌死绝所以贵于天游）' },
      { source: '鬼谷遗文', text: '辛酉期生旺（注：辛酉气绝之木欲生旺以为荣）' },
    ],
    raw: '庚申辛酉二木金居木上因金以成器忌再见金致毁其器若见甲申乙酉水则入格……辛酉失位之木木困金乡乘之者涉世多艰惟对癸卯金则刚柔相济挺拔出群决取巍科。',
  },
  {
    pair: '壬戌癸亥', nayin: '大海水',
    members: [
      { jiazi: '壬戌', status: '偏库之水', statusNote: '盖支干纳音皆水忌见众水，虽壬辰水库亦不能当' },
      { jiazi: '癸亥', status: '临官之水（大海水）', statusNote: '不忌他土，死绝则吉生旺则泛滥而无所归' },
    ],
    perMember: {
      '壬戌': { xi: [{ target: '火土损益', note: '玉霄宝鉴：惟以火土损益之乃成大器' }], ji: [{ target: '众水', note: '忌见众水' }] },
      '癸亥': { xi: [], ji: [{ target: '众水', note: '忌见众水' }] },
    },
    comments: [
      { source: '玉霄宝鉴', text: '亥子水之正位壬戌气伏而不顺惟以火土损益之乃成大器；癸亥具纯阳之数内体至仁；禀之者天资夷旷志气浩然发为功业利泽；日时带煞则凶狡之流' },
    ],
    raw: '壬戌偏库之水癸亥临官之水名曰大海水盖支干纳音皆水忌见众水……死绝则吉生旺则泛滥而无所归也。',
  },
];

/** 附论段落（神头禄/十二神等专论，B281 候选）：直录原文小段 */
export const NAYIN_FULUN_NOTES: Array<{ topic: string; raw: string; members?: string[] }> = [
  // B288：五则附论 raw 由摘要（省略号压缩）升级为《三命通会》原文全文直录（异体字徳/絶/旣/尅照录不校改，B285 先例）；
  // members 为该则涉及的纳音柱（供查询）；第六则十二柱定性全文已由 B283 深化落表于 bazi_shentou_lu.ts，此处保留摘要+members 索引
  { topic: '丙戌库气五柱同义', members: ['丙戌', '己未', '庚辰', '戊辰', '丁丑'], raw: '丙戌之土为福隆厚火钟于此故也己未庚辰戊辰丁丑与此同义己未火也未中有墓木庚辰金也辰中有墓土戊辰木也辰中有墓水丁丑水也丑中有墓金皆父母之气各有所养此五者福壮厚以上有鬼所伤不为害气成故也李虚中云丙戌尤异以戌又为土之本位而尤旺盛' },
  { topic: '乙巳戊午盛炎之火', members: ['乙巳', '戊午'], raw: '乙巳戊午乃盛炎之火秋冬作徳吉春夏作刑凶若仲夏暴炎一发旋即归燥竟焚和而为咎乙巳临官之火上有一木生之其气盛矣戊午自旺之火若生秋冬为温燠之气为济物之徳若生春夏旺火复得阳位则作凶生仲夏为暴戾刻忍凶夭之流也' },
  { topic: '水火死绝清明', members: ['乙卯', '癸巳', '丁酉', '乙亥'], raw: '乙卯癸巳丁酉乙亥水火虽死絶却清明而妙佳火死絶而内明外晦返照回光水死絶而湛然清彻可烛须眉故却清明而妙佳李虚中云四位水火虽死絶却清明而妙佳观天乙贵人自可见矣' },
  { topic: '壬寅庚申忠顺', members: ['壬寅', '庚申'], raw: '壬寅之金事君不逆庚申之木为臣不强五行属五音宫土者君也商金者臣也角木者民也商太过则臣强角太过则君弱故五音之中常用四清宫以杀商角庚申者角木自絶也壬寅者商金自絶也性情得忠顺之道故事君不逆为臣不强所以自紫微鸾台凤阁以上官切忌金木生旺之命如是必不为之为之亦不能久独台谏则可若金木生旺而尅破则不然庚申木乙巳火土金生而还不生丙午水癸卯金木水死而还不死土生申而不生于庚申水生申而不生于戊申火生寅而不生于甲寅金生巳而不生于乙巳木生亥而不生于辛亥盖生处而反受制故也得之者夭寿木死卯而不死于癸卯土死卯而不死于丁卯木死午而不死于丙午金死子而不死于庚子火死酉而不死于辛酉盖死处得生也若得之者长寿' },
  { topic: '戊子丙午既济', members: ['戊子', '丙午'], raw: '戊子支干旺于北方乃水之位纳音属火乃水中之火非神龙不能有之丙午支干旺于南方乃火之位纳音属水乃火中之水非天河不能有之戊子人得丙午或丙午人得戊子无不贵盖火中出水水中藏火水火旣济精神运动必灵异于人矣李虚中云丙午天上之水银汉有之即十二辰之天后也得之者高明豁达颖异不凡戊子水中之火神龙有之即六气之君火也得之者自神而明沈几先物二气兼得尤妙絶' },
  { topic: '十二纳音神祇定性', members: ['己丑', '己未', '戊辰', '戊戌', '丁巳', '丙午', '甲寅', '乙卯', '壬子', '癸亥', '庚申', '辛酉'], raw: '己丑土为天乙贵人己未土为太常福神解百煞之凶……辛酉为太阴之神怀肃杀之气……然更各以亲疏休旺定遇者之情性祸福。' },
];


/** 取纳音对规则 */
export function getNayinPairRule(jiazi: string): NayinPairRule | null {
  return NAYIN_PAIR_RULES.find((r) => r.members.some((m) => m.jiazi === jiazi)) ?? null;
}

/** 取某甲子的吉柱对（原文条目） */
export function getNayinPairXi(jiazi: string): NayinPairTarget[] {
  const r = getNayinPairRule(jiazi);
  return r?.perMember[jiazi]?.xi ?? [];
}

/** 取某甲子的忌柱对 */
export function getNayinPairJi(jiazi: string): NayinPairTarget[] {
  const r = getNayinPairRule(jiazi);
  return r?.perMember[jiazi]?.ji ?? [];
}

/** 检查两柱组合是否构成原文明文吉配 */
export function isNayinFavorablePair(a: string, b: string): Array<{ by: string; note: string }> {
  const hits: Array<{ by: string; note: string }> = [];
  for (const jz of [a, b]) {
    for (const t of getNayinPairXi(jz)) {
      if (t.target === b || t.target === a) hits.push({ by: jz, note: t.note });
    }
  }
  return hits;
}

/** B288: 按纳音柱查涉及该柱的附论则目 */
export function getFulunNotesByJiazi(jiazi: string): Array<{ topic: string; raw: string; members?: string[] }> {
  return NAYIN_FULUN_NOTES.filter((n) => n.members?.includes(jiazi));
}

/** 检查两柱组合是否构成原文明文忌配 */
export function isNayinUnfavorablePair(a: string, b: string): Array<{ by: string; note: string }> {
  const hits: Array<{ by: string; note: string }> = [];
  for (const jz of [a, b]) {
    for (const t of getNayinPairJi(jz)) {
      if (t.target === b || t.target === a) hits.push({ by: jz, note: t.note });
    }
  }
  return hits;
}
