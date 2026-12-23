/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 流年逐年详批模块 (Annual Detailed Reading Module)
 *
 * 基于流年天干地支与原局的生克关系、十神交互、大运组合，
 * 为每年生成300-500字的独立批断文本（含三层格局联动、十神强弱对比、神煞吉凶说明）。
 *
 * 参考：《子平真诠》《滴天髓》流年论断法则
 *
 * Task #306: 新增 generateHistoricalReadings 回溯历史流年
 * Task: 接入 bazi_year_composite 三层合成引擎（(chartKey, year) LRU 缓存共用）
 */

import {
  type BaziChart,
  getTenGod,
  get60Ganzhi,
  ZHI_CANG_GAN,
  getTwelveChangsheng,
} from './bazi_engine.ts';
import { calcShensha, pickShenshaNames, analyzeShenshaStrength } from './shensha_calc.ts';
import { SHENSHA_CATEGORY_BY_NAME, SHENSHA_MEANING_BY_NAME } from './shensha_lib.ts';
import type { BaziScoring, XiJiElements } from './bazi_scoring.ts';
import { CLASH_MAP } from '../constants.ts';
import {
  getElement,
  generates,
  overcomes,
  SHENG_MAP,
  KE_MAP,
} from './bazi_wuxing_utils.ts';
import {
  generateFullDayunReport,
  type BaziDayunFullReport,
  type ClassicalCitation,
} from './bazi_dayun_full_report.ts';
import {
  buildYearCompositeCached,
  type YearComposite,
} from './bazi_year_composite.ts';
import { splitDayunHalves } from './bazi_dayun_split.ts';
import { analyzeXiaoyunParallel } from './bazi_xiaoyun_parallel.ts'; // B3279：小运与大运并行逐年较量
import { analyzeYongShen } from './bazi_yongshen.ts'; // B3303：吉会/凶会命喜命忌（正/辅用神与忌神）
import { SHENSHA_DOMAIN, TENGOD_JI as jiGods, TENGOD_XIONG as xiongGods } from './geju_dayun_interaction.ts';

// ═══════════════════════════════════════════
// 神煞吉凶分类（与 calculatePillarShensha 输出对齐）
// ═══════════════════════════════════════════

/** 吉神：贵人/德神/禄马/文华等 */
const SHENSHA_JI: string[] = [
  '天乙贵人', '天德', '月德', '月德合', '禄神', '禄勋', '驿马', '将星',
  '文昌', '华盖', '天喜', '红鸾', '国印', '天厨', '天贵', '玉贵',
  '岁合', '天德合', '紫微', '金舆', '天医', '太极贵人', '福德', '三合',
];

/** 中性神煞：吉凶随局而变 */
const SHENSHA_NEUTRAL: string[] = ['桃花'];

/** 神煞 → 一句话应事说明 */
const SHENSHA_MEANING: Record<string, string> = {
  天乙贵人: '贵人相助，逢凶化吉，宜主动求援',
  天德: '天德庇佑，灾祸消减，行事顺遂',
  月德: '月德护身，运势安稳，忌行阴私',
  月德合: '暗合月德，外援得力，合作有成',
  禄神: '禄星照命，财禄亨通，正财稳进',
  禄勋: '禄勋加身，职位有功名之喜',
  驿马: '走动迁升，动中求财，宜出行谋事',
  将星: '将星掌权，领导力显，宜担重任',
  文昌: '文星高照，学业文书有利，宜考学签约',
  华盖: '才华孤高，宜修心研学，忌独断',
  天喜: '喜事临门，婚庆添丁之兆',
  红鸾: '姻缘桃花旺，感情有喜讯',
  国印: '掌印得权，职位名誉提升',
  天厨: '口福深厚，饮食宴乐丰足',
  天贵: '贵气临身，名望提升',
  玉贵: '贵人暗助，逢难有人搭手',
  岁合: '岁君相合，和顺安泰，忌张扬',
  天德合: '天德合会，化险为夷',
  紫微: '帝星照命，权威显赫，宜掌大局',
  金舆: '车马之福，出行顺利，利置业',
  天医: '病愈安康，宜就医调养',
  太极贵人: '太极贵人扶助，逢凶化吉',
  福德: '福泽深厚，诸事平顺',
  三合: '三合助势，人缘合作旺，宜结盟',
  桃花: '异性缘佳，感情活跃，须防多角纠缠',
  孤辰: '孤克之象，人际疏离，宜主动合群',
  寡宿: '孤寡之象，感情易空，宜多沟通',
  羊刃: '羊刃刚烈，防血光破财，忌意气用事',
  劫煞: '劫煞夺财，防破耗失窃，忌借贷担保',
  灾煞: '灾煞临身，防意外伤病，忌冒险',
  大耗: '大耗破财，防大额支出，宜紧缩预算',
  三刑: '刑伤是非，防官非病痛，宜守礼法',
  白虎: '白虎伤人，防伤病血光，忌探病问丧',
  丧门: '主孝服哀伤，忌探病吊丧',
  吊客: '主远行吊丧，防亲邻变故',
  披麻: '主孝服之象，家中长辈宜注意健康',
};

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface AnnualReading {
  /** 年份 */
  year: number;
  /** 流年干支 */
  ganzhi: string;
  /** 流年十神 */
  tenGod: string;
  /** B712 诚实化注记：流年干支按公历年整取值（整年聚合语义），
   * 年首立春前段（约 1/1-2/3）传统上仍属前一年干支；精确逐日
   * 边界见 bazi_engine 四柱层（B421/B426 已锁）。 */
  yearBoundaryNote: string;
  /** 所在大运半运（上运=前5年天干执政，下运=后5年地支执政；B305：pre=起运前无大运） */
  dayunHalf: 'shang' | 'xia' | 'pre';
  /** 该半运主管十神（大运主导） */
  dominantTenGod: string;
  /** 流年评分 */
  score: number;
  /** 流年神煞激活（301 库流年维度命中，已去重截断） */
  shenshaActive?: string[];
  /** B3279：小运并行注记（小运×大运/太岁较量，语证《三命通会》论小运+烛神经段） */
  xiaoyunTags?: string[];
  /** 200-300字批断文本 */
  reading: string;
}

export interface AnnualReadingResult {
  /** 大运段 */
  dayunGanzhi: string;
  /** 大运起始年龄 */
  dayunAge: number;
  /** 逐年详批 */
  annualReadings: AnnualReading[];
}

// ═══════════════════════════════════════════
// 地支六合表
// ═══════════════════════════════════════════

// B737：LIU_HE 收敛单源（constants.ts，B717 逐位一致证后收口，B640/B716 延伸）
import { LIU_HE } from '../constants.ts';
// B3349：飞天禄马岁运层注记（补 B3342 登记的最后一项）
import { analyzeFeitianLumaSuYun } from './bazi_feitian_suyun.ts';

/** 月干视角：流年天干对月干（提纲之干）的十神定性 */
const MONTH_GOD_DESC: Record<string, string> = {
  正官: '官星临提纲，事业贵气先动，官场职级之事见端倪',
  七杀: '杀星犯提纲，压力权威并见，须防强势者施压',
  正印: '印星护提纲，文书长辈助力，根基有靠',
  偏印: '枭印扰提纲，思虑偏执，防文书纰漏与心绪不宁',
  正财: '财星会提纲，产业进益之机，家业财运先应',
  偏财: '偏财冲提纲，外财机遇与耗散并存，宜把握分寸',
  食神: '食神生提纲，福气禄源得养，才华产出顺遂',
  伤官: '伤官泄提纲，变革之气萌动，忌恃才妄为',
  比肩: '比肩助提纲，同辈协力之象，亦防分利之争',
  劫财: '劫财夺提纲，财物人际多耗，防破败之应',
};

// ═══════════════════════════════════════════
// 核心分析函数
// ═══════════════════════════════════════════

/**
 * 生成流年逐年详批
 * @param chart 八字命盘
 * @param scoring 五维评分（可选）
 * @returns 各大运段的逐年详批
 */
export function generateAnnualReadings(
  chart: BaziChart,
  scoring?: BaziScoring,
): AnnualReadingResult[] {
  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;
  const dayElement = getElement(dayGan);
  const results: AnnualReadingResult[] = [];
  // B3303：吉会/凶会「命喜/命忌」输入——取命局正用神/辅用神与忌神（不用 scoring.xiElements
  // 的宽泛五行集：一支喜常含 2-3 行，会让「三支成局」年年命中，失「大发」之义）。
  const xiJiPair = (() => {
    if (!scoring) return null;
    const ys = analyzeYongShen(chart, scoring);
    const xi = [ys.primaryYongShen, ys.secondaryYongShen].filter((e): e is string => !!e);
    const ji = ys.jiShen ? [ys.jiShen] : [];
    return xi.length > 0 || ji.length > 0 ? { xi, ji } : null;
  })();

  // 流年×原局核心计算（干支/十神/评分/十二长生/神煞）——大运年与起运前年共用；
  // composite 存在时神煞走三层合成缓存路径，否则独立计算（与 B2 对齐）
  const computeYearCore = (year: number, composite: YearComposite | null) => {
    const yearIdx = (((year - 4) % 60) + 60) % 60;
    const yearGanzhi = get60Ganzhi(yearIdx);
    const yearGan = yearGanzhi[0];
    const yearZhi = yearGanzhi[1];
    const yearTenGod = getTenGod(dayGan, yearGan);
    const yearZhiElement = getElement(yearZhi);
    const yearGanElement = getElement(yearGan);

    // 评分计算
    let score = 55; // 基础分

    // 喜忌修正
    if (scoring) {
      const xiElements = scoring.xiElements;
      const jiElements = scoring.jiElements;
      if (xiElements.includes(yearGanElement)) score += 8;
      if (jiElements.includes(yearGanElement)) score -= 8;
      if (xiElements.includes(yearZhiElement)) score += 8;
      if (jiElements.includes(yearZhiElement)) score -= 8;
    }

    // 十神吉凶
    // B716：jiGods/xiongGods 见模块头单源 import（B640 互锁裁定）
    if (jiGods.includes(yearTenGod)) score += 6;
    if (xiongGods.includes(yearTenGod)) score -= 6;

    // 流年与日支冲合
    if (CLASH_MAP[yearZhi] === dayZhi) score -= 12;
    if (LIU_HE[yearZhi] === dayZhi) score += 10;

    // 流年与原局年柱天克地冲
    if ((overcomes(yearGanElement, getElement(chart.year.gan)) ||
         overcomes(getElement(chart.year.gan), yearGanElement)) &&
        CLASH_MAP[yearZhi] === chart.year.zhi) {
      score -= 15;
    }

    // 十二长生
    const cs = getTwelveChangsheng(dayGan, yearZhi);
    const csBonus: Record<string, number> = {
      '长生': 8, '冠带': 5, '临官': 8, '帝旺': 4,
      '衰': -4, '病': -6, '死': -10, '墓': -3,
      '绝': -8, '胎': 3, '养': 3, '沐浴': -3,
    };
    score += (csBonus[cs] || 0);

    score = Math.max(10, Math.min(95, score));

    // 流年神煞（301 库流年维度命中；有 composite 时复用三层合成结果，否则独立计算）
    const shenshaActive = composite
      ? composite.liunianGejuLayer.shenshaActive
      : pickShenshaNames(
          calcShensha({
            yearGan: chart.year.gan, yearZhi: chart.year.zhi,
            monthGan: chart.month.gan, monthZhi: chart.month.zhi,
            dayGan: chart.day.gan, dayZhi: chart.day.zhi,
            hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
            liunian: { gan: yearGan, zhi: yearZhi },
          }).filter((r) => r.dim === 'liunian'),
          // 无 scoring 路径同样按事件领域优先：婚恋/变动等关键神煞不被 10 条上限截断（与 composite 路径对齐）
          (n) => SHENSHA_DOMAIN[n],
        );

    // B2：神煞强弱分析（供流年批断标注 强/中/弱 与可解性；仅当有激活神煞时计算）
    const shenshaStrength = shenshaActive.length > 0
      ? analyzeShenshaStrength(
          calcShensha({
            yearGan: chart.year.gan, yearZhi: chart.year.zhi,
            monthGan: chart.month.gan, monthZhi: chart.month.zhi,
            dayGan: chart.day.gan, dayZhi: chart.day.zhi,
            hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
            liunian: { gan: yearGan, zhi: yearZhi },
          }).filter((r) => r.dim === 'liunian'),
          (n) => SHENSHA_DOMAIN[n],
        )
      : [];

    return { yearGanzhi, yearGan, yearZhi, yearTenGod, yearGanElement, yearZhiElement, cs, score, shenshaActive, shenshaStrength };
  };

  // ── B305：起运前年份覆盖（出生年 → 首运前一年；无大运交互，纯流年×原局） ──
  // 旧实现仅遍历 majorLucks，起运前流年（如 3 岁上运者出生至 2 岁）完全缺失
  const firstLuck = chart.majorLucks[0];
  if (firstLuck && firstLuck.age > 0) {
    const birthYear = firstLuck.startYear - firstLuck.age;
    const preEnd = firstLuck.startYear - 1;
    if (preEnd >= birthYear) {
      const preReadings: AnnualReading[] = [];
      for (let year = birthYear; year <= preEnd; year++) {
        const core = computeYearCore(year, null);
        // B3279：小运并行（起运前虚岁 = year - birthYear + 1；无大运参与纯小运×太岁）
        const preAge = year - birthYear + 1;
        const preXyTags = analyzeXiaoyunParallel(chart, preAge, null, core.yearGanzhi, xiJiPair);
        let reading = generateSingleAnnualReading(
          chart, dayGan, dayZhi, dayElement,
          core.yearGanzhi, core.yearGan, core.yearZhi, core.yearTenGod,
          '', '', '',
          core.yearGanElement, core.yearZhiElement, '',
          core.cs, core.score, null, core.shenshaActive, core.shenshaStrength,
          true,
        );
        if (preXyTags.length > 0) {
          reading += `【小运并行】${preXyTags.map((t) => t.text).join('；')}`;
        }
        preReadings.push({
          year,
          ganzhi: core.yearGanzhi,
          tenGod: core.yearTenGod,
          yearBoundaryNote: '流年干支按公历年整（整年聚合），立春前年首段传统属前一年干支',
          dayunHalf: 'pre',
          dominantTenGod: '',
          score: core.score,
          shenshaActive: core.shenshaActive,
          xiaoyunTags: preXyTags.map((t) => t.text),
          reading,
        });
      }
      results.push({ dayunGanzhi: '起运前', dayunAge: 0, annualReadings: preReadings });
    }
  }

  for (const luck of chart.majorLucks) {
    const luckGan = luck.ganzhi[0];
    const luckZhi = luck.ganzhi[1];
    const luckGanElement = getElement(luckGan);
    const annualReadings: AnnualReading[] = [];
    // 上运/下运细分（天干前5年 / 地支后5年）
    const [shangHalf, xiaHalf] = splitDayunHalves(luck.ganzhi, chart);

    for (let i = 0; i < 10; i++) {
      const year = luck.startYear + i;
      // 三层合成（共用 (chartKey, year) LRU 缓存，避免与 LiunianPredictionSection/历史回溯重复计算）
      const composite = scoring ? buildYearCompositeCached(chart, scoring, year) : null;
      const core = computeYearCore(year, composite);

      // 生成批断文本
      let reading = generateSingleAnnualReading(
        chart, dayGan, dayZhi, dayElement,
        core.yearGanzhi, core.yearGan, core.yearZhi, core.yearTenGod,
        luck.ganzhi, luckGan, luckZhi,
        core.yearGanElement, core.yearZhiElement, luckGanElement,
        core.cs, core.score, composite, core.shenshaActive, core.shenshaStrength,
      );

      // B3279：小运与大运并行逐年较量（虚岁 = 起运虚岁 + 位次）
      const xyTags = analyzeXiaoyunParallel(chart, luck.age + i, luck.ganzhi, core.yearGanzhi, xiJiPair);
      if (xyTags.length > 0) {
        reading += `【小运并行】${xyTags.map((t) => t.text).join('；')}`;
      }
      // B3349：飞天禄马岁运层（大运/流年见官杀显露、填实、羁绊 → 减分注记）
      const ftTags = [
        ...analyzeFeitianLumaSuYun(chart, luck.ganzhi, 'dayun'),
        ...analyzeFeitianLumaSuYun(chart, core.yearGanzhi, 'liunian'),
      ];
      if (ftTags.length > 0) {
        reading += `【飞天禄马岁运】${ftTags.map((t) => t.text).join('；')}`;
      }

      annualReadings.push({
        year,
        ganzhi: core.yearGanzhi,
        tenGod: core.yearTenGod,
        yearBoundaryNote: '流年干支按公历年整（整年聚合），立春前年首段传统属前一年干支',
        dayunHalf: i < 5 ? 'shang' : 'xia',
        dominantTenGod: i < 5 ? shangHalf.dominantTenGod : xiaHalf.dominantTenGod,
        score: core.score,
        shenshaActive: core.shenshaActive,
        xiaoyunTags: xyTags.map((t) => t.text),
        reading,
      });
    }

    results.push({
      dayunGanzhi: luck.ganzhi,
      dayunAge: luck.age,
      annualReadings,
    });
  }

  return results;
}

/**
 * 生成单一年份的批断文本（300-500字）
 * @param composite 可选：三层合成结果（命盘格局/大运格局/流年格局/十神传导/神煞），缺省时退化为纯模板
 */
function generateSingleAnnualReading(
  chart: BaziChart,
  dayGan: string,
  dayZhi: string,
  dayElement: string,
  yearGanzhi: string,
  yearGan: string,
  yearZhi: string,
  yearTenGod: string,
  luckGanzhi: string,
  luckGan: string,
  luckZhi: string,
  yearGanElement: string,
  yearZhiElement: string,
  luckGanElement: string,
  changsheng: string,
  score: number,
  composite?: YearComposite | null,
  shenshaActive: string[] = [],
  shenshaStrength: import('./shensha_calc.ts').ShenshaStrengthInfo[] = [],
  /** B305：起运前年份（无大运交互段，跳过流年×大运关系叙述；composite 由调用方传 null 自动跳过） */
  preLuck = false,
): string {
  const parts: string[] = [];

  // ── 日主视角：以日主为核心主线，先论流年十神定性 ──
  parts.push('【日主视角】');

  // 开篇：流年十神定性
  parts.push(`${yearGanzhi}年，流年天干透${yearTenGod}，`);
  switch (yearTenGod) {
    case '正官':
      parts.push('主事业官运有进展，贵人提携之象。');
      break;
    case '七杀':
      parts.push('主压力挑战增多，须谨慎应对竞争和是非。');
      break;
    case '正印':
      parts.push('主学业进修、长辈助力，有庇护之象。');
      break;
    case '偏印':
      parts.push('主思维活跃有灵感，但须防偏门是非。');
      break;
    case '正财':
      parts.push('主正当财运亨通，收入稳定有增。');
      break;
    case '偏财':
      parts.push('主偏财机遇增多，投资理财宜把握时机。');
      break;
    case '食神':
      parts.push('主食禄丰盈，口福好，才华得以展现。');
      break;
    case '伤官':
      parts.push('主变动频繁，口舌是非多，宜守不宜攻。');
      break;
    case '比肩':
      parts.push('主同辈竞争增多，合作机会与纷争并存。');
      break;
    case '劫财':
      parts.push('主破财风险，须防小人暗算和意外开支。');
      break;
  }

  // 流年地支与原局关系
  const clashed = CLASH_MAP[yearZhi] === dayZhi;
  const heled = LIU_HE[yearZhi] === dayZhi;
  if (clashed) {
    parts.push(`流年地支${yearZhi}冲日支${dayZhi}，婚姻宫受冲，感情或住所多有变动。`);
  } else if (heled) {
    parts.push(`流年地支${yearZhi}合日支${dayZhi}，婚姻宫逢合，感情和睦有人缘。`);
  }

  // 流年与大运的关系（B305：起运前年份无大运，跳过）
  if (!preLuck) {
    const luckGod = getTenGod(dayGan, luckGan);
    if (generates(luckGanElement, yearGanElement)) {
      parts.push(`大运${luckGanzhi}生流年，运势得到助力，事半功倍。`);
    } else if (overcomes(luckGanElement, yearGanElement)) {
      parts.push(`大运${luckGanzhi}克流年，运势受压制，须多努力方可突破。`);
    } else if (generates(yearGanElement, luckGanElement)) {
      parts.push(`流年生大运，有付出回报之象，但自身消耗亦大。`);
    }
  }

  // 十二长生状态
  parts.push(`流年临${changsheng}之地，`);
  switch (changsheng) {
    case '长生':
      parts.push('万物初生，百事可为，宜开创进取。');
      break;
    case '冠带':
      parts.push('渐趋成熟，事业有成，宜稳扎稳打。');
      break;
    case '临官':
      parts.push('正当旺盛，官运亨通，事业高峰。');
      break;
    case '帝旺':
      parts.push('盛极之象，宜守成防衰，不可过于冒进。');
      break;
    case '衰':
      parts.push('运势渐衰，宜保守待时，不宜大举投资。');
      break;
    case '病':
      parts.push('运势低迷，注意健康养生，凡事多谨慎。');
      break;
    case '死':
      parts.push('运势最弱，诸事不顺，宜静待时机。');
      break;
    case '墓':
      parts.push('入墓之象，有收藏蓄势之意，宜学习沉淀。');
      break;
    case '绝':
      parts.push('运势极弱，但绝处逢生，下半年有转机。');
      break;
    case '胎':
      parts.push('孕育新机，有新的开始之象，宜播种计划。');
      break;
    case '养':
      parts.push('调养蓄势，运势渐起，宜储备资源。');
      break;
    case '沐浴':
      parts.push('桃花旺盛，感情丰富但易生波折。');
      break;
    default:
      parts.push('运势平稳。');
  }

  // ── 三层格局联动（composite 存在时） ──
  if (composite) {
    const m = composite.mingjuLayer;
    const d = composite.dayunGejuLayer;
    const l = composite.liunianGejuLayer;
    parts.push(
      `命盘${m.patternName}为体（${m.coreTenGod}为格神，${m.coreElement || '无单一核心'}为枢），` +
      `${d.dayunGanZhi}大运使格局${d.gejuAction}：${d.gejuActionDesc}；` +
      `${l.liunianGanZhi}流年透${l.tenGod}，${l.gejuImpact}。`
    );

    // ── 十神强弱对比（大运十神 vs 流年十神谁主导） ──
    const c = composite.shishenConduction;
    const dominanceText = c.dominant === '同气并旺'
      ? '同气并旺，应期集中、事态明朗'
      : c.dominant === '大运主导'
        ? '大运定调为先，流年顺势承接'
        : '流年引动为主，大运为其框架';
    parts.push(
      `十神对比：大运${c.dayunTenGod}（原局${c.dayunTenGodScore}分）对流年${c.liunianTenGod}（原局${c.liunianTenGodScore}分），` +
      `${dominanceText}，应事集中于${c.domain.join('、') || '平顺领域'}。`
    );
  }

  // ── 神煞逐条标注吉/凶/中性 + 强弱 + 应事说明（301 库分类优先，静态表兜底） ──
  if (shenshaActive.length > 0) {
    const strengthByName = new Map(shenshaStrength.map((s) => [s.name, s]));
    const shenshaText = shenshaActive.map((ss) => {
      const cat = SHENSHA_CATEGORY_BY_NAME[ss];
      let jx: string;
      if (cat === 'ji') jx = '吉';
      else if (cat === 'neutral') jx = '中性';
      else if (cat === 'marriage') jx = '婚恋';
      else if (cat === 'children') jx = '关煞';
      else if (SHENSHA_JI.includes(ss)) jx = '吉';
      else if (SHENSHA_NEUTRAL.includes(ss)) jx = '中性';
      else jx = '凶';
      // B3909：查不到象义 ⇒ 明确写"待考"，不许套一句通用断语（那会让用户以为这条神煞有此应验）
      const meaning = SHENSHA_MEANING[ss] || SHENSHA_MEANING_BY_NAME[ss] || '象义待考（本藏未收录该神煞）';
      // B2 强弱标注：|score|≥2 强 / =1 中；凶煞逢解凶神煞 → 注明“得解”
      const st = strengthByName.get(ss);
      let strengthTag = '';
      if (st) {
        const abs = Math.abs(st.score);
        strengthTag = abs >= 2 ? '【强】' : abs === 1 ? '【中】' : '【弱】';
        if ((st.score ?? 0) < 0 && st.resolvable && st.resolver) {
          strengthTag += `（得${st.resolver}化解）`;
        }
      }
      return `${ss}（${jx}）${strengthTag}：${meaning}`;
    }).join('；');
    parts.push(`流年神煞：${shenshaText}。`);
  }

  // ── 月柱视角：月柱为命局提纲（月干主格局体用、月支主旺衰强弱） ──
  const monthGan = chart.month.gan;
  const monthZhi = chart.month.zhi;
  const monthZhiElement = getElement(monthZhi);
  const monthGod = getTenGod(monthGan, yearGan);
  let zhiRelText: string;
  if (CLASH_MAP[yearZhi] === monthZhi) {
    zhiRelText = '相冲，提纲动摇，根基有损，宜守不宜进';
  } else if (LIU_HE[yearZhi] === monthZhi) {
    zhiRelText = '六合有情，提纲得助，根基稳固';
  } else if (yearZhi === monthZhi) {
    zhiRelText = '伏吟重见，提纲叠应，吉凶加倍';
  } else if (generates(monthZhiElement, yearZhiElement)) {
    zhiRelText = '提纲生流年，根基外放，付出之象';
  } else if (generates(yearZhiElement, monthZhiElement)) {
    zhiRelText = '流年生提纲，外援入局，助力明显';
  } else if (overcomes(monthZhiElement, yearZhiElement)) {
    zhiRelText = '提纲制流年，内主外从，掌控局面';
  } else if (overcomes(yearZhiElement, monthZhiElement)) {
    zhiRelText = '流年克提纲，外压内困，须防动摇';
  } else {
    zhiRelText = '五行平进，提纲稳定';
  }
  const patternText = composite
    ? `命局${composite.mingjuLayer.patternName}以${composite.mingjuLayer.coreTenGod}为格神，`
    : '';
  const ssText = shenshaActive.length > 0 ? shenshaActive.slice(0, 4).join('、') : '无重大';
  parts.push(
    `【月柱视角】月柱为命局提纲，先以月干判体用：流年天干${yearGan}对月干${monthGan}论${monthGod}，` +
    `${MONTH_GOD_DESC[monthGod] || '该月令十神未在描述表中（体用关系待考）'}；再以月支判旺衰：流年地支${yearZhi}与月支${monthZhi}${zhiRelText}。` +
    `${patternText}流年神煞${ssText}在月柱提纲框架内应期，此年核心吉凶由此裁定。`
  );

  // 总结评分
  if (score >= 75) {
    parts.push(`综合运势评分${score}分，此年大吉大利，宜积极进取。`);
  } else if (score >= 60) {
    parts.push(`综合运势评分${score}分，此年运势中上，稳步前进为佳。`);
  } else if (score >= 45) {
    parts.push(`综合运势评分${score}分，此年运势平平，宜守成不宜冒进。`);
  } else if (score >= 30) {
    parts.push(`综合运势评分${score}分，此年运势欠佳，凡事谨慎为上。`);
  } else {
    parts.push(`综合运势评分${score}分，此年运势低迷，宜韬光养晦。`);
  }

  return parts.join('');
}

// ═══════════════════════════════════════════
// 历史流年回溯（Task #306）
// ═══════════════════════════════════════════

/** 单年历史流年数据 */
export interface HistoricalYearItem {
  year: number;
  age: number;
  ganzhi: string;
  tenGod: string;
  score: number;
  summary: string;
  isKeyYear: boolean;
  keyReason?: string;
  /** 与前一年分差 */
  scoreDelta: number;
  /** 领域分析（关键年才有） */
  domainAnalysis?: {
    career: string;
    wealth: string;
    love: string;
    health: string;
  };
  /** 大运交互（关键年才有） */
  dayunInteraction?: {
    ganRelation: string;
    zhiRelation: string;
    combinedEffect: string;
  };
  /** 古籍引用（关键年才有） */
  classicalCitations?: ClassicalCitation[];
  /** 伏吟检测（关键年才有） */
  fuyinInfo?: {
    isFuyin: boolean;
    description: string;
  };
}

/** 大运分段 */
export interface HistoricalDayunSegment {
  dayunGanzhi: string;
  startAge: number;
  endAge: number;
  dayunScore: number;
  yongshenMatch: string;
  years: HistoricalYearItem[];
}

/** 历史流年回溯结果 */
export interface HistoricalReadingsResult {
  /** 大运分段列表 */
  segments: HistoricalDayunSegment[];
  /** 关键年份汇总 */
  keyYears: HistoricalYearItem[];
  /** 完整流年报告引用 */
  fullReport: BaziDayunFullReport;
}

/**
 * 回溯从出生年到当前年的历史流年
 * @param chart 八字命盘
 * @param scoring 五维评分
 * @param birthYear 出生年份
 * @param currentYear 当前年份
 * @returns 历史流年回溯结果
 */
export function generateHistoricalReadings(
  chart: BaziChart,
  scoring: BaziScoring,
  birthYear: number,
  currentYear: number,
): HistoricalReadingsResult {
  const fullReport = generateFullDayunReport(chart, scoring);
  const dayGan = chart.day.gan;

  const segments: HistoricalDayunSegment[] = [];
  const allYears: HistoricalYearItem[] = [];
  let prevScore: number | null = null;

  for (const dayun of fullReport.dayunDetails) {
    const segYears: HistoricalYearItem[] = [];

    for (const yr of dayun.enhancedYearly) {
      // 只取出生年到当前年之间
      if (yr.year < birthYear || yr.year > currentYear) continue;

      // 三层合成共用 (chartKey, year) LRU 缓存：与 generateAnnualReadings/LiunianPredictionSection 共享，
      // 避免同一命盘同年份重复计算
      buildYearCompositeCached(chart, scoring, yr.year);

      const scoreDelta = prevScore !== null ? yr.score - prevScore : 0;
      const isKeyYear = Math.abs(scoreDelta) >= 15;
      let keyReason: string | undefined;
      if (isKeyYear) {
        keyReason = scoreDelta > 0
          ? `运势急升${scoreDelta}分，由${prevScore}分跃至${yr.score}分`
          : `运势骤降${Math.abs(scoreDelta)}分，由${prevScore}分跌至${yr.score}分`;
      }

      const tenGod = getTenGod(dayGan, yr.liunianGanZhi[0]);

      const item: HistoricalYearItem = {
        year: yr.year,
        age: yr.age,
        ganzhi: yr.liunianGanZhi,
        tenGod,
        score: yr.score,
        summary: yr.summary,
        isKeyYear,
        keyReason,
        scoreDelta,
      };

      if (isKeyYear) {
        item.domainAnalysis = yr.domainAnalysis;
        item.dayunInteraction = {
          ganRelation: yr.dayunInteraction.ganRelation,
          zhiRelation: yr.dayunInteraction.zhiRelation,
          combinedEffect: yr.dayunInteraction.combinedEffect,
        };
        item.classicalCitations = yr.classicalCitations;
        item.fuyinInfo = {
          isFuyin: yr.fuyinAnalysis.isFuyin,
          description: yr.fuyinAnalysis.description,
        };
      }

      segYears.push(item);
      allYears.push(item);
      prevScore = yr.score;
    }

    if (segYears.length > 0) {
      segments.push({
        dayunGanzhi: dayun.dayunGanZhi,
        startAge: dayun.startAge,
        endAge: dayun.endAge,
        dayunScore: dayun.score,
        yongshenMatch: dayun.yongshenMatch,
        years: segYears,
      });
    }
  }

  const keyYears = allYears.filter(y => y.isKeyYear);

  return {
    segments,
    keyYears,
    fullReport,
  };
}
