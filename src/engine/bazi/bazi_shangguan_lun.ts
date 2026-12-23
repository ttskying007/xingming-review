// ===================================================================
// B1847（四百〇一）《三命通会·论伤官》实装
// 语料：docs/gj/txt/sanming_tonghui.txt L1726~L1727（论食神前）。
// 判定链：小格 6 条（伤官伤尽窃气反例/官星有制复贵/背禄逐马/
// 年干伤官最重/时带伤官/日带伤官）→ 主纲 8 线（伤官见官→
// 五行喜忌例外分流→干合破伤→用印→用财→财印两全→无财→带煞→
// fallback 性情总纲）。逐干干合破伤表落表。
// 语证红线：判定语均含语料原文括注；简化实现处诚实标注。
// ===================================================================
import type { PillarLite } from './bazi_wuxing_shidi';

export interface ShangGuanHit {
  /** 命中小格名；主纲命中为 '*' */
  grid: string;
  verdict: string;
  /** 语料原文（压缩空白） */
  quote: string;
}

interface ShangGuanRule {
  grid: string;
  test: (ps: PillarLite[], dayGan: string, monthZhi: string) => boolean;
  verdict: string;
  quote: string;
}

// ── 映射表 ─────────────────────────────────────────────
/** 伤官干（我生异性）：甲见丁/乙见丙… */
const SG_SHANG: Record<string, string> = {
  '甲': '丁', '乙': '丙', '丙': '己', '丁': '戊', '戊': '辛',
  '己': '庚', '庚': '癸', '辛': '壬', '壬': '乙', '癸': '甲',
};
/** 伤官旺地月支（按日干五行：木→巳午/火→四土/土→申酉/金→亥子/水→寅卯） */
const SG_WUXING_ZHI: Record<string, string[]> = {
  '木': ['巳', '午'], '火': ['辰', '戌', '丑', '未'],
  '土': ['申', '酉'], '金': ['亥', '子'], '水': ['寅', '卯'],
};
const GAN_WUXING: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};
const SG_GUAN: Record<string, string> = {
  '甲': '辛', '乙': '庚', '丙': '癸', '丁': '壬', '戊': '乙',
  '己': '甲', '庚': '丁', '辛': '丙', '壬': '己', '癸': '戊',
};
const SG_SHA: Record<string, string> = {
  '甲': '庚', '乙': '辛', '丙': '壬', '丁': '癸', '戊': '甲',
  '己': '乙', '庚': '丙', '辛': '丁', '壬': '戊', '癸': '己',
};
const SG_CAI: Record<string, string[]> = {
  '甲': ['戊', '己'], '乙': ['戊', '己'], '丙': ['庚', '辛'], '丁': ['庚', '辛'],
  '戊': ['壬', '癸'], '己': ['壬', '癸'], '庚': ['甲', '乙'], '辛': ['甲', '乙'],
  '壬': ['丙', '丁'], '癸': ['丙', '丁'],
};
const SG_YIN: Record<string, string[]> = {
  '甲': ['癸', '壬'], '乙': ['壬', '癸'], '丙': ['乙', '甲'], '丁': ['甲', '乙'],
  '戊': ['丁', '丙'], '己': ['丙', '丁'], '庚': ['己', '戊'], '辛': ['戊', '己'],
  '壬': ['辛', '庚'], '癸': ['庚', '辛'],
};
const SG_BI: Record<string, string> = {
  '甲': '甲', '乙': '乙', '丙': '丙', '丁': '丁', '戊': '戊',
  '己': '己', '庚': '庚', '辛': '辛', '壬': '壬', '癸': '癸',
};
const SG_JIE: Record<string, string> = {
  '甲': '乙', '乙': '甲', '丙': '丁', '丁': '丙', '戊': '己',
  '己': '戊', '庚': '辛', '辛': '庚', '壬': '癸', '癸': '壬',
};
/**
 * 干合破伤表（语料「伤官如甲日见丁喜壬合癸破…」逐条落表）：
 * 值 = 能合去伤官干的干（甲伤丁→壬合丁）。
 * 语料「丙见巳/癸见甲」段巳为干属讹字，按语义校正：丙伤己→甲合己。
 */
const SG_HEPO: Record<string, string> = {
  '甲': '壬', '乙': '辛', '丙': '甲', '丁': '癸', '戊': '丙',
  '己': '乙', '庚': '戊', '辛': '丙', '壬': '己', '癸': '戊',
};

const ganOf = (ps: PillarLite[], g: string): boolean => ps.some(p => p.gan === g);
const countGan = (ps: PillarLite[], g: string): number => ps.filter(p => p.gan === g).length;

/** 伤官透出数 */
function sgCount(ps: PillarLite[], dayGan: string): number {
  const sg = SG_SHANG[dayGan];
  return sg ? countGan(ps, sg) : 0;
}

/** 日主五行所属伤官旺地支 */
function sgMonthZhis(dayGan: string): string[] {
  const wx = GAN_WUXING[dayGan];
  return SG_WUXING_ZHI[wx] ?? [];
}

/** 身旺粗判：比劫透 ≥2（排日柱自比） */
function shenWang(ps: PillarLite[], dayGan: string): boolean {
  return ps.filter((q, i) => i !== 2 && (q.gan === SG_BI[dayGan] || q.gan === SG_JIE[dayGan])).length >= 2;
}

// ── 小格条件条（first-match 语序）──────────────────────
export const SG_RULES: ShangGuanRule[] = [
  // 0. 伤官伤尽窃气反例（固定四柱）：丁未丁未丙午丙午——伤官伤尽却火旺窃气重身空旺无倚→至贫
  {
    grid: '伤官伤尽窃气反例',
    test: (ps) => {
      const T = ['丁未', '丁未', '丙午', '丙午'];
      return T.every((gz, i) => ps[i] && ps[i].gan + ps[i].zhi === gz);
    },
    verdict: '伤官伤尽亦有不作福者——丁未丁未丙午丙午，丙日坐午日主自旺，有二午二丁二未财官俱伤，虽伤官伤尽奈四柱火气太旺窃气又重，运行东南火旺之乡无一防财气，身空旺无倚至贫之人；切不可见伤官伤尽身旺便作好命看',
    quote: '如一命丁未丁未丙午丙午丙日坐午日主自旺有二午二丁二未财官俱伤虽伤官伤尽奈四柱火气太旺窃气又重运行东南火旺之乡无一防财气身空旺无倚至贫之人切不可见伤官伤尽身旺便作好命看',
  },
  // 1. 官星有制复贵（甲式秋月）：甲日辛官透+丁伤官透+月∈申酉（秋月官旺）+丁无水制→终为有官爵之命
  {
    grid: '官星有制复贵',
    test: (ps, dg, mz) => {
      if (dg !== '甲') return false;
      const hasDing = countGan(ps, '丁') > 0;
      const hasXin = countGan(ps, '辛') > 0;
      if (!(hasDing && hasXin)) return false;
      if (!['申', '酉'].includes(mz)) return false; // 秋月官旺
      // 丁居亥子之上或午伏壬癸之下 → 丁不能伤官（另一吉路，走主纲例外线）
      const waterBelowDing = ps.some(p => p.gan === '丁' && ['亥', '子'].includes(p.zhi));
      const hasRenGui = ganOf(ps, '壬') || ganOf(ps, '癸');
      return !(waterBelowDing || hasRenGui);
    },
    verdict: '伤官见官亦有不作祸者——甲日柱有辛为官又有丁伤官，若生秋月官旺，虽逢丁火（未居亥子之上、未见午伏壬癸之下），丁不能伤官，终为有官爵之命；岁运遇煞官印绶俱吉，忌身衰败运',
    quote: '又如甲日生人柱有辛为官又有丁伤官若生秋月官旺虽逢丁火或居亥子之上或见午伏壬癸之下则丁不能伤官终为有官爵之命嵗运遇煞官印绶俱吉忌身衰败运',
  },
  // 2. 背禄逐马（伤官重犯）：年干伤官+月∈伤官旺地或劫刃位→福基受伤反伤祖业
  {
    grid: '背禄逐马',
    test: (ps, dg, mz) => {
      const sg = SG_SHANG[dg];
      if (!sg || ps[0]?.gan !== sg) return false; // 年干伤官
      const wx = GAN_WUXING[dg];
      const sgZhi = SG_WUXING_ZHI[wx] ?? [];
      const jieZhi: Record<string, string> = {
        '甲': '卯', '乙': '寅', '丙': '巳', '丁': '午', '戊': '巳',
        '己': '午', '庚': '酉', '辛': '申', '壬': '亥', '癸': '子',
      };
      return sgZhi.includes(mz) || mz === jieZhi[dg];
    },
    verdict: '四柱伤官惟年干伤官最重谓之福基受伤终身不可除去——如甲日见丁卯年生寅午戌月是伤官重犯，又有卯为劫刃名背禄逐马，主为人退悔反伤祖业，运行官乡流年再见或煞旺身弱运必祸',
    quote: '四柱伤官惟年干伤官最重谓之福基受伤终身不可除去…如甲日生人以辛为官见丁卯年生寅午戌月是伤官重犯又有卯为刼刃名背禄逐马主为人退悔反伤祖防运行官乡流年再见或煞旺身弱运必祸',
  },
  // 3. 年干伤官最重（泛位）：年干伤官+月非伤官旺地→福基受伤
  {
    grid: '年干伤官最重',
    test: (ps, dg, mz) => {
      const sg = SG_SHANG[dg];
      if (!sg || ps[0]?.gan !== sg) return false;
      return !(SG_WUXING_ZHI[GAN_WUXING[dg]] ?? []).includes(mz);
    },
    verdict: '年干伤官最重，谓之福基受伤终身不可除去——年带伤官父母不全；月带伤官兄弟不完，月支更有甚于伤身七煞',
    quote: '四柱伤官惟年干伤官最重谓之福基受伤终身不可除去…又云年带伤官父母不全月带伤官兄弟不完',
  },
  // 4. 时带伤官：时干伤官（非年干）→子息凶顽
  {
    grid: '时带伤官',
    test: (ps, dg) => {
      const sg = SG_SHANG[dg];
      return !!sg && ps[3]?.gan === sg && ps[0]?.gan !== sg;
    },
    verdict: '时带伤官子息凶顽——伤官太重子必有亏；重见伤官身必辛勤劳苦',
    quote: '又云伤官太重子必有亏又云年带伤官父母不全月带伤官兄弟不完时带伤官子息凶顽日带伤官妻妾不贤',
  },
  // 5. 日带伤官：日支伤官→妻宫受损
  {
    grid: '日带伤官',
    test: (ps, dg) => {
      const sg = SG_SHANG[dg];
      if (!sg || ps[2]?.gan === sg) return false;
      const dayZhi = ps[2]?.zhi;
      return !!dayZhi && (SG_WUXING_ZHI[GAN_WUXING[dg]] ?? []).includes(dayZhi);
    },
    verdict: '日带伤官妻妾不贤——伤官为背禄之神，坐下伤官则妻宫受损；若伤官伤尽无官仍主身旺发财',
    quote: '又云年带伤官父母不全月带伤官兄弟不完时带伤官子息凶顽日带伤官妻妾不贤',
  },
];

/**
 * B1847 论伤官主纲：assessShangGuan(pillars, dayGan, monthZhi)
 * 判定序：小格 6 条（SG_RULES first-match）→ 主纲 8 线 → fallback。
 */
export function assessShangGuan(ps: PillarLite[], dayGan: string, monthZhi: string): ShangGuanHit | null {
  if (!dayGan || ps.length < 3) return null;
  const sg = SG_SHANG[dayGan];
  if (!sg) return null;
  const sgZhis = sgMonthZhis(dayGan);
  const mzIsShang = sgZhis.includes(monthZhi);
  const sgN = sgCount(ps, dayGan);
  if (sgN === 0 && !mzIsShang) return null; // 非伤官语境不判

  // 一、小格先行
  for (const rule of SG_RULES) {
    try {
      if (rule.test(ps, dayGan, monthZhi)) {
        return { grid: rule.grid, verdict: rule.verdict, quote: rule.quote };
      }
    } catch {
      /* 单格异常不阻断主纲 */
    }
  }

  const hasGuan = ganOf(ps, SG_GUAN[dayGan]);
  const hasSha = ganOf(ps, SG_SHA[dayGan]);
  const caiGans = SG_CAI[dayGan] ?? [];
  const caiCount = caiGans.reduce((n, g) => n + countGan(ps, g), 0);
  const yinGans = SG_YIN[dayGan] ?? [];
  const yinCount = yinGans.reduce((n, g) => n + countGan(ps, g), 0);
  const wx = GAN_WUXING[dayGan];
  const hepoGan = SG_HEPO[dayGan]; // 能合去伤官之干
  const hepo = hepoGan ? ganOf(ps, hepoGan) : false;

  // 二、主纲线（语序：特定→泛化）
  // L1 伤官见官（火土日主忌官版）：伤透/伤令+官透+日主五行∈{火,土}→祸患百端
  if ((sgN > 0 || mzIsShang) && hasGuan && (wx === '火' || wx === '土')) {
    return {
      grid: '*',
      verdict: '五行伤官惟火人土伤官忌见官星——火土伤官格忌见官：火以水为官以土为伤，水畏土克土得水无益；伤官见官祸患百端，元有官星伤之则重',
      quote: '五行伤官惟火人土伤官土人金伤官忌见官星…所以火土伤官格忌见官星…经云伤官见官祸患百端是也',
    };
  }
  // L2 五行喜忌例外（金水木伤官不忌官星且喜官）：官透+日主五行∈{金,水,木}
  if ((sgN > 0 || mzIsShang) && hasGuan && (wx === '金' || wx === '水' || wx === '木')) {
    const extra = wx === '金' ? '金水伤官要见官——金寒水冷不得火温难以济物，水得火成既济之功'
      : wx === '水' ? '惟有水木伤官格财官两见始为欢——木得土成栽培之力（水以木为伤以土为官）'
      : '木火见官官要旺——木以火为伤以金为官，火虽克金若木繁火熄不得金削脱难以通明，金得火成器物之象';
    return {
      grid: '*',
      verdict: '金水木伤官格不忌官星——' + extra + '；伤官伤尽却喜见官星，运入官乡局中反吉',
      quote: '所以金水木伤官格不忌官星故经云伤官火土宜伤尽金水伤官要见官木火见官官要旺土金官去反成官惟有水木伤官格财官两见始为欢是也…运入官乡局中反吉即伤官伤尽却喜见官星',
    };
  }
  // L3 干合破伤：伤官干被合去（甲见丁喜壬合）→不作祸
  if (sgN > 0 && hepo) {
    return {
      grid: '*',
      verdict: '伤官有合不作祸——' + dayGan + '日伤官' + sg + '，喜' + hepoGan + '合之破伤：合去伤官则不剥官星，不失为好命',
      quote: '伤官如甲日见丁喜壬合癸破乙见丙喜辛合壬破…',
    };
  }
  // L4 用印：伤官用印宜去财——印透+无财
  if (yinCount > 0 && caiCount === 0) {
    if (!shenWang(ps, dayGan)) {
      return {
        grid: '*',
        verdict: '伤官用印宜去财，身弱者用印——用印者须去财方能发福；伤官用印不忌官煞，去财方发',
        quote: '天\uea20赋云伤官用印宜去财用财宜去印倘使财印两全将何发福身旺者用财身弱者用印用印者须去财方能发福…伤官用印不忌官煞去财方发',
      };
    }
    return {
      grid: '*',
      verdict: '伤官带印官煞不为刑——伤官若带印不宜逢财；伤官多者宜行印运（即食多用印）',
      quote: '伤官若带印官煞不为刑伤官多者宜行印即食多用印…伤官若带印不宜逢财',
    };
  }
  // L5 财印两全：财印俱透→将何发福（特定先于纯用财）

  if (caiCount > 0 && yinCount > 0) {
    return {
      grid: '*',
      verdict: '倘使财印两全将何发福——身旺者用财身弱者用印；伤官若带财见印祸不轻，须去一取用方清',
      quote: '倘使财印两全将何发福身旺者用财身弱者用印…伤官若带财见印祸不轻',
    };
  }
  // L5.5 伤官伤尽真格（名标金榜）：伤尽（无官无煞）+身旺+财旺或印旺→一品贵人+性情总纲
  if (!hasGuan && !hasSha && shenWang(ps, dayGan) && (caiCount > 0 || yinCount > 0)) {
    return {
      grid: '*',
      verdict: '伤官伤尽更身旺财旺或印旺，名标金榜一品贵人——此格主多材艺、傲物气高、心险无忌惮、多谋少遂、弄巧成拙，常以天下之人不如己而人亦惮之恶之',
      quote: '又有月支伤官时上伤官四柱无官星亦谓伤尽更身旺财旺或印旺名标金榜一品贵人此格主多材艺傲物气髙心险无忌惮多谋少遂弄巧成拙',
    };
  }
  // L6 用财：财透无官无煞→伤官生财（最喜行财运）

  if (caiCount > 0 && !hasGuan && !hasSha) {
    return {
      grid: '*',
      verdict: '伤官最喜行财运——伤官要见财不要见官：生财气者即食神，伤官盗财气者即七煞官星；财旺则能生官造化展转有情，元犯伤官须要见财则发',
      quote: '所以伤官要见财不要见官…伤官最喜行财运印绶身旺次之不喜行官乡…元犯伤官须要见财则发',
    };
  }
  // L7 无财可倚：伤透/伤令+无财无印无官→虽巧必贫
  if (caiCount === 0 && yinCount === 0 && !hasGuan && !hasSha) {
    return {
      grid: '*',
      verdict: '伤官无财主贫穷——伤官无财可倚虽巧必贫：既无官星而柱却无一防财可恃，虽聪明机巧不过虚名虚利；伤官遇劫聚财如柳絮随风，伤官无印求利似荷钱擎雨',
      quote: '伤官无财主贫穷…经云伤官无财可倚虽巧必贫是也…伤官遇刼聚财如桞絮随风伤官无印求利似荷钱擎雨',
    };
  }
  // L8 带煞线：伤透+煞透→伤官驾煞须身旺
  if (hasSha) {
    return {
      grid: '*',
      verdict: '伤官逢财乃享优游之福，七煞同来疾损须忧——伤官驾煞须身旺：日主健旺再临伤官运可发名利，日主防弱运历财官乡祸不可言',
      quote: '伤官逢财乃享优游之福七煞同来疾损须忧身旺无依孤尅难免…大要日主徤旺再临伤官运可发名利日主防弱运厯财官乡祸不可言',
    };
  }
  // fallback：性情总纲
  return {
    grid: '*',
    verdict: '此格主多材艺、傲物气高、心险无忌惮、多谋少遂、弄巧成拙——常以天下之人不如己而人亦惮之恶之；伤官伤尽主兴隆身旺则吉身弱则凶',
    quote: '此格主多材艺傲物气髙心险无忌惮多谋少遂弄巧成拙常以天下之人不如已而人亦惮之恶之…伤官伤尽论主兴隆身旺则吉身弱则凶',
  };
}
