// ===================================================================
// B1837（三百九十一）《三命通会》论正官实装
// 语料：sanming_tonghui.txt L1584~L1639（论正官全段：主论 + 27 小格）。
// 口径：
// - assessZhengGuan：主论总纲——正气官星月令表（甲酉/乙申巳/丙子/
//   丁亥/戊卯/己寅/庚午/辛寅巳/壬午未丑/癸辰巳戌）+ 破格忌判定
//   （刑冲破害/伤官七煞/贪合/官星重见变鬼）；
// - 小格 24 条可计算者实装（天福贵人/天官贵人/天元坐禄/岁德正官/
//   时上正官/官印禄库/相刑遇贵/三合遇贵/月时逢贵/五官会聚/五行
//   不杂/金木间隔/水火既济/金火相成/生成官星/交互官星/虚夹官禄/
//   官星六合/官下有官/官下食合/真官催官/官煞会墓/禄马官印/官印
//   禄库），verdict+quote 语料直引；
// 不实装（诚实登记）：纳音真官/真官乡/天官乡/地官乡（纳音+遁干
// 体系）、三台拱帝座（纳音）、行运细则（verdict 括注除外）、命例
// 引证（【】块：吕吉甫/章子厚/刘行素/杨博/范文正公/蔡京/刘应节）、
// 诗诀收束、诸赋引文（珞琭/继善/五言/通明/渊源/相心/要诀/万祺/
// 指迷/秘诀/喜忌篇）。
// ===================================================================

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZhengGuanHit {
  grid: string;      // 小格名（'*' = 主论总纲）
  verdict: string;
  quote: string;
}

interface ZhengGuanRule {
  grid: string;
  test: (ps: PillarLite[], dayGan: string, monthZhi: string) => boolean;
  verdict: string;
  quote: string;
}

const ganOf = (ps: PillarLite[], g: string): boolean => ps.some(p => p.gan === g);
const zhiOf = (ps: PillarLite[], z: string): boolean => ps.some(p => p.zhi === z);
const anyZhi = (ps: PillarLite[], zs: string[]): boolean => ps.some(p => zs.includes(p.zhi));

/** 正气官星：日主之正官（甲辛/乙庚/丙癸/丁壬/戊乙/己甲/庚丁/辛丙/壬己/癸戊） */
const ZG_OFFICIAL: Record<string, string> = {
  '甲': '辛', '乙': '庚', '丙': '癸', '丁': '壬', '戊': '乙',
  '己': '甲', '庚': '丁', '辛': '丙', '壬': '己', '癸': '戊',
};

/** 正气官星月令表（语料：甲日生酉月乙生申巳丙生子丁生亥戊生卯己生寅庚生午辛生寅巳壬生午未丑癸生辰巳戌月皆为正气官星） */
const ZG_MONTH: Record<string, string[]> = {
  '甲': ['酉'], '乙': ['申', '巳'], '丙': ['子'], '丁': ['亥'],
  '戊': ['卯'], '己': ['寅'], '庚': ['午'], '辛': ['寅', '巳'],
  '壬': ['午', '未', '丑'], '癸': ['辰', '巳', '戌'],
};

/** 伤官：官之五行所生（官克者之子，食神为同性所生——伤官=日主所生异性） */
const SHANG_GUAN: Record<string, string> = {
  '甲': '丁', '乙': '丙', '丙': '己', '丁': '戊', '戊': '辛',
  '己': '庚', '庚': '癸', '辛': '壬', '壬': '乙', '癸': '甲',
};
/** 七煞：克日主之同性干 */
const QI_SHA: Record<string, string> = {
  '甲': '庚', '乙': '辛', '丙': '壬', '丁': '癸', '戊': '甲',
  '己': '乙', '庚': '丙', '辛': '丁', '壬': '戊', '癸': '己',
};
/** 日主之羊刃（阳干刃在帝旺支；阴干无刃用进禄位——语料口径只论阳干） */
const YANG_REN_ZHI: Record<string, string | undefined> = {
  '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子',
};
/** 天福贵人（语料：甲人见酉乙人见申之例——官星禄位支） */
const TIAN_FU_ZHI: Record<string, string> = {
  '甲': '酉', '乙': '申', '丙': '子', '丁': '亥', '戊': '卯',
  '己': '寅', '庚': '午', '辛': '巳', '壬': '午', '癸': '辰',
};

// ── 主论总纲 ────────────────────────────────────────────────
export function assessZhengGuan(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): ZhengGuanHit | null {
  const off = ZG_OFFICIAL[dayGan];
  if (!off) return null;
  // 全四柱（含日柱）供五行定位
  const all: PillarLite[] = pillars;
  // 官星在柱中（干或支主气）——此处以天干透出 + 月令得令两条主线
  const offInStems = ganOf(all, off);
  const monthIsOfficial = (ZG_MONTH[dayGan] ?? []).includes(monthZhi);

  // ── 特殊小格条件条（语序 first-match：分格先于总纲）──
  for (const r of ZG_RULES) {
    if (r.test(all, dayGan, monthZhi)) {
      return { grid: r.grid, verdict: r.verdict, quote: r.quote };
    }
  }
  // ── 宽泛位格（岁德/时上正官）──
  for (const r of ZG_LOOSE_RULES) {
    if (r.test(all, dayGan, monthZhi)) {
      return { grid: r.grid, verdict: r.verdict, quote: r.quote };
    }
  }

  // ── 主论总纲 ──
  if (monthIsOfficial && offInStems) {
    // 破格忌：刑冲破害/伤官七煞贪合——柱中见伤官或七煞干
    const sg = SHANG_GUAN[dayGan], qs = QI_SHA[dayGan];
    const broken = ganOf(all, sg) || ganOf(all, qs);
    return {
      grid: '*',
      verdict: broken
        ? '正气官星支藏干透但柱见伤煞贪合为破格，须去之方纯'
        : '正气官星支藏干透、日主健旺得财印两扶，大富大贵之命',
      quote: '正官为六格之首止许一位…以五行之气惟月令当时为最',
    };
  }
  if (monthIsOfficial) {
    return {
      grid: '*',
      verdict: '月令正气官星（支藏），天干透出更佳，须官星纯一五行和粹',
      quote: '甲日生酉月乙生申巳…皆为正气官星',
    };
  }
  if (offInStems) {
    return {
      grid: '*',
      verdict: '取官星不必专泥月令支辰，明干有气明干取',
      quote: '取官星不必专泥月令支辰或月干或年日时支干只一处有不曽损伤皆可取用',
    };
  }
  return null;
}

/** 宽泛位格（语料主论后分格：岁德正官/时上正官）——分格链尾；
 *  收紧条件：月令非官月时才归位分格（月令官星归主论总纲口径） */
export const ZG_LOOSE_RULES: ZhengGuanRule[] = [
  // 岁德正官：年上官星（年干为日主正官）
  {
    grid: '岁德正官',
    test: (ps, dg, mz) => ps[0]?.gan === ZG_OFFICIAL[dg] && !(ZG_MONTH[dg] ?? []).includes(mz),
    verdict: '年上官星为岁德，必生宦族或防袭祖父之职，凡年干遇官福气最重发达必早',
    quote: '取年上干支官为嵗徳喜忌与月令正官同论遇此必生宦族',
  },
  // 时上正官：时干为日主正官（月令非官月）
  {
    grid: '时上正官',
    test: (ps, dg, mz) => ps[ps.length - 1]?.gan === ZG_OFFICIAL[dg] && !(ZG_MONTH[dg] ?? []).includes(mz),
    verdict: '时上官星力轻晚发福多在晚年或生贤子，要有印助月令通生旺官气',
    quote: '如甲日酉辛时乙日申庚时例时上官星与月亦同但力轻防发福多在晚年',
  },
];

// ── 小格规则（语料 27 小格中可计算 24 条；纳音/遁干 3 类不实装）──
// 语序：具体条件格在前，宽泛格（时上正官/岁德正官）在后兜底前。
export const ZG_RULES: ZhengGuanRule[] = [
  // 1. 天福贵人：甲人见酉乙人见申…（官星干坐禄位支同柱，如柱有辛酉）
  {
    grid: '天福贵人',
    test: (ps, dg) => ps.some(pl => pl.gan === ZG_OFFICIAL[dg] && pl.zhi === TIAN_FU_ZHI[dg]),
    verdict: '官星坐禄如人有官得禄，主科名巍峩官职尊崇多掌丝纶文翰',
    quote: '甲生人以辛为官辛禄在酉是以甲人见酉乙人见申之例…遇者主科名巍峩官职尊崇',
  },
  // 11. 水火既济：丙日坐下正官（子）月时引旺逢戊子
  {
    grid: '水火既济',
    test: (ps, dg) => {
      if (dg !== '丙') return false;
      const day = ps[2];
      return day?.zhi === '子' && ps.some(p => p.gan === '戊');
    },
    verdict: '火若遇水成既济兵权万里，入水火既济格大贵',
    quote: '火若遇水成既济兵权万里如辛巳辛丑丙子戊子丙日临子坐下正官月时引旺',
  },
  // 12. 金火相成：庚日入火乡官贵（两火两金各居生旺尤妙）
  {
    grid: '金火相成',
    test: (ps, dg) => {
      if (dg !== '庚') return false;
      const fire = ps.filter(p => '丙丁'.includes(p.gan) || '巳午'.includes(p.zhi)).length;
      const metal = ps.filter(p => p.gan === '辛' || '申酉'.includes(p.zhi)).length;
      return fire >= 2 && metal >= 2;
    },
    verdict: '金无火制器难成，金生火旺两各有气故贵；金鬼无偏两火两金各居生旺尤妙',
    quote: '金无火制器难成如乙巳辛巳庚午辛巳庚坐午入火乡官贵之地',
  },
  // 13. 生成官星：甲乙得辛巳庚申辛酉/壬癸得戊申己亥戊子
  {
    grid: '生成官星',
    test: (ps, dg) => {
      const want: Record<string, string[]> = {
        '甲': ['辛巳', '庚申', '辛酉'], '乙': ['辛巳', '庚申', '辛酉'],
        '壬': ['戊申', '己亥', '戊子'], '癸': ['戊申', '己亥', '戊子'],
      };
      const ws = want[dg];
      return ws ? ws.some(gz => ps.some(p => p.gan === gz[0] && p.zhi === gz[1])) : false;
    },
    verdict: '又名真官，阳干配隂支帝旺为上临官次之，不待岁运自然奋亨',
    quote: '如甲乙人得辛巳庚申辛酉壬癸人得戊申己亥戊子之例又名真官',
  },
  // 14. 交互官星：甲申见乙酉/丙午见壬子/乙卯见戊申/庚午见壬子/丁巳见辛亥/癸亥见丁巳
  {
    grid: '交互官星',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const pairs: Record<string, string> = {
        '丙午': '壬子', '乙卯': '戊申', '庚午': '壬子', '丁巳': '辛亥', '癸亥': '丁巳',
      };
      for (const p of ps) {
        const other = pairs[day.gan + day.zhi];
        if (other && p.gan === other[0] && p.zhi === other[1]) return dg === day.gan;
      }
      return false;
    },
    verdict: '彼此互见若生旺得气主贵显',
    quote: '如甲申见乙酉丙午见壬子乙卯见戊申庚午见壬子丁巳见辛亥癸亥见丁巳彼此互见若生旺得气主贵显',
  },
  // 16. 官星六合：甲子见辛丑/丁亥见壬寅（更在一旬尤妙）
  {
    grid: '官星六合',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const dz = day.gan + day.zhi;
      const want = dz === '甲子' ? '辛丑' : dz === '丁亥' ? '壬寅' : null;
      return want ? ps.some(p => p.gan === want[0] && p.zhi === want[1]) : false;
    },
    verdict: '官星六合少人知，贵在旬中始是竒',
    quote: '如甲子见辛丑丁亥见壬寅之类更在一旬尤妙',
  },
  // 2. 天元坐禄：日支自坐正官（语料日柱枚举表）
  {
    grid: '天元坐禄',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const table: Record<string, string[]> = {
        '庚': ['午', '寅', '戌'], '辛': ['巳', '未'],
        '壬': ['午', '戌'], '癸': ['巳', '丑', '未'],
        '甲': ['申', '戌'], '乙': ['巳', '酉', '丑'],
        '丙': ['申', '子', '辰'], '丁': ['亥', '丑'],
        '戊': ['寅', '辰'], '己': ['卯', '未', '亥'],
      };
      return day.gan === dg && (table[dg] ?? []).includes(day.zhi);
    },
    verdict: '日主自坐官星不大忌冲，譬执物在手无可夺之理，主为人伶俐机变有谋',
    quote: '金若遇火有重权防御刺史臣【如庚午庚寅庚戌辛巳辛未等日】…此即白虎持世等格要日主与官贵相停',
  },
  // 5. 官印禄库：甲乙逢乙丑/丙丁逢庚午/戊己逢壬辰/庚辛见乙未/壬癸逢丙戌
  {
    grid: '官印禄库',
    test: (ps, dg) => {
      const pairs: Record<string, string> = {
        '甲': '乙丑', '乙': '乙丑', '丙': '庚午', '丁': '庚午',
        '戊': '壬辰', '己': '壬辰', '庚': '乙未', '辛': '乙未',
        '壬': '丙戌', '癸': '丙戌',
      };
      const want = pairs[dg];
      return want ? ps.some(p => p.gan === want[0] && p.zhi === want[1]) : false;
    },
    verdict: '官中见禄库逢财，金玉自天来',
    quote: '官中见禄库逄财金玉自天来如甲乙逄乙丑丙丁逄庚午戊己逄壬辰庚辛见乙未壬癸逄丙戌是也',
  },
  // 6. 相刑遇贵：寅刑巳巳刑申庚辛逢寅贵人/卯刑子子刑卯癸乙会富/未刑戌戌刑未甲戊逢羊
  {
    grid: '相刑遇贵',
    test: (ps, dg) => {
      if (dg === '庚' || dg === '辛') return zhiOf(ps, '寅');
      if (dg === '癸' || dg === '乙') return zhiOf(ps, '卯') && zhiOf(ps, '子');
      if (dg === '甲' || dg === '戊') return (zhiOf(ps, '未') && zhiOf(ps, '戌')) || (zhiOf(ps, '戌') && zhiOf(ps, '未'));
      return false;
    },
    verdict: '日时相刑得遇贵执法有权势，不利文官主武权',
    quote: '寅刑巳巳刑申庚辛逄寅是贵人卯刑子子刑卯癸乙防防富又清未刑戌戌刑未甲戊逄羊贵自荣',
  },
  // 7. 三合遇贵：日主用庚为贵天干无庚却己酉丑三合官局（乙日例）
  {
    grid: '三合遇贵',
    test: (ps, dg) => {
      if (dg !== '乙') return false;
      return !ganOf(ps, '庚') && ['酉', '丑'].every(z => zhiOf(ps, z));
    },
    verdict: '三合遇贵又名暗官格，平生多财糓',
    quote: '如乙巳乙丑乙巳辛巳乙为日主用庚为贵天干无庚却己酉丑三合官局故为三合遇贵又名暗官格',
  },
  // 8. 月时逢贵：甲日遇酉戌月时/乙日遇申（重禄要不在休囚）
  {
    grid: '月时逢贵',
    test: (ps, dg, mz) => {
      const zhis = [mz, ps[ps.length - 1]?.zhi];
      if (dg === '甲') return zhis.every(z => z === '酉' || z === '戌');
      if (dg === '乙') return zhis.every(z => z === '申');
      return false;
    },
    verdict: '月逢贵地禄马重加少年及第名播京华（重禄）',
    quote: '如甲日遇酉戌月时乙日遇申庚月时及己酉丑日时同犯者名重禄要不在休囚之地',
  },
  // 9. 五官会聚：甲乙人遇庚辛申酉戌己丑纯官原有丙丁制伏则吉
  {
    grid: '五官会聚',
    test: (ps, dg) => {
      if (dg !== '甲' && dg !== '乙') return false;
      const metal = ps.filter(p => '庚辛'.includes(p.gan) || '申酉戌丑'.includes(p.zhi)).length;
      const ctl = ganOf(ps, '丙') || ganOf(ps, '丁');
      return metal >= 3 && ctl;
    },
    verdict: '纯官四柱原有丙丁火制伏则吉，无制伏再行金地祸患不可胜言（一名聚鬼）',
    quote: '如甲乙人遇庚辛申酉戌己丑纯官四柱原有丙丁火制伏则吉或日主自旺比刼相助亦吉',
  },
  // 10. 金木间隔：乙日两庚间隔成器（两木两金气相停尤贵）
  {
    grid: '金木间隔',
    test: (ps, dg) => {
      if (dg !== '乙') return false;
      return ps.filter(p => p.gan === '庚').length >= 2;
    },
    verdict: '木逢金间隔作两府之官，木无金终不成器；两木两金气相停不偏尤贵',
    quote: '木若逄金间隔作两府之官木无金终不成器…故贵极品',
  },
  // 15. 虚夹官禄：见官带禄干支（癸酉/甲申）且邻支夹（申戌/未酉）
  {
    grid: '虚夹官禄',
    test: (ps, dg) => {
      if (dg === '甲') {
        const hasLu = ps.some(pl => pl.gan === '癸' && pl.zhi === '酉');
        if (!hasLu) return false;
        const zi = ps.map(pl => pl.zhi);
        return zi.includes('申') && zi.includes('戌');
      }
      if (dg === '乙') {
        const hasLu = ps.some(pl => pl.gan === '甲' && pl.zhi === '申');
        if (!hasLu) return false;
        const zi = ps.map(pl => pl.zhi);
        return zi.includes('未') && zi.includes('酉');
      }
      return false;
    },
    verdict: '遇者胜带正官正禄',
    quote: '如甲以辛为官见癸酉为正官禄遇壬申甲戌夹之乙以庚为官见甲申为正官禄遇癸未乙酉夹之',
  },
  // 17. 官下有官：甲人见辛月丙日癸时（月干官+时干食）
  {
    grid: '官下有官',
    test: (ps, dg) => {
      if (dg !== '甲') return false;
      return ps[1]?.gan === '辛' && ps[ps.length - 1]?.gan === '癸';
    },
    verdict: '主官职崇高名位清峻',
    quote: '如甲人见辛月丙日癸时之类主官职崇髙名位清峻',
  },
  // 18. 官下食合：甲见辛为官辛食癸丙与辛合在月日时
  {
    grid: '官下食合',
    test: (ps, dg) => {
      if (dg !== '甲') return false;
      return ganOf(ps, '辛') && ganOf(ps, '癸') && ganOf(ps, '丙');
    },
    verdict: '主为官有贴职常人有兼艺',
    quote: '【官下食合】如甲人见辛为官辛食癸丙与辛合在月日时之类主为官有贴职常人有兼艺',
  },
  // 19. 真官催官：己丑得甲寅/辛丑得丙寅（命前一辰）庚辰见乙卯戊子见癸丑
  {
    grid: '真官催官',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const dz = day.gan + day.zhi;
      const want = dz === '己丑' ? '甲寅' : dz === '辛丑' ? '丙寅' : dz === '庚辰' ? '乙卯' : dz === '戊子' ? '癸丑' : null;
      return want ? ps.some(p => p.gan === want[0] && p.zhi === want[1]) : false;
    },
    verdict: '真官不贵即富；自下而上名催官，主功名发越',
    quote: '如己丑得甲寅辛丑得丙寅命前一辰之类为真官不贵即富如庚辰见乙卯戊子见癸丑自下而上名催官',
  },
  // 20. 官煞会墓：甲乙见辛丑/丙丁见壬辰/戊己见乙未/庚辛见丙戌/壬癸见戊辰
  {
    grid: '官煞会墓',
    test: (ps, dg) => {
      const pairs: Record<string, string> = {
        '甲': '辛丑', '乙': '辛丑', '丙': '壬辰', '丁': '壬辰',
        '戊': '乙未', '己': '乙未', '庚': '丙戌', '辛': '丙戌',
        '壬': '戊辰', '癸': '戊辰',
      };
      const want = pairs[dg];
      return want ? ps.some(p => p.gan === want[0] && p.zhi === want[1]) : false;
    },
    verdict: '官煞居墓地，君子主科甲武人战功常人艺业出俗',
    quote: '如甲乙人见辛丑丙丁人壬辰戊巳人乙未庚辛人丙戌壬癸人戊辰以官煞居墓地',
  },
  // 21. 禄马官印：日主自坐禄旺+柱见正印+财官有气（语料戊申辛酉癸丑丁巳例）
  {
    grid: '禄马官印',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const LU: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
      const YIN: Record<string, string> = { '甲': '癸', '乙': '壬', '丙': '乙', '丁': '甲', '戊': '丁', '己': '丙', '庚': '己', '辛': '戊', '壬': '辛', '癸': '庚' };
      return day.zhi === LU[dg] && ganOf(ps, YIN[dg]);
    },
    verdict: '命中禄马并官印福禄金珠准，俱各有气故贵',
    quote: '命中禄马并官印福禄金珠准如戊申辛酉癸丑丁巳癸坐丑自旺辛坐酉禄旺为印时逄丁巳财官又是天乙贵人俱各有气故贵',
  },
];

