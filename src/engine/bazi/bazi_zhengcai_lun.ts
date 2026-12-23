// ===================================================================
// B1841（三百九十五）《三命通会》论正财实装
// 语料：sanming_tonghui.txt L1667~L1680（论正财全段：主论 + 6 小格）。
// 口径：
// - assessZhengCai：主论总纲——财要得时乘旺/不偏正混乱/不重叠
//   多见/自家日主有力；财多身弱柱无印助→富屋贫人；月令得财局
//   身衰逢印→作富论（先财后印反成其福/先印后财反成其辱）；
//   用财不宜明露（柱见比劫宜透出——财宜藏藏则丰厚露则浮荡）；
//   财格喜官星显露+食生印助+日主健旺→富贵双全；逢财防煞；
//   大怕枭夺/刃劫/库空；财不畏多多则暗生官（须身旺胜任）；
//   月支有财官干头不露自足为福（支无干露=虚诈无实）；
//   得时（月支坐财）为上、得位（日支坐财）次之、有成（时支坐财）
//   又次之；
// - 小格 6 条：嵗带正马（年干正财）/ 时带正马（时支正财禄地）/
//   财旺生官（财旺不见官+无伤食） / 财临库墓（辛未日类+透土印）/
//   天元坐财（庚辰辛卯等日柱枚举）/ 禄马同乡（壬午癸巳不专以财论）；
// 不实装（诚实登记）：诗诀收束段（【又】18 首）、诸赋引文（珞琭/
// 继善/独步/玉匣/奥防/玄机/通明/千里马/元理/寳鉴/定真/秘诀/
// 万金/万祺/陶朱/口诀）、行运细则（verdict 括注除外）、命例引
// 证（甲生午月壬伤丙卯破乙夺等【】例——总纲判定已括注核心）。
// ===================================================================

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZhengCaiHit {
  grid: string;      // 小格名（'*' = 主论总纲）
  verdict: string;
  quote: string;
}

interface ZhengCaiRule {
  grid: string;
  test: (ps: PillarLite[], dayGan: string, monthZhi: string) => boolean;
  verdict: string;
  quote: string;
}

const ganOf = (ps: PillarLite[], g: string): boolean => ps.some(p => p.gan === g);
const zhiOf = (ps: PillarLite[], z: string): boolean => ps.some(p => p.zhi === z);

/** 正财：日主所克之异性干（甲见巳?语料「甲见巳乙见戊」以支言——干表甲见己乙见戊） */
const ZC_CAI: Record<string, string> = {
  '甲': '己', '乙': '戊', '丙': '辛', '丁': '庚', '戊': '癸',
  '己': '壬', '庚': '乙', '辛': '甲', '壬': '丁', '癸': '丙',
};
/** 语料：嵗带正马「甲日午年/乙日巳年」——正财支取正财干禄位法：甲财己禄在午、乙财戊禄在巳。 */
const ZC_CAI_LU_ZHI: Record<string, string> = {
  '甲': '午', // 正财己，禄在午
  '乙': '巳', // 正财戊，禄在巳
  '丙': '酉', // 辛禄在酉
  '丁': '申', // 庚禄在申
  '戊': '子', // 癸禄在子
  '己': '亥', // 壬禄在亥
  '庚': '卯', // 乙禄在卯
  '辛': '寅', // 甲禄在寅
  '壬': '午', // 丁禄在午
  '癸': '巳', // 丙禄在巳
};
/** 正印（异性别所生） */
const ZC_YIN: Record<string, string> = {
  '甲': '癸', '乙': '壬', '丙': '乙', '丁': '甲', '戊': '丁',
  '己': '丙', '庚': '己', '辛': '戊', '壬': '辛', '癸': '庚',
};
/** 比肩（同性） */
const ZC_BI: Record<string, string> = {
  '甲': '甲', '乙': '乙', '丙': '丙', '丁': '丁', '戊': '戊',
  '己': '己', '庚': '庚', '辛': '辛', '壬': '壬', '癸': '癸',
};
/** 劫财（异性同类） */
const ZC_JIE: Record<string, string> = {
  '甲': '乙', '乙': '甲', '丙': '丁', '丁': '丙', '戊': '己',
  '己': '戊', '庚': '辛', '辛': '庚', '壬': '癸', '癸': '壬',
};
/** 食神（同性所生） */
const ZC_SHI: Record<string, string> = {
  '甲': '丙', '乙': '丁', '丙': '戊', '丁': '己', '戊': '庚',
  '己': '辛', '庚': '壬', '辛': '癸', '壬': '甲', '癸': '乙',
};
/** 七煞（克日主同性） */
const ZC_SHA: Record<string, string> = {
  '甲': '庚', '乙': '辛', '丙': '壬', '丁': '癸', '戊': '甲',
  '己': '乙', '庚': '丙', '辛': '丁', '壬': '戊', '癸': '己',
};
/** 正官 */
const ZC_GUAN: Record<string, string> = {
  '甲': '辛', '乙': '庚', '丙': '癸', '丁': '壬', '戊': '乙',
  '己': '甲', '庚': '丁', '辛': '丙', '壬': '己', '癸': '戊',
};
/** 偏印（枭）：同性所生 */
const ZC_XIAO: Record<string, string> = {
  '甲': '壬', '乙': '癸', '丙': '甲', '丁': '乙', '戊': '丙',
  '己': '丁', '庚': '戊', '辛': '己', '壬': '庚', '癸': '辛',
};
/** 伤官（异性所生） */
const ZC_SHANG: Record<string, string> = {
  '甲': '丁', '乙': '丙', '丙': '己', '丁': '戊', '戊': '辛',
  '己': '庚', '庚': '癸', '辛': '壬', '壬': '乙', '癸': '甲',
};
/** 天元坐财日柱枚举（语料：庚辰辛卯春生甲乙木为财/甲午乙未夏生巳土财/甲辰夏生戊土财/丙戌丁丑秋生辛金财；壬午癸巳禄马同乡另论） */
const TIAN_YUAN_CAI_DAYS: string[] = ['庚辰', '辛卯', '甲午', '乙未', '甲辰', '丙戌', '丁丑'];
/** 日主身旺粗判：月支为日主禄/刃之地，或干透比劫 ≥2 */
function zcStrong(ps: PillarLite[], dayGan: string, monthZhi: string): boolean {
  const lu: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  const ren: Record<string, string | undefined> = { '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子' };
  if ([lu[dayGan], ren[dayGan]].filter(Boolean).includes(monthZhi)) return true;
  const peers = ps.filter(p => p.gan === dayGan || p.gan === ZC_JIE[dayGan]).length - 1;
  return peers >= 2;
}

// ── 小格条件条（first-match 语序=语料序）─────────────────────
export const ZC_RULES: ZhengCaiRule[] = [
  // 1. 嵗带正马：年干透正财（甲日午年/乙日巳年——干口径：年干=正财干）
  {
    grid: '嵗带正马',
    test: (ps, dg) => ps[0]?.gan === ZC_CAI[dg],
    verdict: '喜忌与月干正财同——生辰戌丑未月或夏令土旺相、不犯刑冲分夺、日干乘旺，主受祖业丰厚；若生寅卯月带比肩或行伤劫之地，必主贫困',
    quote: '嵗带正马如甲日午年乙日巳年喜忌与月干正财同…日干乗旺主受祖业丰厚',
  },
  // 2. 时带正马：时支坐正财禄地（甲日带巳午时之例）
  {
    grid: '时带正马',
    test: (ps, dg) => {
      const hour = ps[ps.length - 1];
      if (!hour) return false;
      return hour.zhi === ZC_CAI_LU_ZHI[dg];
    },
    verdict: '无冲刑破劫主招美妻，得外来财物，生子荣贵，财产丰厚——此非父母之财乃身外之财，招来产业宜俭不宜奢',
    quote: '时带正马如甲日带巳午时之例无冲刑破劫主招美妻得外来财物生子荣贵财产丰厚',
  },
  // 3. 禄马同乡：壬午癸巳日（语料「不専以财论」——财官同宫兼取官贵）
  {
    grid: '禄马同乡',
    test: (ps) => {
      const day = ps[2];
      return !!day && (day.gan + day.zhi === '壬午' || day.gan + day.zhi === '癸巳');
    },
    verdict: '壬午癸巳二日禄马同乡，不专以财论——财官同宫，兼取官贵',
    quote: '惟壬午癸巳二日禄马同乡不専以财论',
  },
  // 4. 财临库墓：辛未日（辛以卯中乙木为财库于未）+天干透土印借印生身
  {
    grid: '财临库墓',
    test: (ps, dg) => {
      const day = ps[2];
      if (dg === '辛' && day?.zhi === '未') return ganOf(ps, '戊') || ganOf(ps, '己');
      return false;
    },
    verdict: '纳粟奏名，财库居生旺之地——主一生财帛丰厚，因财致官；身弱须透土借印生身变弱为强',
    quote: '经云纳粟奏名财库居生旺之地…辛未日生是临财库…若得四柱天干透土借印生身变弱为强',
  },
  // 6. 天元坐财：日柱枚举（庚辰辛卯甲午乙未甲辰丙戌丁丑）+禄马同乡另判
  {
    grid: '天元坐财',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const gz = day.gan + day.zhi;
      if (gz === '壬午' || gz === '癸巳') return false; // 禄马同乡已先判
      return TIAN_YUAN_CAI_DAYS.includes(gz);
    },
    verdict: '庚辰辛卯日春生甲乙木为财，喜戊己印生身、壬癸食生财，忌庚辛金劫夺，切不可岁逢官煞（春月金弱不能胜任）；甲午乙未夏生巳土财、甲辰夏生戊土财、丙戌丁丑秋生辛金财，喜忌俱同',
    quote: '天元坐财如庚辰辛卯日春生甲乙木为财喜戊巳印生身壬癸食生财忌庚辛金刼夺',
  },
  // 5. 财旺生官：财旺（月支财库/财禄地）+四柱不见官（见官则财官格）+无伤食
  {
    grid: '财旺生官',
    test: (ps, dg, mz) => {
      const guan = ZC_GUAN[dg];
      const shang = ps.filter(p => p.gan === dg).length; // placeholder
      if (ganOf(ps, guan)) return false;
      // 伤食损克则不能生官：伤官=食神之异性——用七煞代伤食?语料「柱有伤食虽财厚亦不能生官」——食神/伤官
      const shiGan: Record<string, string> = { '甲': '丙', '乙': '丁', '丙': '戊', '丁': '己', '戊': '庚', '己': '辛', '庚': '壬', '辛': '癸', '壬': '甲', '癸': '乙' };
      const shangGan: Record<string, string> = { '甲': '丁', '乙': '丙', '丙': '己', '丁': '戊', '戊': '辛', '己': '庚', '庚': '癸', '辛': '壬', '壬': '乙', '癸': '甲' };
      if (ganOf(ps, shiGan[dg]) || ganOf(ps, shangGan[dg])) return false;
      // 财旺：月支为财之禄地或财库（辰戌丑未土干日主?按日主五行判财支）
      const wuXing: Record<string, string> = { '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水' };
      const caiWuXing = wuXing[dg] === '木' ? '土' : wuXing[dg] === '土' ? '水' : wuXing[dg] === '水' ? '火' : wuXing[dg] === '火' ? '金' : '木';
      const caiZhiSet: Record<string, string[]> = {
        '土': ['辰', '戌', '丑', '未', '巳', '午'], '水': ['亥', '子', '辰'], '火': ['巳', '午', '未'],
        '金': ['申', '酉', '戌', '丑'], '木': ['寅', '卯', '未', '辰'],
      };
      if (!(caiZhiSet[caiWuXing] ?? []).includes(mz)) return false;
      return true;
    },
    verdict: '富而且贵，定因财旺生官——财有生官之理，既取财为用不要见官，见官则为财官格；柱有伤食虽财厚亦不能生官；如戊己以亥子壬癸为财、寅卯甲乙为官，生壬子癸亥月不见甲乙寅卯是也',
    quote: '继善篇云富而且贵定因财旺生官…若月令财无损克亦主登科透庚辛则不能生不以此格论',
  },
];

/** 支集合判定辅助 */
function zcStrongZhiSet(set: string[]): (z: string) => boolean {
  return (z: string) => set.includes(z);
}

/**
 * B1841 论正财主纲：assessZhengCai(pillars, dayGan, monthZhi)
 * 判定序：小格 6 条（ZC_RULES first-match）→ 主纲 8 线 → fallback。
 */
export function assessZhengCai(ps: PillarLite[], dayGan: string, monthZhi: string): ZhengCaiHit | null {
  if (!dayGan || ps.length < 3) return null;
  const cai = ZC_CAI[dayGan];
  if (!cai) return null;

  // 一、小格先行（语料序）
  for (const rule of ZC_RULES) {
    try {
      if (rule.test(ps, dayGan, monthZhi)) {
        return { grid: rule.grid, verdict: rule.verdict, quote: rule.quote };
      }
    } catch {
      /* 单格异常不阻断主纲 */
    }
  }

  const caiCount = ps.filter(p => p.gan === cai).length;
  const caiPian = Object.entries(ZC_CAI).find(([, v]) => v === cai);
  void caiPian;
  const pianGan: Record<string, string> = { '甲': '戊', '乙': '己', '丙': '庚', '丁': '辛', '戊': '壬', '己': '癸', '庚': '甲', '辛': '乙', '壬': '丙', '癸': '丁' };
  const caiAnyCount = caiCount + ps.filter(p => p.gan === pianGan[dayGan]).length;
  const caiInZhi = zhiOf(ps, ZC_CAI_LU_ZHI[dayGan]);
  const hasYin = ganOf(ps, ZC_YIN[dayGan]);
  const hasXiao = ganOf(ps, ZC_XIAO[dayGan]);
  const hasBi = ps.filter((p, i) => i !== 2 && p.gan === ZC_BI[dayGan]).length > 0;
  const hasJie = ps.filter((p, i) => i !== 2 && p.gan === ZC_JIE[dayGan]).length > 0;
  const hasShi = ganOf(ps, ZC_SHI[dayGan]);
  const hasSha = ganOf(ps, ZC_SHA[dayGan]);
  const hasGuan = ganOf(ps, ZC_GUAN[dayGan]);
  const strong = zcStrong(ps, dayGan, monthZhi);
  const caiShown = caiCount > 0;
  const caiDuo = caiCount >= 3 || (caiCount >= 2 && caiInZhi);

  // 二、主纲线（语料总纲语义序）
  // 1. 财多身弱柱无印助→富屋贫人
  if ((caiDuo || caiAnyCount >= 2) && !strong && !hasYin && !hasXiao) {
    return {
      grid: '*',
      verdict: '财多身弱柱无印助，反为富屋贫人——虽妻财丰厚但能目视终不得用；如行官乡财旺之地见财盗气官克身，不惟不发禄且祸患百出',
      quote: '若财多身弱柱无印助…财多身弱反为富屋贫人珞琭云大叚天元羸弱官吉不及以为荣',
    };
  }
  // 2. 月令得财局身衰逢印→当作富论（先财后印反成其福）
  if ((caiDuo || caiAnyCount >= 2) && !strong && hasYin) {
    return {
      grid: '*',
      verdict: '月令得财局身衰逢印资助，当作富论——先财后印反成其福',
      quote: '若月令得财局身衰逄印资助当作富论…先财后印反成其福先印后财反成其辱',
    };
  }
  // 3. 财透遇比劫→露则浮荡被分夺
  if (caiShown && (hasBi || hasJie)) {
    return {
      grid: '*',
      verdict: '用财不宜明露，柱见比劫则争夺——财宜藏藏则丰厚，露则浮荡；一生名利被分张，运行比劫妻妾多危',
      quote: '用财不宜明露柱见比刼…赋云财宜藏藏则丰厚露则浮荡是也',
    };
  }
  // 4. 财格喜官星显露+食生印助+日主健旺→富贵双全
  if (caiShown && hasGuan && strong && (hasShi || hasYin) && !ganOf(ps, ZC_SHANG[dayGan])) {
    return {
      grid: '*',
      verdict: '财格喜见官星显露，别无伤损，更食生印助、日主健旺——富贵双全',
      quote: '凡财格喜见官星显露别无伤损或更食生印助日主徤旺富贵双全',
    };
  }
  // 5. 逢财防煞：干支见煞亦能享用（身旺时）；身弱逢煞则十有九贫
  if (caiShown && hasSha) {
    if (strong) {
      return {
        grid: '*',
        verdict: '干支见煞亦能享用，即逢财防煞之义——身旺胜任，煞化为权',
        quote: '如干支见煞亦能享用即逄财防煞之义…【谓身弱逄则不宜见煞旺则不忌】',
      };
    }
    return {
      grid: '*',
      verdict: '身弱逄财又见煞，十有九贫——财党煞生不能为福，遇发财处必成灾祸',
      quote: '逄财忌煞而有煞十有九贫【谓身弱逄则不宜见煞旺则不忌】',
    };
  }
  // 6. 身旺财多→财不畏多，多则暗生官
  if (strong && caiShown) {
    return {
      grid: '*',
      verdict: '财不畏多，多则暗生官——须得身旺方能胜任；身旺财多化作官，富贵荣显',
      quote: '葢财不畏多多则暗生官也须得身旺方能胜任…身旺财多化作官',
    };
  }
  // 7. 月支有财官干头不露→自足为福；支无干露→虚诈无实
  if (!caiShown && monthZhi === ZC_CAI_LU_ZHI[dayGan]) {
    return {
      grid: '*',
      verdict: '月支有财而干头不露，自足为福——若地支无财而干头明露乃虚诈无实之命，纵行旺运亦不济事',
      quote: '若月支有财官干头不露自足为福若地支无财官干头明露乃虚诈无实之命',
    };
  }
  // 8. 得时/得位/有成：支坐财（财五行支集）——月=得时为上、日=得位、时=有成
  const caiZhiSet8: Record<string, string[]> = {
    '甲': ['辰', '戌', '丑', '未', '巳', '午'], '乙': ['辰', '戌', '丑', '未', '巳', '午'],
    '丙': ['申', '酉', '戌', '丑'], '丁': ['申', '酉', '戌', '丑'],
    '戊': ['亥', '子', '辰'], '己': ['亥', '子', '辰'],
    '庚': ['寅', '卯', '未', '辰'], '辛': ['寅', '卯', '未', '辰'],
    '壬': ['巳', '午', '未'], '癸': ['巳', '午', '未'],
  };
  const inCaiSet = (z?: string) => !!z && (caiZhiSet8[dayGan] ?? []).includes(z);
  const mzCai = inCaiSet(monthZhi);
  const dzCai = inCaiSet(ps[2]?.zhi);
  const szCai = inCaiSet(ps[3]?.zhi);
  if (mzCai || dzCai || szCai) {
    const where = mzCai ? '得时为上' : dzCai ? '得位次之' : '有成又次之';
    return {
      grid: '*',
      verdict: `日主坐财${where}——兼得一二尤妙；财命相当人必耐一世安然身康健`,
      quote: '月地支坐财官谓之得时日地支坐财官谓之得位时地支坐财官谓之有成得时为上得位次之有成又次之兼得一二尤妙',
    };
  }
  // fallback：总纲喜忌
  return {
    grid: '*',
    verdict: '正财喜身旺印绶食神，逄财防官、以食为引；忌身弱比肩羊刃空绝冲合——正财之格主人诚实行事俭约赋性聪明',
    quote: '论正财【喜身旺印绶食神逄财防官以食为引】【忌身弱比肩羊刃空絶冲合】…正财之格主人诚实行事俭约赋性聪明',
  };
}
