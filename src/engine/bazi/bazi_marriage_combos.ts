/**
 * 八字**婚恋组合提示**（B1020）—— 组合判语型条目的诚实实装
 *
 * 背景：`shensha_lib` 中 m014 / m018–m026 共 10 条为**组合判语型**（描述「A 与 B 同现」的
 * 读象），**非含起例的神煞**。语料批量检索结论：
 *   · 「桃花犯主」见《紫微斗数全书》等**紫微**典籍（跨系术语，非八字起例）；
 *   · 「官符」「阴煞」「二婚」「淫乱」等词在语料中出现，但均为**单星定义**或**泛论**，
 *     **无「组合即成煞」的明文起例**；
 *   · 「妻星被合」「夫星被合」「比肩夺妻」「婚姻早合」「婚期迟延」**语料零命中**。
 * ⇒ 依红线 4（无据不臆造）**不得**为其编造起例；依红线 3，需要提示时以
 *   **注释型（developer_note）+ 不计分（display-only）**方式承载。
 *
 * 本模块只做**已实装元素之间的组合检测**（官符/桃花/咸池/红艳/比肩·劫财 与 财星/官杀 被合），
 * 输出**提示文本**，不产生分值、不参与评分，调用方可自由决定是否展示。
 *
 * 组成元素（均已实装，出处见各自 lib 条目）：
 *   · 官符 x005（驾前第 4 位，年支+4）
 *   · 桃花 n001（三合咸池，年支或日支）
 *   · 比肩/劫财（十神，本命四柱统计）
 *   · 财星（我克者）被合 —— 需由调用方传入十神与合冲关系
 */
import { getTenGod } from './bazi_engine.ts';
import type { BaziChart } from './bazi_engine.ts';
import { calcShensha } from './shensha_calc.ts';
import { getElement, KE_MAP } from './bazi_wuxing_utils.ts';
import { LIU_HE } from '../constants.ts';

/** 组合提示（display-only） */
export interface MarriageComboHit {
  /** 对应 `shensha_lib` 条目 id（便于回链展示） */
  id: string;
  name: string;
  /** 命中的组成要素 */
  components: string[];
  /** 提示文本（**不含**分值/断语式断言，仅描述组合事实与取象） */
  note: string;
  /** 诚实标注：本提示为**开发者组合判定**，非古籍起例 */
  source: 'developer_note';
}

/** 输入：调用方已算出的本命要素（避免本模块重复推导，保持单一来源） */
export interface MarriageComboInput {
  /** 本命已命中神煞名（如 `chart.day.shensha` 等合并后的集合） */
  shenshaNames: Set<string> | string[];
  /** 十神计数（如 `{ 比肩: 2, 劫财: 1, 正财: 1, ... }`） */
  tenGodCounts?: Record<string, number>;
  /** 被合的天干/地支（用于妻星/夫星被合判定，调用方传入「财星被他支合」「官杀被他支合」） */
  spouseStarCombined?: { wealthStarCombined?: boolean; officerStarCombined?: boolean };
}

const has = (names: Set<string>, n: string) => names.has(n);

/**
 * 检测婚恋组合提示。
 * 仅覆盖**组成元素已实装**的组合；其余条目维持 `na`（见 lib 注记）。
 */
export function detectMarriageCombos(input: MarriageComboInput, _chart?: BaziChart): MarriageComboHit[] {
  const names = input.shenshaNames instanceof Set ? input.shenshaNames : new Set(input.shenshaNames);
  const tg = input.tenGodCounts ?? {};
  const out: MarriageComboHit[] = [];

  // m018 官符桃花：官符 + 桃花 同现（两元素均为已实装神煞）
  if (has(names, '官符') && has(names, '桃花')) {
    out.push({
      id: 'm018',
      name: '官符桃花',
      components: ['官符', '桃花'],
      note: '官符与桃花同现：情缘之事易涉是非/讼端，宜留意分寸。',
      source: 'developer_note',
    });
  }

  // m022 男女淫乱：咸池 + 红艳 同现（两元素均为已实装神煞）
  if (has(names, '咸池') && has(names, '红艳')) {
    out.push({
      id: 'm022',
      name: '男女淫乱',
      components: ['咸池', '红艳'],
      note: '咸池与红艳同现：情欲表达偏盛，宜自守。',
      source: 'developer_note',
    });
  }

  // m020 妻星被合：财星（妻星）被他支合
  if (input.spouseStarCombined?.wealthStarCombined) {
    out.push({
      id: 'm020',
      name: '妻星被合',
      components: ['财星被合'],
      note: '妻星（财）被合：配偶缘分易受外缘牵动。',
      source: 'developer_note',
    });
  }

  // m021 夫星被合：官杀（夫星）被他支合
  if (input.spouseStarCombined?.officerStarCombined) {
    out.push({
      id: 'm021',
      name: '夫星被合',
      components: ['官杀被合'],
      note: '夫星（官杀）被合：夫缘易被外缘牵移。',
      source: 'developer_note',
    });
  }

  // m026 比肩夺妻：比肩/劫财 ≥2 且 正财+偏财 ≤1（组合判定，元素均为十神）
  const biJie = (tg['比肩'] ?? 0) + (tg['劫财'] ?? 0);
  const cai = (tg['正财'] ?? 0) + (tg['偏财'] ?? 0);
  if (biJie >= 2 && cai <= 1) {
    out.push({
      id: 'm026',
      name: '比肩夺妻',
      components: [`比劫${biJie}`, `财星${cai}`],
      note: '比劫偏多而财星单薄：感情中易有竞争/聚少离多之象。',
      source: 'developer_note',
    });
  }

  return out;
}

/** 已实装的婚恋组合条目 id（其余 m0xx 维持 na，见 shensha_lib 注记） */
export const MARRIAGE_COMBO_IDS = ['m018', 'm020', 'm021', 'm022', 'm026'] as const;

/**
 * 便捷入口：由**命盘**自动推导输入并检测组合提示（调用方只需传 chart）。
 * 输入推导全部复用既有单一来源：
 *   · 神煞名 ← `calcShensha`（filter dim==='natal'）
 *   · 十神计数 ← `getTenGod(日干, 各天干)`（比肩含日干自身）
 *   · 妻星/夫星被合 ← 五行取「我克者＝财」「克我者＝官杀」，再查 `LIU_HE` 是否被他支合（含四柱地支）
 */
export function detectMarriageCombosFromChart(chart: BaziChart): MarriageComboHit[] {
  const shenshaNames = new Set(
    calcShensha({
      yearGan: chart.year.gan, yearZhi: chart.year.zhi,
      monthGan: chart.month.gan, monthZhi: chart.month.zhi,
      dayGan: chart.day.gan, dayZhi: chart.day.zhi,
      hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
    }).filter((r) => r.dim === 'natal').map((r) => r.name),
  );

  const dayGan = chart.day.gan;
  const tenGodCounts: Record<string, number> = {};
  for (const g of [chart.year.gan, chart.month.gan, chart.hour.gan]) {
    const god = getTenGod(dayGan, g);
    if (god) tenGodCounts[god] = (tenGodCounts[god] ?? 0) + 1;
  }
  tenGodCounts['比肩'] = (tenGodCounts['比肩'] ?? 0) + 1; // 日干自身

  // 妻星（财 = 我克者）/ 夫星（官杀 = 克我者）被合判定
  const dayEl = getElement(dayGan);
  const wealthEl = KE_MAP[dayEl]; // 我克者 = 财
  const officerEl = Object.keys(KE_MAP).find((k) => KE_MAP[k] === dayEl) ?? ''; // 克我者 = 官杀
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const zhiEls = zhis.map((z) => zhiElement(z));
  const combinedByOther = (el: string): boolean => {
    if (!el) return false;
    for (let i = 0; i < zhis.length; i++) {
      if (zhiEls[i] !== el) continue;
      const partner = LIU_HE[zhis[i]];
      if (partner && zhis.some((z, j) => j !== i && z === partner)) return true;
    }
    return false;
  };

  return detectMarriageCombos({
    shenshaNames,
    tenGodCounts,
    spouseStarCombined: {
      wealthStarCombined: combinedByOther(wealthEl),
      officerStarCombined: combinedByOther(officerEl),
    },
  });
}

/** 地支主气五行（子平常用口径：以本气为准） */
function zhiElement(zhi: string): string {
  const map: Record<string, string> = {
    子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
    午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
  };
  return map[zhi] ?? '';
}
