/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余合盘引擎（qizheng_hepan）
 *
 * 基于 AstroChart（行星黄经 + 十二宫 + 命度/身度）做双盘合参：
 *  1. 行星黄经相位：双方同名行星的合（0°±8）、拱（120°±6）、冲（180°±6）、刑（90°±5）
 *  2. 行星入对方宫位：一方七政星曜落入对方命宫/夫妻宫/福德宫/官禄宫
 *  3. 命度主/身度主对照：双方命度主五行生克（果老星宗论婚配）
 *  4. 阴阳五行生克：双方命宫主星五行关系
 *  5. 吉凶相位统计 → 综合缘分指数
 *
 * 评分区间 0-100，供 SynastryPanel 七政 Tab 展示 + HepanChartSVG 双盘叠加。
 */
import type { AstroChart } from '../types';

export interface QizhengHepanResult {
  /** 总分 0-100 */
  score: number;
  /** 行星相位条目（合/拱/冲/刑） */
  aspects: string[];
  /** 行星入对方宫位 */
  crossHouse: string[];
  /** 命度主五行生克 */
  mingDuRelation: string;
  /** 命宫主五行生克 */
  mingGongRelation: string;
  /** 身度主对照 */
  shenDuNote: string;
  /** 相位统计 */
  stats: { he: number; gong: number; chong: number; xing: number };
  /** 分维度 */
  dimensions: { attraction: number; harmony: number; growth: number };
  /** 来源依据 */
  basis: string[];
}

/** 七政星曜五行（果老星宗） */
const STAR_WUXING: Record<string, string> = {
  '太阳': '火', '太阴': '水', '火星': '火', '水星': '水', '木星': '木', '金星': '金', '土星': '土',
  '罗睺': '火', '计都': '土', '紫气': '木', '月孛': '水',
};

const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

/** 取恒星黄经差（0-360 归一） */
function diff360(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

/** 相位判定 */
function aspectBetween(aLon: number, bLon: number): { type: 'he' | 'gong' | 'chong' | 'xing' | null; orb: number } {
  const d = diff360(aLon, bLon);
  if (d <= 8) return { type: 'he', orb: d };
  if (Math.abs(d - 180) <= 6) return { type: 'chong', orb: Math.abs(d - 180) };
  if (Math.abs(d - 120) <= 6) return { type: 'gong', orb: Math.abs(d - 120) };
  if (Math.abs(d - 90) <= 5) return { type: 'xing', orb: Math.abs(d - 90) };
  return { type: null, orb: d };
}

const ASPECT_DESC: Record<string, string> = {
  he: '合相（水乳交融）', gong: '拱相（和谐相助）', chong: '冲相（对立拉扯）', xing: '刑相（摩擦磨合）',
};
const ASPECT_SCORE: Record<string, number> = { he: 12, gong: 10, chong: -12, xing: -8 };

/** 相位星曜吉凶权重（太阳/太阴/木星/金星吉，火星/土星/罗睺凶） */
const STAR_WEIGHT: Record<string, number> = {
  '太阳': 1.4, '太阴': 1.3, '木星': 1.2, '金星': 1.2, '水星': 0.9,
  '火星': 0.8, '土星': 0.8, '罗睺': 0.7, '计都': 0.7, '紫气': 1.0, '月孛': 0.8,
};

/**
 * 七政四余合盘主入口
 */
export function calculateQizhengHepan(a: AstroChart, b: AstroChart): QizhengHepanResult {
  const aspects: string[] = [];
  const crossHouse: string[] = [];
  const stats = { he: 0, gong: 0, chong: 0, xing: 0 };
  const basis = [
    // B313 出处校勘：旧三条 basis（果老婚配句/星学大成合婚法句/天步真原相位句）
    // 全语料库无明文，《天步真原》提要明言「専推日月交食」系交食推步专著，
    // 与合婚相位无关，系伪引——换锚语料内可考原文 + 诚实标注自建方法论。
    "《果老星宗》恶居妻位诀：妻宫若见恶星来，定主其妻见祸灾；若是姻缘无克战，也教琴瑟不和谐（夫妻宫星曜吉凶影响婚姻）",
    "《星学大成》度主论：昼生人看命度主，夜生人看身度主（命度主/身度主为论命核心）",
    "相位合参法为 developer_note 自建方法论：西法经明末穆尼阁传入（《天步真原》），但语料本为交食推步专著，无相位合婚明文，相位容差与权重系数皆系自定",
  ];

  // ── 1. 同名行星相位（太阳对太阳、太阴对太阴…） ──
  const aStars = Object.values(a.stars ?? {});
  const bStars = Object.values(b.stars ?? {});
  for (const sa of aStars) {
    if (!sa?.name || !STAR_WUXING[sa.name]) continue;
    const sb = bStars.find(s => s.name === sa.name);
    if (!sb) continue;
    const asp = aspectBetween(sa.longitude, sb.longitude);
    if (asp.type) {
      stats[asp.type] += 1;
      // B3979：星权重缺表 ⇒ 0（该相位不计分），不再兜 1（“标准权重”会让未登记的星照样加分）
      const weight = STAR_WEIGHT[sa.name] ?? 0;
      const delta = Math.round(ASPECT_SCORE[asp.type] * weight);
      const isGood = delta > 0;
      aspects.push(`${sa.name}与${sa.name}${ASPECT_DESC[asp.type]}（容差${asp.orb.toFixed(1)}°）${isGood ? "，吉" : "，需磨合"}`);
    }
  }

  // ── 2. 跨星相位：甲方金星/木星 vs 乙方太阳/太阴（婚恋关键相位） ──
  const keyPairs: [string, string][] = [
    ['金星', '太阳'], ['金星', '太阴'], ['木星', '太阳'], ['木星', '太阴'],
    ['太阳', '金星'], ['太阴', '金星'], ['太阳', '木星'], ['太阴', '木星'],
  ];
  const aByName = new Map(aStars.map(s => [s.name, s]));
  const bByName = new Map(bStars.map(s => [s.name, s]));
  for (const [saName, sbName] of keyPairs) {
    const sa = aByName.get(saName);
    const sb = bByName.get(sbName);
    if (!sa || !sb) continue;
    const asp = aspectBetween(sa.longitude, sb.longitude);
    if (asp.type) {
      const isGood = asp.type === 'he' || asp.type === 'gong';
      aspects.push(`甲方${saName}与乙方${sbName}${ASPECT_DESC[asp.type]}（容差${asp.orb.toFixed(1)}°）${isGood ? "，婚恋吉相" : "，需磨合"}`);
    }
  }

  // ── 3. 行星入对方宫位（B313 语义修复）──
  // 旧实现直接取星曜 derivedHouse（相对【本人】命宫的事项宫名）冒充对方宫位，
  // 例：甲太阳落甲自己夫妻宫即被误标为「入乙方夫妻宫」——与乙方实际夫妻宫地支无关。
  // 正确语义：甲星地支宫 == 乙方 palaces[宫名].branchPalace 才算入乙方宫。
  const keyHouses = ['命宫', '夫妻', '福德', '官禄'];
  const houseBranch = (chart: AstroChart, house: string): string | undefined =>
    chart.palaces?.[house]?.branchPalace;
  for (const house of keyHouses) {
    const bBranch = houseBranch(b, house);
    if (!bBranch) continue;
    for (const sa of aStars) {
      if (!sa?.name || sa.palaceName !== bBranch) continue;
      crossHouse.push(`甲方${sa.name}入乙方${house}宫（地支${bBranch}，黄经${sa.longitude.toFixed(1)}°），对乙方${house}宫有${STAR_WUXING[sa.name] ?? '（该星五行未收录）'}气之影响`);
    }
    const aBranch = houseBranch(a, house);
    if (!aBranch) continue;
    for (const sb of bStars) {
      if (!sb?.name || sb.palaceName !== aBranch) continue;
      crossHouse.push(`乙方${sb.name}入甲方${house}宫（地支${aBranch}，黄经${sb.longitude.toFixed(1)}°），对甲方${house}宫有${STAR_WUXING[sb.name] ?? '（该星五行未收录）'}气之影响`);
    }
  }

  // ── 4. 命度主/命宫主五行生克 ──
  let mingDuRelation = "无命度主信息";
  const aMingDu = a.mingDuRuler;
  const bMingDu = b.mingDuRuler;
  if (aMingDu && bMingDu) {
    const aEl = STAR_WUXING[aMingDu] ?? null;
    const bEl = STAR_WUXING[bMingDu] ?? null;
    if (aEl && bEl) {
      if (aEl === bEl) mingDuRelation = `双方命度主同属${aEl}，五行比和，性情相近`;
      else if (SHENG[aEl] === bEl || SHENG[bEl] === aEl) mingDuRelation = `甲方命度主${aMingDu}（${aEl}）与乙方命度主${bMingDu}（${bEl}）相生，福泽相济（《星学大成》合婚）`;
      else mingDuRelation = `甲方命度主${aMingDu}（${aEl}）与乙方命度主${bMingDu}（${bEl}）相克，需相互包容`;
    }
  }

  let mingGongRelation = "无命宫主信息";
  const aMG = a.mingGongRuler;
  const bMG = b.mingGongRuler;
  if (aMG && bMG) {
    const aEl = STAR_WUXING[aMG] ?? null;
    const bEl = STAR_WUXING[bMG] ?? null;
    if (aEl && bEl) {
      if (aEl === bEl) mingGongRelation = `双方命宫主同属${aEl}，同气相求`;
      else if (SHENG[aEl] === bEl || SHENG[bEl] === aEl) mingGongRelation = `命宫主${aMG}（${aEl}）与${bMG}（${bEl}）相生，夫妇相得益彰（《果老星宗》）`;
      else mingGongRelation = `命宫主${aMG}（${aEl}）与${bMG}（${bEl}）相克，性格互补但需调和`;
    }
  }

  // 身度主对照
  let shenDuNote = "无身度主信息";
  if (a.shenDuRuler && b.shenDuRuler) {
    if (a.shenDuRuler === b.shenDuRuler) shenDuNote = `双方身度主同为${a.shenDuRuler}，身心相通`;
    else shenDuNote = `双方身度主（${a.shenDuRuler} / ${b.shenDuRuler}）不同，习性有异，互补共存`;
  }

  // ── 5. 维度分 ──
  let attraction = 60;
  let harmony = 55;
  let growth = 55;

  // 吸引力：吉相位 + 日月金木（B313 修复：加成仅对吉相位生效——
  // 旧实现对含金星/太阴/木星的【凶相位】条目也加分，方向矛盾）
  const goodAspects = aspects.filter(x => !x.includes('需磨合'));
  attraction += stats.he * 6 + stats.gong * 4;
  attraction -= stats.chong * 8 + stats.xing * 5;
  attraction += goodAspects.filter(x => x.includes('金星') || x.includes('太阴')).length * 3;

  // 和谐度：命度主/命宫主相生 + 无冲刑
  if (mingDuRelation.includes('相生') || mingDuRelation.includes('比和')) harmony += 12;
  if (mingDuRelation.includes('相克')) harmony -= 10;
  if (mingGongRelation.includes('相生') || mingGongRelation.includes('同气')) harmony += 10;
  if (mingGongRelation.includes('相克')) harmony -= 8;
  harmony -= stats.chong * 3 + stats.xing * 2;

  // 成长：入对方官禄/福德 + 木星互动（吉相位限定）
  growth += crossHouse.filter(x => x.includes('官禄') || x.includes('福德')).length * 4;
  growth += goodAspects.filter(x => x.includes('木星')).length * 4;

  const score = Math.round(Math.max(0, Math.min(100, attraction * 0.4 + harmony * 0.35 + growth * 0.25)));

  return {
    score,
    aspects,
    crossHouse,
    mingDuRelation,
    mingGongRelation,
    shenDuNote,
    stats,
    dimensions: {
      attraction: Math.max(0, Math.min(100, Math.round(attraction))),
      harmony: Math.max(0, Math.min(100, Math.round(harmony))),
      growth: Math.max(0, Math.min(100, Math.round(growth))),
    },
    basis,
  };
}
