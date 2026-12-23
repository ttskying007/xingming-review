// ===================================================================
// B1839（三百九十三）《三命通会》论偏官（七煞）实装
// 语料：sanming_tonghui.txt L1640~L1666（论偏官全段：主论 + 12 小格）。
// 口径：
// - assessPianGuan：主论总纲——有制谓之偏官无制谓之七煞；
//   煞见印而显/逄煞防财/一见制伏却为贵/煞无刃不显四线；
//   身强煞弱有财吉 / 身弱煞强有财非贫则夭；原有制伏煞出为福、
//   原无制伏煞出为祸；
// - 小格实装（语料可计算 12 格）：天元坐煞（甲申乙酉等日柱枚举）
//   / 时上一位贵（时干煞一位、年月日不见）/ 年上七煞（年干煞+
//   羊刃合，嵗德壬戌）/ 弃命从煞（煞重身轻四柱无比劫印绶；
//   阳木不从）/ 时煞归库（六乙辛丑时六辛戊戌时）/ 官藏煞显
//   （官藏透煞身旺）/ 官煞混杂（财印为用身强）/ 会煞化印（支合
//   煞局+印绶）/ 专煞无制（身旺煞旺无制怕刃）/ 专禄要制（六庚
//   巳时要壬癸制丙）/ 去官留煞（食伤去官+刃合煞）/ 去煞留官
//   （食神去煞日主留官）；
// 不实装（诚实登记）：诗诀收束段（【又】系列 25 首）、命例引证
// （壬辰丙午丙辰癸巳 / 丁亥壬子丁未癸卯 / 甲辰生子月申时 /
// 戊戌庚申壬午癸卯 等【】例）、行运细则（verdict 括注除外）、
// 纳音反鬼作官/官鬼互变纳音段（尺壁云/天元变化书——纳音体系）、
// 诸赋引文（继善/独歩/通明/惊神/幽玄/元理/四言/妙选/玄机/玉匣/
// 络绎/千里马/相心/定真/要诀/喜忌篇/奥妙赋/精纪/季主）。
// ===================================================================

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface PianGuanHit {
  grid: string;      // 小格名（'*' = 主论总纲）
  verdict: string;
  quote: string;
}

interface PianGuanRule {
  grid: string;
  test: (ps: PillarLite[], dayGan: string, monthZhi: string) => boolean;
  verdict: string;
  quote: string;
}

const ganOf = (ps: PillarLite[], g: string): boolean => ps.some(p => p.gan === g);
const zhiOf = (ps: PillarLite[], z: string): boolean => ps.some(p => p.zhi === z);
const anyZhi = (ps: PillarLite[], zs: string[]): boolean => ps.some(p => zs.includes(p.zhi));

/** 七煞：克日主之同性干（甲庚/乙辛/丙壬/丁癸/戊甲/己乙/庚丙/辛丁/壬戊/癸己） */
const PG_SHA: Record<string, string> = {
  '甲': '庚', '乙': '辛', '丙': '壬', '丁': '癸', '戊': '甲',
  '己': '乙', '庚': '丙', '辛': '丁', '壬': '戊', '癸': '己',
};
/** 正官 */
const PG_GUAN: Record<string, string> = {
  '甲': '辛', '乙': '庚', '丙': '癸', '丁': '壬', '戊': '乙',
  '己': '甲', '庚': '丁', '辛': '丙', '壬': '己', '癸': '戊',
};
/** 五合：干五合配对（甲己/乙庚/丙辛/丁壬/戊癸）——合煞干=五合[煞干] */
const PG_WUHE: Record<string, string> = {
  '甲': '己', '己': '甲', '乙': '庚', '庚': '乙', '丙': '辛',
  '辛': '丙', '丁': '壬', '壬': '丁', '戊': '癸', '癸': '戊',
};
/** 食神（同性所生）——制煞之物 */
const PG_SHI: Record<string, string> = {
  '甲': '丙', '乙': '丁', '丙': '戊', '丁': '己', '戊': '丙',
  '己': '辛', '庚': '壬', '辛': '癸', '壬': '甲', '癸': '乙',
};
/** 伤官（异性别所生）——去官之物（五阳伤官去官、五阴伤官去官留煞） */
const PG_SHANG: Record<string, string> = {
  '甲': '丁', '乙': '丙', '丙': '己', '丁': '戊', '戊': '辛',
  '己': '庚', '庚': '癸', '辛': '壬', '壬': '乙', '癸': '甲',
};
/** 正印（异性别所生）——化煞 */
const PG_YIN: Record<string, string> = {
  '甲': '癸', '乙': '壬', '丙': '乙', '丁': '甲', '戊': '丁',
  '己': '丙', '庚': '己', '辛': '戊', '壬': '辛', '癸': '庚',
};
/** 羊刃支（阳干帝旺；语料刃煞两显口径） */
const PG_REN_ZHI: Record<string, string | undefined> = {
  '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子',
};
/** 天元坐煞日柱枚举（语料：甲申乙酉等日，乙丑坐辛金为煞例） */
const TIAN_YUAN_SHA_DAYS: string[] = [
  '甲申', '乙酉', '乙丑', '丙子', '丁亥', '戊申', '己酉',
  '庚寅', '辛卯', '壬午', '癸未',
];

// ── 小格条件条（first-match 语序=语料序）─────────────────────
export const PG_RULES: PianGuanRule[] = [
  // 1. 时煞归库：六乙日见辛丑时、六辛日见戊戌时（时上一位贵以煞坐库另立名）——具体时柱格先于泛时上格
  {
    grid: '时煞归库',
    test: (ps, dg) => {
      const hour = ps[ps.length - 1];
      return (dg === '乙' && hour?.gan === '辛' && hour?.zhi === '丑') ||
             (dg === '辛' && hour?.gan === '戊' && hour?.zhi === '戌');
    },
    verdict: '库内偏官名库煞，刑冲破害最为奇，运行制伏兼身旺，便是功名奋发时',
    quote: '乃六乙日见辛丑时六辛日见戊戌时即时上一位贵以煞坐库故另立名',
  },
  // 2. 专禄要制：六庚日见巳时（庚长生在巳内有丙戊二禄，戊生庚丙为庚煞）柱要壬癸制丙
  {
    grid: '专禄要制',
    test: (ps, dg) => {
      const hour = ps[ps.length - 1];
      if (dg !== '庚' || hour?.zhi !== '巳') return false;
      return ganOf(ps, '壬') || ganOf(ps, '癸');
    },
    verdict: '当为武帅持权，若逢煞运不吉——专禄庚来就己位，也须制伏始为奇',
    quote: '此格六庚日见巳时庚金长生之地内有丙戊二禄戊生庚丙为庚煞柱要壬癸制丙当为武帅持权',
  },
  // 3. 弃命从煞：煞神太重身无所归，四柱无比肩印绶方论；惟阳木不能从（死木受斧斤）
  {
    grid: '弃命从煞',
    test: (ps, dg, mz) => {
      if (dg === '甲') return false; // 阳木不从
      const sha = PG_SHA[dg];
      const shaCount = ps.filter(p => p.gan === sha).length
        + ps.filter(p => ['申', '酉'].includes(p.zhi) && (dg === '甲' || dg === '乙')).length;
      const hasPeer = ps.some((q, i) => i !== 2 && q.gan === dg) || ps.some(p => PG_REN_ZHI[dg] && p.zhi === PG_REN_ZHI[dg]);
      const hasYin = ganOf(ps, PG_YIN[dg]);
      if (hasPeer || hasYin) return false;
      // 煞重：干支煞星 ≥3 且日主无强根（月支非日主禄刃之地）
      const luMap: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
      const strongRoot = [luMap[dg], PG_REN_ZHI[dg]].filter(Boolean).includes(mz);
      return shaCount >= 3 && !strongRoot;
    },
    verdict: '弃命从煞须要煞，煞从财忌煞，从煞喜财，逢根气命损——以煞神太重身无所归不得已从之',
    quote: '独歩云弃命从煞须要煞从财忌煞从煞喜财逢根气命损盖言从煞格以煞神太重身无所归不得已从之',
  },
  // 11. 天元坐煞：甲申乙酉等日自坐煞（乙丑坐辛金为煞），喜印化煞身旺
  {
    grid: '天元坐煞',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day || TIAN_YUAN_SHA_DAYS.indexOf(day.gan + day.zhi) < 0) return false;
      return ganOf(ps, PG_YIN[dg]);
    },
    verdict: '要日干倚旺再无官煞复克，喜印化煞财旺身旺为福——合格多为武贵，身临生旺印绶助身有制中和亦主文贵',
    quote: '谓甲申乙酉等日如乙丑日丑中自坐辛金为煞喜生春夏乙木健旺煞自有制',
  },
  // 12. 去官留煞：官煞交差、伤官去官+羊刃合煞（五阳）——有情而贵
  {
    grid: '去官留煞',
    test: (ps, dg) => {
      const guan = PG_GUAN[dg], sha = PG_SHA[dg];
      if (!(ganOf(ps, guan) && ganOf(ps, sha))) return false;
      const shang = PG_SHANG[dg];
      // 伤官制官 或 煞之五合干来合煞（乙合庚例——语料「再得乙木羊刃与庚相合」）
      const shangKillGuan = ganOf(ps, shang);
      const heShaGan = PG_WUHE[sha];
      const heSha = !!heShaGan && ganOf(ps, heShaGan);
      return shangKillGuan || heSha;
    },
    verdict: '去官留煞有情而贵——去煞留官当论贵，去官留煞主威权',
    quote: '若煞重官轻得丁火伤官克去辛金再得乙木羊刃与庚相合此谓去官留煞有情而贵',
  },
  // 13. 去煞留官：官煞交差、食神去煞日主留官（五阳食神去煞会官）
  {
    grid: '去煞留官',
    test: (ps, dg) => {
      const guan = PG_GUAN[dg], sha = PG_SHA[dg];
      if (!(ganOf(ps, guan) && ganOf(ps, sha))) return false;
      return ganOf(ps, PG_SHI[dg]);
    },
    verdict: '去煞留官有情而贵——官重煞轻得丙食一位克去庚金与辛相合',
    quote: '若官重煞轻得丙食一位克去庚金与辛相合此谓去煞留官有情而贵',
  },
  // 4. 会煞化印：支辰会合煞局（甲日申子辰/乙日巳酉丑/丙日寅午戌/壬日申子辰等三合煞局）+ 柱有印绶
  {
    grid: '会煞化印',
    test: (ps, dg) => {
      const sanhe: Record<string, string[]> = {
        '甲': ['申', '子', '辰'], '乙': ['巳', '酉', '丑'],
        '丙': ['寅', '午', '戌'], '丁': ['亥', '卯', '未'],
        '戊': ['申', '子', '辰'], '己': ['巳', '酉', '丑'],
        '庚': ['寅', '午', '戌'], '辛': ['亥', '卯', '未'],
        '壬': ['申', '子', '辰'], '癸': ['巳', '酉', '丑'],
      };
      const want = sanhe[dg];
      if (!want) return false;
      const hitAll = want.every(z => zhiOf(ps, z));
      return hitAll && ganOf(ps, PG_YIN[dg]);
    },
    verdict: '会煞为权福最多，支辰合印致中和；若逢克印临年运，刑戮伤身可奈何',
    quote: '乃支辰会合煞局如甲日见申子辰之类最喜柱有印绶隐显无伤为妙',
  },
  // 5. 时上一位贵：时干透煞只一位为妙，年月日重见反主辛苦劳碌
  {
    grid: '时上一位贵',
    test: (ps, dg) => {
      const sha = PG_SHA[dg];
      const hour = ps[ps.length - 1];
      if (hour?.gan !== sha) return false;
      const others = ps.slice(0, -1).filter(p => p.gan === sha).length;
      return others === 0;
    },
    verdict: '时上偏官身要强，阳刃冲刑煞敢当；制多要行煞旺运，煞多制少必为殃——月制干强其煞反为权印',
    quote: '喜忌篇云若乃时逢七煞见之未必为凶月制干强其煞反为权印经云时上偏官身要强',
  },
  // 6. 年上七煞：年干透煞+日主健旺羊刃相合；嵗德壬来见戌年
  {
    grid: '年上七煞',
    test: (ps, dg) => {
      const sha = PG_SHA[dg];
      if (ps[0]?.gan !== sha) return false;
      const ren = PG_REN_ZHI[dg];
      return !!ren && zhiOf(ps, ren);
    },
    verdict: '年逢贵气不用制伏，喜日主健旺羊刃相合，柱中带财更行财运发福清秀；最忌身衰',
    quote: '经云年逄贵气不用制伏喜日主徤旺羊刃相合柱中带财更行财运发福清秀最忌身衰',
  },
  // 7. 嵗德格（年上七煞特例：壬年来见戌年——语料「嵗徳壬来见戌年」）
  {
    grid: '嵗德归禄',
    test: (ps) => ps[0]?.gan === '壬' && ps[0]?.zhi === '戌',
    verdict: '嵗德壬来见戌年，财旺身强禄自然；更得运行财旺地，为人聪慧又忠贤',
    quote: '古歌云嵗徳壬来见戌年财旺身强禄自然更得运行财旺地为人聪慧又忠贤',
  },
  // 8. 官藏煞显：官藏透煞有制自能显达（用官不宜行煞运用煞不宜行官乡）
  {
    grid: '官藏煞显',
    test: (ps, dg) => {
      const guan = PG_GUAN[dg], sha = PG_SHA[dg];
      const guanHidden = !ganOf(ps, guan);
      const guanLuZhi: Record<string, string> = { '甲': '酉', '乙': '申', '丙': '子', '丁': '亥', '戊': '卯', '己': '寅', '庚': '午', '辛': '巳', '壬': '午', '癸': '辰' };
      const guanStored = zhiOf(ps, guanLuZhi[dg]);
      const shaShown = ganOf(ps, sha);
      const shi = PG_SHI[dg], shang = PG_SHANG[dg];
      return guanHidden && guanStored && shaShown && (ganOf(ps, shi) || ganOf(ps, shang));
    },
    verdict: '煞藏官显身弱岂得成名，煞显官藏有制自能显达——露煞藏官只论煞，露官藏煞只论官',
    quote: '喜忌篇云煞藏官显身弱岂得成名煞显官藏有制自能显逹',
  },
  // 9. 官煞混杂：柱中官煞俱有，只取财印为用，身强胜任方可
  {
    grid: '官煞混杂',
    test: (ps, dg) => {
      const guan = PG_GUAN[dg], sha = PG_SHA[dg];
      return ganOf(ps, guan) && ganOf(ps, sha) && (ganOf(ps, PG_YIN[dg]) || zhiOf(ps, PG_REN_ZHI[dg] ?? ''));
    },
    verdict: '官煞混杂只取财印为用，身强胜任其财方可；身弱官煞混多夭贫，身旺有制亦好',
    quote: '人命官煞俱有谓之混杂只取财印为用柱元有财运行财发大要身强胜任其财方可',
  },
  // 10. 专煞无制：煞旺相柱无制伏、日主坐旺引身旺乡为专七煞当权必骤发；最怕见刃
  {
    grid: '专煞无制',
    test: (ps, dg, mz) => {
      const sha = PG_SHA[dg];
      const shi = PG_SHI[dg];
      const hasControl = ganOf(ps, shi);
      if (hasControl) return false;
      const luMap: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
      const strong = [luMap[dg], PG_REN_ZHI[dg]].filter(Boolean).includes(mz) || zhiOf(ps, luMap[dg]);
      const ren = PG_REN_ZHI[dg];
      const hasRen = !!ren && zhiOf(ps, ren);
      return strong && !hasRen;
    },
    verdict: '煞旺无制引身旺，为煞专权富贵全；身旺运过煞若旺，刑冲破害也平安——专煞最怕见刃',
    quote: '经云身强煞浅假煞为权煞重身轻终身有损煞旺相柱无制伏日主坐旺引身旺乡为专七煞当权必当骤发',
  },
];

// ── 主论总纲 ──────────────────────────────────────────────

/** 主论总纲判定 */
function assessMain(ps: PillarLite[], dayGan: string, monthZhi: string): PianGuanHit {
  const sha = PG_SHA[dayGan];
  const shaInStems = ps.some(p => p.gan === sha);
  const shi = PG_SHI[dayGan];
  const yin = PG_YIN[dayGan];
  const luMap: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  const ren = PG_REN_ZHI[dayGan];
  const strongRoot = [luMap[dayGan], ren].filter(Boolean).includes(monthZhi);
  const hasShi = ganOf(ps, shi);
  const hasYin = ganOf(ps, yin);
  const hasRen = !!ren && zhiOf(ps, ren);
  // 有制谓之偏官：食神透制或刃合
  if (shaInStems && (hasShi || hasRen)) {
    return {
      grid: '*',
      verdict: '有制谓之偏官——一见制伏却为贵，煞无刃不显；合生化须要无太过不及，借小人势力卫防君子以成威权，乃大权大贵之命',
      quote: '故有制谓之偏官无制谓之七煞…有食神透制即经云一见制伏却为贵本有阳刃配合即经云煞无刃不显',
    };
  }
  // 煞见印而显（印绶助化）
  if (shaInStems && hasYin) {
    return {
      grid: '*',
      verdict: '日主健旺有印绶助化——经云煞见印而显，煞助印生，化鬼为官化煞为权，行运引至印乡必发富贵',
      quote: '如日主徤旺有印绶助化即经云煞见印而显煞助印生…行运引至印乡必发富贵',
    };
  }
  // 年干露煞最重线（太嵗乃一生之主）
  if (ps[0]?.gan === sha) {
    return {
      grid: '*',
      verdict: '年干露煞与月令时支不同，太嵗乃一生之主最重——甲见庚年乙见辛年又生申酉丑月柱中金多，大运再行金乡为害尤甚',
      quote: '年干露煞与月令时支不同太嵗乃一生之主最重如甲见庚年乙见辛年又生申酉丑月柱中金多大运再行金乡',
    };
  }
  // 无制七煞：身弱煞强有财→非贫则夭；身强煞弱有财→吉
  if (shaInStems && !hasShi && !hasYin) {
    const hasCai = zhiOf(ps, '申') || zhiOf(ps, '酉');
    if (strongRoot) {
      return {
        grid: '*',
        verdict: '七煞止一而制伏有二三处，喜行煞旺地；身强煞浅假煞为权——柱中煞旺有气宜行东南方运制庚辛无气方发',
        quote: '如身强煞弱…柱中煞旺有气宜行东南方运制庚辛无气方发',
      };
    }
    return {
      grid: '*',
      verdict: '无制谓之七煞——身弱煞强有财引鬼盗气，非贫则夭；忌日主衰弱七煞重逢',
      quote: '忌日主衰弱七煞重逄三刑六害…身弱煞强有财引鬼盗气非贫则夭',
    };
  }
  return { grid: '*', verdict: '偏官喜身旺印绶合煞食制羊刃比肩，煞防印及刃；以食为引忌身弱财星正官刑冲', quote: '论偏官【喜身旺　印绶　合煞　食制羊刃　比肩　煞防印及刃】【以食为引忌身弱　财星　正官　刑冲】' };
}

/** B1839 论偏官入口：小格 first-match → 主论总纲 */
export function assessPianGuan(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): PianGuanHit | null {
  if (!PG_SHA[dayGan]) return null;
  const all: PillarLite[] = pillars;
  for (const r of PG_RULES) {
    if (r.test(all, dayGan, monthZhi)) {
      return { grid: r.grid, verdict: r.verdict, quote: r.quote };
    }
  }
  return assessMain(all, dayGan, monthZhi);
}
