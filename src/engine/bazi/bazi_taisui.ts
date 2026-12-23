/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 太岁规则引擎（基于《三命通会》）
 *
 * 核心规则：
 *   1. 岁运并临：流年干支 == 大运干支 → 放大效应（吉更吉，凶更凶）
 *   2. 日犯岁君：日干克流年天干 → 灾殃必重（五行有救/四柱有情可解）
 *   3. 岁伤日干：流年天干克日干 → 有祸必轻
 *   4. 返吟：流年与日柱天克地冲 → 不利六亲
 *   5. 伏吟：流年与日柱天同地同 → 不利六亲
 *   6. 晦气合：日干合太岁干 → 晦气
 *   7. 原有官行官运：原局有官 + 行官运 → 升迁
 *   8. 运至长生：大运地支为日主长生 → 创建作新
 *   9. 运至临官帝旺：大运地支为临官 / 帝旺 → 兴盛
 *  10. 运至衰病：大运地支为衰 / 病 → 退败
 *  11. 运至死绝：大运地支为死 / 绝 → 凶
 */

import {
  type BaziChart,
  type PillarData,
  getTenGod,
  getTwelveChangsheng,
} from "./bazi_engine.ts";
import { FIVE_ELEMENTS, YIN_YANG } from "./ganzhi.ts";
import {
  TIANGAN,
  BRANCHES as DIZHI,
  CLASH_MAP,
  LIU_HE,
  LIU_HAI,
  LIU_PO,
  SANXING_GROUPS,
  ZIXING_BRANCHES,
} from "../constants.ts";

// ============================================================
// 一、类型声明
// ============================================================

/** 单条太岁规则 */
export interface TaisuiRule {
  name: string;
  condition: string;
  effect: '吉' | '凶' | '中';
  severity: number;   // -20 ~ +20
  description: string;
  source: string;
}

/** 太岁分析结果 */
export interface TaisuiResult {
  rules: TaisuiRule[];
  totalEffect: number;
  summary: string;
}

/** 大运十二长生阶段断语结果 */
export interface DayunChangshengResult {
  stage: string;         // 十二长生阶段名
  reading: string;       // 断语
  effect: number;        // 阶段效应分 -10 ~ +10
  description: string;   // 详细描述
}

// ============================================================
// 二、基础数据表
// ============================================================

/** 五行相克：a 克 b */
const KE_MAP: Record<string, string> = {
  '金': '木', '木': '土', '土': '水', '水': '火', '火': '金',
};

/** 天干五合 */
const TIANGAN_HE: Record<string, string> = {
  '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
  '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
};

/** 十二长生阶段断语（《三命通会》） */
const CHANGSHENG_READINGS: Record<string, string> = {
  '长生': '主有创建作新之事，万物萌发之象',
  '沐浴': '主桃花、变动、不稳定',
  '冠带': '主学业有成，名声渐起',
  '临官': '主兴盛快乐，发福进财',
  '帝旺': '主鼎盛至极，需防物极必反',
  '衰': '主气势渐退，宜守不宜攻',
  '病': '主多退败、破财、疾病',
  '死': '主骨肉死丧，百事蹇塞',
  '墓': '主收藏积蓄，宜静待时',
  '绝': '主至暗时刻，需耐心等待',
  '胎': '主新机遇孕育，否极泰来',
  '养': '主修养蓄力，准备出发',
};

/** 十二长生阶段效应分 */
const CHANGSHENG_EFFECT: Record<string, number> = {
  '长生': 6, '沐浴': 2, '冠带': 5, '临官': 8, '帝旺': 10,
  '衰': -3, '病': -5, '死': -8, '墓': -4, '绝': -10, '胎': 3, '养': 2,
};

// ============================================================
// 三、辅助函数
// ============================================================

function getElement(char: string): string {
  return FIVE_ELEMENTS[char as keyof typeof FIVE_ELEMENTS] || '';
}

/** a 克 b ? */
function overcomes(a: string, b: string): boolean {
  return KE_MAP[a] === b;
}

/**
 * 获取十神列表（四柱天干对日主的十神）
 */
function getAllShishen(dayGan: string, chart: BaziChart): string[] {
  const gods: string[] = [];
  const gans = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  for (const g of gans) {
    if (g !== dayGan) {
      gods.push(getTenGod(dayGan, g));
    }
  }
  return gods;
}

// ============================================================
// 四、11条核心太岁规则
// ============================================================

/**
 * 规则1：岁运并临
 * 流年干支 == 大运干支 → 放大效应（吉更吉，凶更凶）
 *
 * B314 语料校勘（《三命通会·论太岁》sanming_tonghui.txt L360 +
 * 《命理探源》mingli_tanyuan.txt L585 双源）：
 *   「如甲子流年又是甲子运谓之岁运并临，独羊刃七煞为凶，财官印绶亦吉。
 *     经云岁运并临灾殃立至，此指羊刃言也。」
 * 即并临本身不定吉凶，关键在并临柱十神性质：七煞/羊刃并临则凶，
 * 财官印绶并临反吉。本规则按流年干对日主十神给出方向性 severity（羊刃
 * 以流年支为日主帝旺位判），翻倍放大仍由主函数统一处理。
 */

// ============================================================
// B3272 限运域四规则（五行精纪卷卅四：太岁入宅/宅神冲破/岁刑大运/丧吊临命）
// ============================================================

const DIZHI12_B3272 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/**
 * B3272 规则12：太岁入宅（三命钤 @184960-185110）
 * 原文：「阴阳二命，并命前五辰为宅，若遇太岁临之，主其年多灾，或因官事失财物，
 *        凡所施为，皆当蹇踬，若有福神救之，其灾则轻。假令甲子生人，以命前五辰己巳为宅，
 *        若遇己巳即为太岁入宅，余准此。」
 * 判据：流年支==年支前五辰（宅位）。
 */
function ruleTaisuiRuZhai(yearZhi: string, liunianZhi: string, liunianGZ: string): TaisuiRule | null {
  const yi = DIZHI12_B3272.indexOf(yearZhi);
  if (yi === -1) return null;
  const zhaiZhi = DIZHI12_B3272[(yi + 5) % 12];
  if (liunianZhi !== zhaiZhi) return null;
  return {
    name: '太岁入宅',
    condition: `流年${liunianGZ}地支临命前五辰${zhaiZhi}宅位`,
    effect: '凶',
    severity: -8,
    description: `太岁入宅：主其年多灾，或因官事失财物，凡所施为皆当蹇踬；若有福神救之，其灾则轻（三命钤）`,
    source: '五行精纪卷卅四引三命钤',
  };
}

/**
 * B3272 规则13：宅神冲破定移居（三命钤 @185145）
 * 原文：「宅神冲破定移居。如戊子见癸巳是宅，太岁冲破，但移动改更。」
 * 判据：流年支冲宅位支（六冲）。
 */
function ruleZhaishenChongPo(yearZhi: string, liunianZhi: string): TaisuiRule | null {
  const yi = DIZHI12_B3272.indexOf(yearZhi);
  if (yi === -1) return null;
  const zhaiZhi = DIZHI12_B3272[(yi + 5) % 12];
  if (CLASH_MAP[zhaiZhi] !== liunianZhi) return null;
  return {
    name: '宅神冲破',
    condition: `流年支${liunianZhi}冲宅位支${zhaiZhi}`,
    effect: '中',
    severity: -3,
    description: `宅神冲破定移居：主移动改更（三命钤）`,
    source: '五行精纪卷卅四引三命钤',
  };
}

/**
 * B3272 规则14：岁刑大运（烛神经 @186524）
 * 原文：「凡太岁刑大运，主破财。太岁压大运，主权握不宁也。」
 * 判据：流年支与大运支成三刑对（含自刑）；「压大运」=岁运并临已由规则1覆盖，不重复。
 */
function ruleSuiXingDayun(liunianZhi: string, dayunZhi: string): TaisuiRule | null {
  if (!dayunZhi || liunianZhi === dayunZhi) return null;
  const isXing = SANXING_GROUPS.some((g) => {
    const members = [g[0], g[1], g[2]];
    return members.includes(liunianZhi) && members.includes(dayunZhi);
  }) || (liunianZhi === dayunZhi && ZIXING_BRANCHES.includes(liunianZhi));
  if (!isXing) return null;
  return {
    name: '岁刑大运',
    condition: `流年支${liunianZhi}刑大运支${dayunZhi}`,
    effect: '凶',
    severity: -7,
    description: `太岁刑大运，主破财（烛神经）`,
    source: '五行精纪卷卅四引烛神经',
  };
}

/**
 * B3272 规则15：丧吊临命（广信集 @188955）
 * 原文：「阴阳二命，并以命前二辰为丧门，后二辰为吊客，若人遇丧吊临命，主其年有孝服
 *        哭泣之事。假令子生人，以寅为丧门，戌为吊客，若太岁在寅戌，主其年有丧服之事也。」
 * 判据：流年支==年支前二辰（丧门）或后二辰（吊客）。
 */
function ruleSangDiaoLinMing(yearZhi: string, liunianZhi: string): TaisuiRule | null {
  const yi = DIZHI12_B3272.indexOf(yearZhi);
  if (yi === -1) return null;
  const sangmen = DIZHI12_B3272[(yi + 2) % 12];
  const diaoke = DIZHI12_B3272[(yi - 2 + 12) % 12];
  if (liunianZhi !== sangmen && liunianZhi !== diaoke) return null;
  const tag = liunianZhi === sangmen ? '丧门' : '吊客';
  return {
    name: '丧吊临命',
    condition: `流年支${liunianZhi}为${tag}临命`,
    effect: '凶',
    severity: -6,
    description: `${tag}临命：主其年有孝服哭泣之事（广信集）`,
    source: '五行精纪卷卅四引广信集',
  };
}

function ruleSuiyunBinglin(
  liunianGZ: string,
  dayunGZ: string,
  dayGan: string,
): TaisuiRule | null {
  if (liunianGZ === dayunGZ) {
    const lnGan = liunianGZ[0] ?? '';
    const lnZhi = liunianGZ[1] ?? '';
    const god = lnGan ? getTenGod(dayGan, lnGan) : '';
    // 羊刃：流年支为日主帝旺位（《三命通会》：「独羊刃七煞为凶」）
    const isYangRen = lnZhi ? getTwelveChangsheng(dayGan, lnZhi) === '帝旺' : false;
    let severity = 0;
    let orientation: string;
    if (god === '七杀' || isYangRen) {
      severity = -14;
      orientation = isYangRen ? '并临柱带日主羊刃' : `并临柱为${god}`;
    } else if (['正官', '七杀'].includes(god) === false && ['正财', '偏财', '正印', '偏印'].includes(god)) {
      severity = 12;
      orientation = `并临柱为${god}`;
    } else {
      severity = 0;
      orientation = `并临柱为${god || '比劫食伤'}，吉凶不定向`;
    }
    return {
      name: '岁运并临',
      condition: `流年${liunianGZ}与大运${dayunGZ}干支完全相同，${orientation}`,
      effect: severity > 0 ? '吉' : severity < 0 ? '凶' : '中',
      severity,
      description: severity < 0
        ? '岁运并临，羊刃七煞并临为凶（经云岁运并临灾殃立至，此指羊刃言也），运势放大效应显著'
        : severity > 0
          ? '岁运并临，财官印绶并临反吉，吉事更吉'
          : '岁运并临，吉事更吉，凶事更凶，运势放大效应显著（并临柱十神不定向）',
      source: '《三命通会·论太岁》：如甲子流年又是甲子运谓之岁运并临，独羊刃七煞为凶，财官印绶亦吉',
    };
  }
  return null;
}

/**
 * 规则2：日犯岁君
 * 日干克流年天干 → 灾殃必重（五行有救/四柱有情可解）
 *
 * B314 语料补充（《三命通会·论太岁》：「大抵日犯岁君在五阳干则重，
 * 在五阴干则轻」）：日主为阳干灾重 -15，阴干灾轻 -8。
 *
 * B424b 语料补全（《命理探源》mingli_tanyuan.txt L585 +《三命通会·论太岁》
 * sanming_tonghui.txt L6152 +《渊海子平》yuanhai_ziping.txt L69 三源互证）：
 *   「若五行有救，四柱有情，其祸较减。如甲木日主，克戊土太岁，四柱原有
 *     庚申金，或大运中亦有金制伏甲木，使之不敢克犯戊土，谓之五行有救。
 *     经云：戊己愁逢甲乙，干头须要庚辛是也。如大运与四柱中有一癸字，与
 *     戊相合，谓之四柱有情。经云：壬以癸妹配戊，凶为吉兆是也。若二字具全，
 *     凶反为吉；有一字者，凶半；二字具无，凶不能解。经云：五行有救，其年
 *     反必为财；四柱无情，故论名为克岁是也。」
 * 实现（由原「未实现，另行登记」补全）：
 *   - 五行有救：四柱/大运天干中有克日干者（制伏日主，令其不敢克犯岁君）
 *   - 四柱有情：四柱/大运天干中有与流年太岁天干相合者（合则和解）
 *   - 二字俱全 → 凶反为吉（effect 吉，severity +8，「其年反必为财」）
 *   - 有一字者 → 凶半（severity ÷2，保留原阳重/阴轻方向）
 *   - 二字俱无 → 原判（阳干 -15 / 阴干 -8），与 B314 行为一致
 */
function ruleRiFanSuiJun(
  dayGan: string,
  liunianGan: string,
  chart?: BaziChart,
  dayunGan?: string,
): TaisuiRule | null {
  const dayEl = getElement(dayGan);
  const lnEl = getElement(liunianGan);
  if (overcomes(dayEl, lnEl)) {
    const isYang = YIN_YANG[dayGan as keyof typeof YIN_YANG] === '阳';
    const baseSeverity = isYang ? -15 : -8;

    // 收集四柱（排除日干本身）与大运天干，用于「五行有救 / 四柱有情」判定
    const otherGans: string[] = [];
    if (chart) {
      for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
        if (p && p.gan && p.gan !== dayGan) otherGans.push(p.gan);
      }
    }
    if (dayunGan) otherGans.push(dayunGan);

    // 五行有救：有他干克日干（制伏日主，护岁君；经云「干头须要庚辛」）
    const hasRescue = otherGans.some((g) => overcomes(getElement(g), dayEl));
    // 四柱有情：有他干与流年太岁天干相合（合则和解；经云「壬以癸妹配戊」）
    const hasAffection = otherGans.some((g) => TIANGAN_HE[liunianGan] === g);

    let effect: '吉' | '凶' = '凶';
    let severity = baseSeverity;
    let rescueNote = '';
    let description: string;
    let source: string;

    if (hasRescue && hasAffection) {
      // 二字俱全 → 凶反为吉（其年反必为财）
      effect = '吉';
      severity = 8;
      rescueNote = '五行有救且有情（二字俱全，凶反为吉）';
      description =
        '日干克太岁（日犯岁君），然四柱/大运五行有救（有干制伏日主）且四柱有情（有干与太岁相合），二字俱全，凶反为吉，其年反必为财，宜顺势进取。';
      source =
        '《命理探源》：若二字具全，凶反为吉……经云：五行有救，其年反必为财；《三命通会·论太岁》《渊海子平》同引';
    } else if (hasRescue || hasAffection) {
      // 有一字者 → 凶半
      severity = Math.round(baseSeverity / 2);
      rescueNote = hasRescue ? '五行有救（一字，凶半）' : '四柱有情（一字，凶半）';
      const rescueText = hasRescue
        ? '五行有救（有干制伏日主）'
        : '四柱有情（有干与太岁相合）';
      description = isYang
        ? `日干克太岁，以下犯上（阳干犯岁灾重），但${rescueText}，凶半，宜谨慎行事`
        : `日干克太岁，以下犯上（阴干犯岁灾轻），但${rescueText}，凶半，宜谨慎行事`;
      source =
        '《命理探源》：有一字者，凶半；《三命通会·论太岁》《渊海子平》同引';
    } else {
      // 二字俱无 → 凶不能解（原判）
      description = isYang
        ? '日干克太岁，以下犯上（阳干犯岁灾重），灾殃必重，宜谨慎行事'
        : '日干克太岁，以下犯上（阴干犯岁灾轻），灾殃必重而较轻，宜谨慎行事';
      source =
        '《三命通会·论太岁》：日犯岁君，灾殃必重；大抵日犯岁君在五阳干则重在五阴干则轻';
    }

    return {
      name: '日犯岁君',
      condition: `日干${dayGan}(${dayEl}${isYang ? '阳' : '阴'}干)克流年天干${liunianGan}(${lnEl})${rescueNote ? '，' + rescueNote : ''}`,
      effect,
      severity,
      description,
      source,
    };
  }
  return null;
}

/**
 * 规则3：岁伤日干
 * 流年天干克日干 → 有祸必轻
 */
function ruleSuiShangRiGan(
  dayGan: string,
  liunianGan: string,
): TaisuiRule | null {
  const dayEl = getElement(dayGan);
  const lnEl = getElement(liunianGan);
  if (overcomes(lnEl, dayEl)) {
    return {
      name: '岁伤日干',
      condition: `流年天干${liunianGan}(${lnEl})克日干${dayGan}(${dayEl})`,
      effect: '凶',
      severity: -6,
      description: '太岁克日干，虽有祸但较日犯岁君为轻，宜顺势而为',
      source: '《三命通会·论太岁》：岁伤日干，有祸必轻',
    };
  }
  return null;
}

/**
 * 规则4：返吟
 * 流年地支冲日支 → 不利六亲；天干亦交克（天克地冲）为加重
 *
 * B314 语料校勘（《珞琭子赋注》luoluzi_fuzhu.txt L81：「冲命一辰曰反吟」
 * ——反吟只要求地支相冲，原实现要求天克地冲过窄，天干交克仅作加重）；
 * 天克地冲另与《三命通会》「征太岁」（如癸巳日逢丁亥流年日干支冲克太岁）
 * 义近，断语一并列明。
 */
function ruleFanYin(
  dayPillar: PillarData,
  liunianGan: string,
  liunianZhi: string,
): TaisuiRule | null {
  const dayGanEl = getElement(dayPillar.gan);
  const lnGanEl = getElement(liunianGan);
  const ganKe = overcomes(lnGanEl, dayGanEl) || overcomes(dayGanEl, lnGanEl);
  const zhiChong = CLASH_MAP[liunianZhi] === dayPillar.zhi;
  if (zhiChong) {
    return {
      name: ganKe ? '返吟（天克地冲）' : '返吟',
      condition: ganKe
        ? `流年${liunianGan}${liunianZhi}与日柱${dayPillar.gan}${dayPillar.zhi}天克地冲`
        : `流年${liunianGan}${liunianZhi}地支冲日支${dayPillar.zhi}`,
      effect: '凶',
      severity: ganKe ? -14 : -9,
      description: ganKe
        ? '流年与日柱天克地冲（反吟加重，近征太岁之义），不利六亲，家宅不安，夫妻反目'
        : '流年地支冲日支为反吟（冲命一辰曰反吟），不利六亲，宜静不宜动',
      source: '《珞琭子赋注》：冲命一辰曰反吟；《三命通会·论太岁》：征太岁日干支冲克太岁',
    };
  }
  return null;
}

/**
 * 规则5：日年相并（真太岁）
 * 流年与日柱天同地同
 *
 * B314 语料校勘（红线：旧判一律凶引用「反吟伏吟哭泣淋淋」系语义错置）。
 * 《三命通会·论太岁》明文：「如甲子日见甲子太岁谓之日年相并，如君子得之
 * 谓之君臣庆会，其年利奏对有面君之喜；若当省士人得之有登荐仕进之象……
 * 若是常俗小人遇之最为不善」——《命理探源》同引（真太岁又名转趾煞，
 * 显官得之君臣庆会之喜，须与大运用神协和乃吉，值刑冲破害则凶，常人主灾讼）。
 * 日柱与流年相同是「真太岁/日年相并」，贵贱吉凶分途，非笼统伏吟凶。
 *
 * B424d 语料补全（贵贱自动化）：《三命通会·论太岁》L360「假如甲子生人又见甲子年
 * 谓之真太岁又名转趾煞，要大运日主与太岁相和相顺其年则吉，若值刑冲破害与太岁
 * 互相战克则凶」；《命理探源》L585「惟必须与大运用神协和乃吉，若值刑冲破害则凶，
 * 常人主灾讼」。太岁干支即日柱干支，故以「大运干支 vs 太岁干支」客观化贵贱：
 * 刑冲破害（天干相克 / 地支冲·刑·害·破）→ 凶（灾重）；相和相顺（天干五合 / 地支六合）
 * → 吉（君臣庆会）；二者皆无 → 中性微凶，保留原文断语。
 * 同柱相和优先于战克：五合对五行必相克（甲己合而木克土之类，合化解克），六合与破/刑
 * 有同对（寅亥破、巳申刑），均以「合」为和解，不再重复计为战克；天干与地支分别判，
 * 任一战克即论凶（合处逢冲之意）。
 * 语料仅给方向未给数值，severity 为工程量化（凶 -12 介于普通返吟 -9 与天克地冲 -14 之间；
 * 吉 +6 取保守正向）。「若生时相和为灾稍轻」属时柱维度，另行登记不引入本轮。
 */
function ruleFuYin(
  dayPillar: PillarData,
  liunianGan: string,
  liunianZhi: string,
  dayunGan: string,
  dayunZhi: string,
): TaisuiRule | null {
  if (liunianGan === dayPillar.gan && liunianZhi === dayPillar.zhi) {
    // 太岁干支即日柱干支（日年相并），以「大运干支 vs 太岁干支」判贵贱（B424d）
    const taiSuiGan = dayPillar.gan;
    const taiSuiZhi = dayPillar.zhi;

    // 地支刑：三刑组（寅巳申/丑戌未/子卯）+ 自刑（辰午酉亥）
    const zhiXingPair = (a: string, b: string): boolean => {
      if (a === b && ZIXING_BRANCHES.includes(a)) return true;
      return SANXING_GROUPS.some((g) => {
        const members = [g[0], g[1], g[2]];
        return a !== b && members.includes(a) && members.includes(b);
      });
    };
    // 地支破：六破对表（无序）
    const zhiPoPair = (a: string, b: string): boolean =>
      LIU_PO.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

    let hasConflict = false;
    let hasHarmony = false;
    if (dayunGan && dayunZhi) {
      const dyGanEl = getElement(dayunGan);
      const tsGanEl = getElement(taiSuiGan);
      // 相和优先于同柱战克：天干五合对五行必相克（合化解克），地支六合与破/刑
      // 有同对（寅亥破、巳申刑），均以「合」为和解，不再重复计为战克；
      // 冲/害与六合无重叠对，天然互斥。天干与地支分别判，任一战克即论凶。
      const ganHe = TIANGAN_HE[dayunGan] === taiSuiGan;
      const zhiHe = LIU_HE[dayunZhi] === taiSuiZhi;
      hasHarmony = ganHe || zhiHe;

      const ganKe =
        !ganHe &&
        (overcomes(dyGanEl, tsGanEl) || overcomes(tsGanEl, dyGanEl));
      const zhiChong = !zhiHe && CLASH_MAP[dayunZhi] === taiSuiZhi;
      const zhiHai = !zhiHe && LIU_HAI[dayunZhi] === taiSuiZhi;
      const zhiPo = !zhiHe && zhiPoPair(dayunZhi, taiSuiZhi);
      const zhiXing = !zhiHe && zhiXingPair(dayunZhi, taiSuiZhi);
      hasConflict = ganKe || zhiChong || zhiHai || zhiPo || zhiXing;
    }

    // 刑冲破害优先（语料「与太岁互相战克则凶」为显式覆盖，合处逢冲仍论凶）
    if (hasConflict) {
      return {
        name: '日年相并（真太岁）',
        condition: `流年${liunianGan}${liunianZhi}与日柱${dayPillar.gan}${dayPillar.zhi}天同地同（日年相并），大运${dayunGan}${dayunZhi}与太岁刑冲破害`,
        effect: '凶',
        severity: -12,
        description: '日年相并为真太岁（转趾煞），大运与太岁互相战克（值刑冲破害）：常人遇之最为不善，主灾讼破耗，须防官非病讼',
        source: '《三命通会·论太岁》：真太岁又名转趾煞……若值刑冲破害与太岁互相战克则凶；《命理探源》：须与大运用神协和乃吉，值刑冲破害则凶，常人主灾讼',
      };
    }
    if (hasHarmony) {
      return {
        name: '日年相并（真太岁）',
        condition: `流年${liunianGan}${liunianZhi}与日柱${dayPillar.gan}${dayPillar.zhi}天同地同（日年相并），大运${dayunGan}${dayunZhi}与太岁相和相顺`,
        effect: '吉',
        severity: 6,
        description: '日年相并为真太岁（转趾煞），大运与太岁相和相顺：显官得之君臣庆会、面君之喜，士人得之登荐仕进',
        source: '《三命通会·论太岁》：如甲子日见甲子太岁谓之日年相并，君子得之谓之君臣庆会……要大运日主与太岁相和相顺其年则吉；《命理探源》：真太岁又名转趾煞，显官得之君臣庆会之喜',
      };
    }
    return {
      name: '日年相并（真太岁）',
      condition: `流年${liunianGan}${liunianZhi}与日柱${dayPillar.gan}${dayPillar.zhi}天同地同（日年相并）`,
      effect: '中',
      severity: -4,
      description: '日年相并为真太岁：君子得之君臣庆会、面君之喜，士人登荐仕进；须与用神和协乃吉，值刑冲破害则凶，常人遇之最为不善，主灾讼（大运与太岁无刑冲破害亦无相和，取中性微凶）',
      source: '《三命通会·论太岁》：如甲子日见甲子太岁谓之日年相并，君子得之谓之君臣庆会……常俗小人遇之最为不善',
    };
  }
  return null;
}

/**
 * 规则6：晦气合
 * 日干合太岁干 → 晦气
 *
 * B424c 语料补全（灾重/灾轻方向）：
 * 《三命通会·论太岁》（docs/gj/txt/sanming_tonghui.txt L363）：
 *   「又要分日干合太岁，如甲日己年之例；太岁合日干，如己日甲年之例；
 *     甲合己灾重，己合甲灾轻；岁位近者灾重，远者灾轻。」
 *   又《渊海子平》（L78）：「日干支合太岁干支曰晦，岁运合岁干亦然。」
 * 判定：以日干阴阳分方向——阳干（甲丙戊庚壬）为「日干合太岁」灾重；
 *       阴干（乙丁己辛癸）为「太岁合日干」灾轻。
 * 注：「岁位近者灾重，远者灾轻」需流年支与日支的辰序距离，属神煞叠加层，
 *     此处不引入（保持规则单一职责），仅在 source 保留原文可追溯。
 */
/**
 * B2187 规则：晦气煞·干支双合（命海全编卷五语证）
 * 语证原文：「八字日忌与流年太岁干支相合，反主不吉，名为晦气煞也，亦主破财凶。」
 * （docs/gj/txt/minghai_quanbian_juan5_ziping.txt，B1291 采录）
 * 口径：日柱干支与流年干支天干五合且地支六合双合方应——「干支相合」全口径；
 * 现有 ruleHuiQiHe 仅覆盖干合，本规则补支合维度并加重（双合=晦气煞正体，灾比单干合重）。
 */
const DIZHI_LIUHE_B2187: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};

function ruleHuiQiShuanghe(
  dayGan: string,
  dayZhi: string,
  liunianGan: string,
  liunianZhi: string,
): TaisuiRule | null {
  if (TIANGAN_HE[dayGan] === liunianGan && DIZHI_LIUHE_B2187[dayZhi] === liunianZhi) {
    return {
      name: '晦气煞（干支双合）',
      condition: `日柱${dayGan}${dayZhi}与流年${liunianGan}${liunianZhi}天干五合且地支六合（干支相合）`,
      effect: '凶',
      severity: -16,
      description: '流年太岁干支与日柱干支双合反主不吉——晦气煞正体，主破财凶，诸事晦滞；灾重于单干合之晦气合',
      source: '《命海全编》卷五子平篇：八字日忌与流年太岁干支相合，反主不吉，名为晦气煞也，亦主破财凶（B2187 实装）',
    };
  }
  return null;
}

function ruleHuiQiHe(
  dayGan: string,
  liunianGan: string,
): TaisuiRule | null {
  if (TIANGAN_HE[dayGan] === liunianGan) {
    const isYang = YIN_YANG[dayGan as keyof typeof YIN_YANG] === '阳';
    // 阳日干合太岁：日干主动就合 → 灾重；阴日干合太岁：太岁来合日干 → 灾轻
    const severity = isYang ? -12 : -5;
    const direction = isYang
      ? '日干合太岁（阳干就合，甲合己之例），灾重'
      : '太岁合日干（阴干受合，己合甲之例），灾轻';
    return {
      name: '晦气合',
      condition: `日干${dayGan}合太岁${liunianGan}（${dayGan}${TIANGAN_HE[dayGan]}合），${direction}`,
      effect: '凶',
      severity,
      description: isYang
        ? `日干${dayGan}与太岁${liunianGan}相合为晦气合（阳干就合，主灾重），主晦气缠身，事多不顺，宜谨慎`
        : `日干${dayGan}与太岁${liunianGan}相合为晦气合（太岁来合，主灾轻），主晦气缠身，事多不顺`,
      source: '《三命通会·论太岁》：日干合太岁为晦气……甲合己灾重，己合甲灾轻',
    };
  }
  return null;
}

/**
 * 规则7：原有官行官运
 * 原局有官星 + 行官运（大运天干为官星）→ 升迁
 */
function ruleYuanYouGuanXingGuanYun(
  dayGan: string,
  dayunGan: string,
  natalShishen: string[],
): TaisuiRule | null {
  const hasGuan = natalShishen.includes('正官') || natalShishen.includes('七杀');
  const dayunGod = getTenGod(dayGan, dayunGan);
  const dayunIsGuan = dayunGod === '正官' || dayunGod === '七杀';
  if (hasGuan && dayunIsGuan) {
    return {
      name: '原有官行官运',
      condition: `原局有官杀星，大运${dayunGan}又为${dayunGod}`,
      effect: '吉',
      severity: 12,
      description: '原局有官，大运又行官运，主升迁晋职，名利双收',
      source: '《三命通会·论大运》：原有官行官运，主升迁',
    };
  }
  return null;
}

/**
 * 规则8：运至长生
 * 大运地支为日主长生 → 创建作新
 */
function ruleYunZhiChangsheng(
  dayGan: string,
  dayunZhi: string,
): TaisuiRule | null {
  const stage = getTwelveChangsheng(dayGan, dayunZhi);
  if (stage === '长生') {
    return {
      name: '运至长生',
      condition: `大运地支${dayunZhi}为日主${dayGan}之长生`,
      effect: '吉',
      severity: 10,
      description: '大运逢长生，万物萌发，主有创建作新之事，事业起步',
      source: '《三命通会·论大运》：运至长生，主创建作新',
    };
  }
  return null;
}

/**
 * 规则9：运至临官帝旺
 * 大运地支为临官 / 帝旺 → 兴盛
 */
function ruleYunZhiLinGuanDiWang(
  dayGan: string,
  dayunZhi: string,
): TaisuiRule | null {
  const stage = getTwelveChangsheng(dayGan, dayunZhi);
  if (stage === '临官' || stage === '帝旺') {
    const sev = stage === '帝旺' ? 15 : 12;
    const extra = stage === '帝旺' ? '，但帝旺至极，需防物极必反' : '';
    return {
      name: '运至临官帝旺',
      condition: `大运地支${dayunZhi}为日主${dayGan}之${stage}`,
      effect: '吉',
      severity: sev,
      description: `大运逢${stage}，主兴盛快乐、发福进财${extra}`,
      source: `《三命通会·论大运》：运至${stage}，主兴盛`,
    };
  }
  return null;
}

/**
 * 规则10：运至衰病
 * 大运地支为衰 / 病 → 退败
 */
function ruleYunZhiShuaiBing(
  dayGan: string,
  dayunZhi: string,
): TaisuiRule | null {
  const stage = getTwelveChangsheng(dayGan, dayunZhi);
  if (stage === '衰' || stage === '病') {
    return {
      name: '运至衰病',
      condition: `大运地支${dayunZhi}为日主${dayGan}之${stage}`,
      effect: '凶',
      severity: stage === '病' ? -8 : -5,
      description: `大运逢${stage}，主气势渐退、多退败破财`,
      source: '《三命通会·论大运》：运至衰病，主退败',
    };
  }
  return null;
}

/**
 * 规则11：运至死绝
 * 大运地支为死 / 绝 → 凶
 */
function ruleYunZhiSiJue(
  dayGan: string,
  dayunZhi: string,
): TaisuiRule | null {
  const stage = getTwelveChangsheng(dayGan, dayunZhi);
  if (stage === '死' || stage === '绝') {
    return {
      name: '运至死绝',
      condition: `大运地支${dayunZhi}为日主${dayGan}之${stage}`,
      effect: '凶',
      severity: stage === '绝' ? -18 : -12,
      description: `大运逢${stage}，主骨肉死丧、百事蹇塞，至暗之运`,
      source: '《三命通会·论大运》：运至死绝，主凶',
    };
  }
  return null;
}

// ============================================================
// 五、太岁分析主函数
// ============================================================

/**
 * 分析太岁与日干、大运的关系
 *
 * @param dayPillar 日柱数据
 * @param liunianGZ 流年干支（两字）
 * @param dayunGZ   大运干支（两字）
 * @param chart     八字排盘（可选，用于规则7原局十神判定）
 * @returns TaisuiResult
 */
export function analyzeTaisui(
  dayPillar: PillarData,
  liunianGZ: string,
  dayunGZ: string,
  chart?: BaziChart,
): TaisuiResult {
  const dayGan = dayPillar.gan;
  const liunianGan = liunianGZ[0];
  const liunianZhi = liunianGZ[1];
  const dayunGan = dayunGZ[0];
  const dayunZhiChar = dayunGZ.length >= 2 ? dayunGZ[1] : '';

  // 原局十神列表
  const natalShishen = chart ? getAllShishen(dayGan, chart) : [];

  const rules: TaisuiRule[] = [];

  // 逐条检测11种核心规则
  const r1 = ruleSuiyunBinglin(liunianGZ, dayunGZ, dayGan);
  if (r1) rules.push(r1);

  const r2 = ruleRiFanSuiJun(dayGan, liunianGan, chart, dayunGan);
  if (r2) rules.push(r2);

  const r3 = ruleSuiShangRiGan(dayGan, liunianGan);
  if (r3) rules.push(r3);

  const r4 = ruleFanYin(dayPillar, liunianGan, liunianZhi);
  if (r4) rules.push(r4);

  const r5 = ruleFuYin(dayPillar, liunianGan, liunianZhi, dayunGan, dayunZhiChar);
  if (r5) rules.push(r5);

  const r6 = ruleHuiQiHe(dayGan, liunianGan);
  if (r6) rules.push(r6);

  const r6b = ruleHuiQiShuanghe(dayGan, dayPillar.zhi, liunianGan, liunianZhi); // B2187 晦气煞干支双合
  if (r6b) rules.push(r6b);

  const r7 = ruleYuanYouGuanXingGuanYun(dayGan, dayunGan, natalShishen);
  if (r7) rules.push(r7);

  const r8 = ruleYunZhiChangsheng(dayGan, dayunZhiChar);
  if (r8) rules.push(r8);

  const r9 = ruleYunZhiLinGuanDiWang(dayGan, dayunZhiChar);
  if (r9) rules.push(r9);

  const r10 = ruleYunZhiShuaiBing(dayGan, dayunZhiChar);
  if (r10) rules.push(r10);

  const r11 = ruleYunZhiSiJue(dayGan, dayunZhiChar);
  if (r11) rules.push(r11);

  // B3272 限运域四规则（五行精纪 @184960-185160/@185500/@187400）
  if (chart) {
    const r12 = ruleTaisuiRuZhai(chart.year.zhi, liunianZhi, liunianGZ);
    if (r12) rules.push(r12);
    const r13 = ruleZhaishenChongPo(chart.year.zhi, liunianZhi);
    if (r13) rules.push(r13);
    const r14 = ruleSuiXingDayun(liunianZhi, dayunZhiChar);
    if (r14) rules.push(r14);
    const r15 = ruleSangDiaoLinMing(chart.year.zhi, liunianZhi);
    if (r15) rules.push(r15);
  }

  // 岁运并临放大效应处理
  let totalEffect = rules.reduce((sum, r) => sum + r.severity, 0);
  if (r1) {
    // 放大：将其他规则的severity之和翻倍
    const othersTotal = totalEffect; // r1的severity是0，所以totalEffect就是其他规则之和
    totalEffect = othersTotal * 2;
  }

  // 限制范围
  totalEffect = Math.max(-30, Math.min(30, totalEffect));

  // 生成总结
  const summary = generateTaisuiSummary(rules, totalEffect, liunianGZ, dayunGZ, dayGan);

  return { rules, totalEffect, summary };
}

// ============================================================
// 六、大运十二长生阶段分析
// ============================================================

/**
 * 分析大运地支所处的十二长生阶段及其断语
 *
 * @param dayStem  日主天干
 * @param dayunZhi 大运地支
 * @returns DayunChangshengResult
 */
export function analyzeDayunChangsheng(
  dayStem: string,
  dayunZhi: string,
): DayunChangshengResult {
  const stage = getTwelveChangsheng(dayStem, dayunZhi);
  // B3909：查不到阶段解读 ⇒ "未判定"（旧写法给的是偏吉结论"运势平稳"）
  const reading = CHANGSHENG_READINGS[stage] || `运势未判定（长生阶段「${stage}」不在解读表内）`;
  const effect = CHANGSHENG_EFFECT[stage] || 0;
  const description = `大运地支${dayunZhi}为日主${dayStem}之${stage}阶段：${reading}`;

  return { stage, reading, effect, description };
}

// ============================================================
// 七、太岁总结生成
// ============================================================

function generateTaisuiSummary(
  rules: TaisuiRule[],
  totalEffect: number,
  liunianGZ: string,
  dayunGZ: string,
  dayGan: string,
): string {
  if (rules.length === 0) {
    return `流年${liunianGZ}，大运${dayunGZ}，太岁与日主${dayGan}无特殊关系，运势平稳。`;
  }

  const parts: string[] = [];
  parts.push(`流年${liunianGZ}太岁分析：`);

  // 按severity绝对值排序，重点规则先报
  const sorted = [...rules].sort((a, b) => Math.abs(b.severity) - Math.abs(a.severity));
  for (const r of sorted) {
    parts.push(`【${r.name}】${r.description}`);
  }

  // 总体方向
  if (totalEffect >= 10) {
    parts.push('太岁总体大吉，宜积极进取。');
  } else if (totalEffect >= 3) {
    parts.push('太岁偏吉，运势向好。');
  } else if (totalEffect >= -3) {
    parts.push('太岁中性，运势平稳。');
  } else if (totalEffect >= -10) {
    parts.push('太岁偏凶，宜谨慎守成。');
  } else {
    parts.push('太岁大凶，诸事不宜，需韬光养晦。');
  }

  return parts.join(' ');
}

// ============================================================
// 八、工具：取大运地支（兼容两字干支字符串）
// ============================================================

function dayunZhi(gz: string): string {
  return gz.length >= 2 ? gz[1] : '';
}
