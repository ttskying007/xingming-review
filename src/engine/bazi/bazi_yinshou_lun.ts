// ===================================================================
// B1845（三百九十九）《三命通会·论印绶》实装
// 语料：docs/gj/txt/sanming_tonghui.txt L1702~L1715。
// 判定链：小格 8 条（阳刃化印/时逢生印/胞胎逢印绶/弃印就财/
// 鬼化为印既济/印多清孤/有官有印/年印不济）→ 主纲 7 线 →
// fallback 性情总纲。逐干喜忌表落表（渊源论）。
// 语证红线：判定语均含语料原文括注；简化实现处诚实标注。
// ===================================================================
import type { PillarLite } from './bazi_wuxing_shidi';

export interface YinShouHit {
  /** 命中小格名；主纲命中为 '*' */
  grid: string;
  verdict: string;
  /** 语料原文（压缩空白） */
  quote: string;
}

interface YinShouRule {
  grid: string;
  test: (ps: PillarLite[], dayGan: string, monthZhi: string) => boolean;
  verdict: string;
  quote: string;
}

const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

// ── 映射表 ─────────────────────────────────────────────
/** 正印干（异性生我） */
const YS_ZHENG: Record<string, string> = {
  '甲': '癸', '乙': '壬', '丙': '乙', '丁': '甲', '戊': '丁',
  '己': '丙', '庚': '己', '辛': '戊', '壬': '辛', '癸': '庚',
};
/** 偏印干（同性生我） */
const YS_PIAN: Record<string, string> = {
  '甲': '壬', '乙': '癸', '丙': '甲', '丁': '乙', '戊': '丙',
  '己': '丁', '庚': '戊', '辛': '己', '壬': '庚', '癸': '辛',
};
/** 正印月支（渊源论逐干表：甲日子月/丙丁寅卯…） */
const YS_ZHENG_MONTH: Record<string, string[]> = {
  '甲': ['子'], '乙': ['亥'], '丙': ['卯'], '丁': ['寅'],
  '戊': ['午'], '己': ['巳'], '庚': ['午'], '辛': ['巳'],
  '壬': ['酉'], '癸': ['申'],
};
/** 偏印月支 */
const YS_PIAN_MONTH: Record<string, string[]> = {
  '甲': ['亥'], '乙': ['子'], '丙': ['寅'], '丁': ['卯'],
  '戊': ['巳'], '己': ['午'], '庚': ['巳'], '辛': ['午'],
  '壬': ['申'], '癸': ['酉'],
};
/** 印五行支集（生我五行所属支：正偏印月支+禄位法补全） */
const YS_ZHI: Record<string, string[]> = {
  '甲': ['亥', '子'], '乙': ['亥', '子'], '丙': ['寅', '卯'], '丁': ['寅', '卯'],
  '戊': ['巳', '午'], '己': ['巳', '午'], '庚': ['巳', '午'], '辛': ['巳', '午'],
  '壬': ['申', '酉'], '癸': ['申', '酉'],
};
const YS_GUAN: Record<string, string> = {
  '甲': '辛', '乙': '庚', '丙': '癸', '丁': '壬', '戊': '乙',
  '己': '甲', '庚': '丁', '辛': '丙', '壬': '己', '癸': '戊',
};
const YS_SHA: Record<string, string> = {
  '甲': '庚', '乙': '辛', '丙': '壬', '丁': '癸', '戊': '甲',
  '己': '乙', '庚': '丙', '辛': '丁', '壬': '戊', '癸': '己',
};
const YS_CAI: Record<string, string[]> = {
  '甲': ['戊', '己'], '乙': ['戊', '己'], '丙': ['庚', '辛'], '丁': ['庚', '辛'],
  '戊': ['壬', '癸'], '己': ['壬', '癸'], '庚': ['甲', '乙'], '辛': ['甲', '乙'],
  '壬': ['丙', '丁'], '癸': ['丙', '丁'],
};
const YS_SHI: Record<string, string[]> = {
  '甲': ['丙', '丁'], '乙': ['丙', '丁'], '丙': ['戊', '己'], '丁': ['戊', '己'],
  '戊': ['庚', '辛'], '己': ['庚', '辛'], '庚': ['壬', '癸'], '辛': ['壬', '癸'],
  '壬': ['甲', '乙'], '癸': ['甲', '乙'],
};
const YS_BI: Record<string, string> = {
  '甲': '甲', '乙': '乙', '丙': '丙', '丁': '丁', '戊': '戊',
  '己': '己', '庚': '庚', '辛': '辛', '壬': '壬', '癸': '癸',
};
const YS_JIE: Record<string, string> = {
  '甲': '乙', '乙': '甲', '丙': '丁', '丁': '丙', '戊': '己',
  '己': '戊', '庚': '辛', '辛': '庚', '壬': '癸', '癸': '壬',
};
/** 干→五行 */
const GAN_WUXING: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};
/** 五行相生：A 生 B */
const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };

const ganOf = (ps: PillarLite[], g: string): boolean => ps.some(p => p.gan === g);
const countGan = (ps: PillarLite[], g: string): number => ps.filter(p => p.gan === g).length;

/** 印绶透出数（正+偏） */
function ysCount(ps: PillarLite[], dayGan: string): number {
  const z = YS_ZHENG[dayGan], p = YS_PIAN[dayGan];
  return ps.filter(q => q.gan === z || q.gan === p).length;
}

// ── 小格条件条（first-match 语序）──────────────────────
export const YS_RULES: YinShouRule[] = [
  // 0. 鬼化为印（既济固定柱，特定先于泛位格）（既济单例）：乙丑/癸未/丙子/乙未 固定四柱组合
  {
    grid: '鬼化为印',
    test: (ps) => {
      const T = ['乙丑', '癸未', '丙子', '乙未'];
      return T.every((gz, i) => ps[i] && ps[i].gan + ps[i].zhi === gz);
    },
    verdict: '既济鬼化为印绶，天下登科第一人——丙临子位坐官，年月时一丑二未土为伤官鬼能销印，柱有二乙二未木库结局，运逆行鬼为化克故主大显',
    quote: '经云既济鬼化为印绶天下登科第一人如乙丑癸未丙子乙未丙临子位坐官…运逆行至于印绶鬼为化尅故主大显',
  },
  // 1. 阳刃化印：戊日午月+嵗时火多（丁/丙透或午多）→化印不以刃论;大忌水财
  {
    grid: '阳刃化印',
    test: (ps, dg, mz) => {
      if (dg !== '戊' || mz !== '午') return false;
      const fireGans = countGan(ps, '丁') + countGan(ps, '丙');
      const wuCount = ps.filter(p => p.zhi === '午').length;
      return fireGans >= 1 && wuCount >= 2; // 时嵗火多（午重现+火透）
    },
    verdict: '戊日午月勿作刃看，时嵗火多却为印绶——午中己土为刃，有丁火生助同嵗时之火化作印绶，不以刃论；大忌水财克火，变刃发福尤重；喜戊字比肩多，遇财分夺疏通不坏印故大贵',
    quote: '经云戊日午月勿作刃看时嵗火多却为印绶是戊以午中巳土为刃有丁火生助同嵗时之火化作印绶不以刃论大忌水财尅制火神…故大贵',
  },
  // 2. 时逢生印：时干透正印（甲日子时式）+年月有官（辛官生印）
  {
    grid: '时逢生印',
    test: (ps, dg) => ps[3]?.gan === YS_ZHENG[dg] && (ganOf(ps, YS_GUAN[dg])),
    verdict: '时逢生印，取印资助日主，其人足智多谋、安享食禄；年月见官生印，运行西北官印乃为贵命；若柱逢财星土重、更有冲破，运历官印衰绝之地百事无成',
    quote: '时逢生印如甲日子时取子中癸水为印资助日主其人足智多谋安享食禄年月上要见辛官生印运行西北官印乃为贵命',
  },
  // 3. 胞胎逢印绶：日时柱 ∈ {庚寅,辛卯,丙申,乙酉}+月令印地→禄享千钟
  {
    grid: '胞胎逢印绶',
    test: (ps, dg, mz) => {
      const BAO = ['庚寅', '辛卯', '丙申', '乙酉'];
      const day = ps[2], hour = ps[3];
      if (!day || !hour) return false;
      const inBao = (p: PillarLite) => BAO.includes(p.gan + p.zhi);
      if (!(inBao(day) || inBao(hour))) return false;
      return [...(YS_ZHENG_MONTH[dg] ?? []), ...(YS_PIAN_MONTH[dg] ?? [])].includes(mz);
    },
    verdict: '胞胎逢印绶，禄享千钟——时日胞胎格，月通印绶，逢煞官印运助，职位列三公',
    quote: '经云胞胎逢印绶禄享千钟如庚寅辛卯丙申乙酉等日时月令逢印绶之地主贵经云时日胞胎格月通印绶逢煞官印运助职位列三公',
  },
  // 4. 弃印就财（偏印版）：偏印月令+年时见财+身旺→舍轻用重自创别业
  {
    grid: '弃印就财',
    test: (ps, dg, mz) => {
      if (!(YS_PIAN_MONTH[dg] ?? []).includes(mz)) return false;
      const caiGans = YS_CAI[dg] ?? [];
      const ymCai = caiGans.includes(ps[0]?.gan ?? '') || caiGans.includes(ps[1]?.gan ?? '');
      const hourCai = caiGans.includes(ps[3]?.gan ?? '');
      if (!(ymCai || hourCai)) return false;
      // 身旺粗判：印比劫透 ≥2（排日柱自比）
      const peers = ps.filter((q, i) => i !== 2 && (q.gan === YS_BI[dg] || q.gan === YS_JIE[dg])).length;
      return peers + ysCount(ps, dg) >= 2;
    },
    verdict: '弃印就财舍轻用重——偏印月令年时见财无妨：坐长生之地年时得财，身旺喜见财地，必主弃祖基而自创别业立身（正印居月令者决不可见财）',
    quote: '弃印就财经云弃印就财明偏正印绶忌财此理甚明正印居月令者决不可见财若居年时月令见财只用财格…偏印月令年时见财无妨为弃印就财舍轻用重…必主弃祖基而自创别业立身',
  },
  // 6. 印多清孤：印绶透 ≥3 →清孤少子
  {
    grid: '印多清孤',
    test: (ps, dg) => ysCount(ps, dg) >= 3,
    verdict: '印绶多者清孤——旧集云印多则清孤不免；但主少子或无子',
    quote: '印绶多者清孤旧集云印多则清孤不免是也…但主少子或无子',
  },
  // 7. 有官有印：正印透+官星透→官印相生成厚福
  {
    grid: '有官有印',
    test: (ps, dg) => ysCount(ps, dg) >= 1 && ganOf(ps, YS_GUAN[dg]),
    verdict: '印赖官生——有官无印即非真官，有印有官方成厚福；喜官星以官能生印，为官多为正官掌印信',
    quote: '喜官星以官能生印经云印赖官生又云有官无印即非真官有印有官方成厚福是也',
  },
  // 8. 年印不济事：仅年干透印、月日时无印无官→须归禄月日时方可取用
  {
    grid: '年印不济',
    test: (ps, dg) => {
      const z = YS_ZHENG[dg], p = YS_PIAN[dg];
      const yearYin = ps[0]?.gan === z || ps[0]?.gan === p;
      const restYin = ps.slice(1).some(q => q.gan === z || q.gan === p);
      return yearYin && !restYin && !ganOf(ps, YS_GUAN[dg]);
    },
    verdict: '年干露印而月日时无，亦不济事——印绶月最要日时次之，年干虽重须归禄月日时方可取用',
    quote: '月最要日时次之年干虽重须归禄月日时方可取用若年露印月日时无亦不济事',
  },
];

/**
 * B1845 论印绶主纲：assessYinShou(pillars, dayGan, monthZhi)
 * 判定序：小格 8 条（YS_RULES first-match）→ 主纲 7 线 → fallback。
 */
export function assessYinShou(ps: PillarLite[], dayGan: string, monthZhi: string): YinShouHit | null {
  if (!dayGan || ps.length < 3) return null;
  if (!YS_ZHENG[dayGan]) return null;
  const mzIsYin = [...(YS_ZHENG_MONTH[dayGan] ?? []), ...(YS_PIAN_MONTH[dayGan] ?? [])].includes(monthZhi)
    || (YS_ZHI[dayGan] ?? []).includes(monthZhi);
  const ysN = ysCount(ps, dayGan);
  const anyYin = ysN > 0 || mzIsYin;
  if (!anyYin) return null; // 非印绶语境不判

  // 一、小格先行
  for (const rule of YS_RULES) {
    try {
      if (rule.test(ps, dayGan, monthZhi)) {
        return { grid: rule.grid, verdict: rule.verdict, quote: rule.quote };
      }
    } catch {
      /* 单格异常不阻断主纲 */
    }
  }

  const hasGuan = ganOf(ps, YS_GUAN[dayGan]);
  const hasSha = ganOf(ps, YS_SHA[dayGan]);
  const caiGans = YS_CAI[dayGan] ?? [];
  const caiCount = caiGans.reduce((n, g) => n + countGan(ps, g), 0);
  const shiGans = YS_SHI[dayGan] ?? [];
  const shiCount = shiGans.reduce((n, g) => n + countGan(ps, g), 0);
  const strong = ysN >= 2 || ps.filter((q, i) => i !== 2 && (q.gan === YS_BI[dayGan] || q.gan === YS_JIE[dayGan])).length >= 2;

  // 二、主纲线（语序：特定→泛化）
  // 1. 财星破印：印透/印令+财透（尤其正印月令见财）→印绶被伤荣华不久
  if (caiCount > 0) {
    if (mzIsYin && (YS_ZHENG_MONTH[dayGan] ?? []).includes(monthZhi)) {
      return {
        grid: '*',
        verdict: '正印居月令决不可见财——财能破印，印绶被伤倘若荣华不久；印绶生月嵗时忌见财星，运入财乡却宜退身避位',
        quote: '忌财星以财能破印经云月生日干无天财乃印绶之名乂云印绶被伤倘若荣华不久…印绶生月嵗时忌见财星运入财乡却宜退身避位',
      };
    }
    return {
      grid: '*',
      verdict: '忌财星以财能破印——印绶被伤倘若荣华不久；运入财乡宜退身避位，嵗运同论',
      quote: '忌财星以财能破印…印绶被伤倘若荣华不久…印绶生月嵗时忌见财星运入财乡却宜退身避位是也嵗运同论',
    };
  }
  // 2. 食伤生财破印：食伤透（无财）→忌食伤生财破印链
  if (shiCount > 0 && !hasGuan && !hasSha) {
    return {
      grid: '*',
      verdict: '忌食伤生财破印——食神损印，印绶逢损伤则生气被泄',
      quote: '忌丙丁食伤生财破印',
    };
  }
  // 3. 七煞喜忌：印透+煞透（煞生印）→贵;煞多（≥2）伤身
  if (ysN >= 1 && hasSha) {
    const shaCount = countGan(ps, YS_SHA[dayGan]);
    if (shaCount >= 2) {
      return {
        grid: '*',
        verdict: '印绶喜七煞但煞不可太多——多则伤身；原有七煞行财运或印绶死绝临墓地皆凶',
        quote: '凡印绶喜七煞但煞不可太多多则伤身原有七煞行财运或印绶死絶或临墓地皆防…煞能生印畏行财乡破印助鬼决主不祥',
      };
    }
    return {
      grid: '*',
      verdict: '印绶喜七煞——煞能生印，原无七煞行运遇之则发；逢煞官印运助主贵',
      quote: '凡印绶喜七煞…原无七煞行运遇之则发…月通印绶逢煞官印运助职位列三公',
    };
  }
  // 4. 印赖官生（无官无煞的官线并入小格 7，此处收印多无官）
  if (ysN >= 2 && !hasGuan && !hasSha) {
    return {
      grid: '*',
      verdict: '有印无官福亦高——多能少病谋须大；上下最宜逢鬼旺（官煞），中间更忌与财交',
      quote: '多能少病谋须大有印无官福亦髙上下最宜逢鬼旺中间更忌与财交运临死絶身无托即入黄泉不可逃',
    };
  }
  // 5. 身弱喜（印绶喜身弱反常格）：印令+无比劫身旺→平和受现成之福
  if (mzIsYin && !strong) {
    return {
      grid: '*',
      verdict: '凡格喜身旺惟印绶喜身弱——譬人生得物相助相养受现成之福；元局带财伤印运行比劫身旺亦能发福，无则不宜',
      quote: '凡格喜身旺惟印绶喜身弱若元局带财伤印运行比刼身旺亦能发福无则不宜',
    };
  }
  // 6. 无官煞财神又行身旺→平常
  if (!hasGuan && !hasSha && caiCount === 0 && strong) {
    return {
      grid: '*',
      verdict: '无官煞财神又行身旺主平常——印绶不逢损伤多受父母倚防资财见成安享',
      quote: '如无官煞财神又行身旺主平常…印绶不逢损伤多受父母倚防资财见成安享富贵',
    };
  }
  // fallback：性情总纲（聪明慈惠迟讷丰厚少病吝财）
  return {
    grid: '*',
    verdict: '此格主聪明多智慧、性慈惠语善良、迟讷体貌丰厚、能饮食平生少病不逢凶横但吝财；为官多为正官掌印信——乃我气之源为生气为父母',
    quote: '此格主聪明多智慧性慈恵语善良迟讷体貎丰厚能饮食平生少病不逢凶横但吝财耳为官多为正官…乃我气之源为生气为父母',
  };
}
