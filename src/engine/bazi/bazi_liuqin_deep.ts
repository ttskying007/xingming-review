/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 六亲详析深化模块 (Deep Six-Relatives Analysis Module)
 *
 * 当前六亲仅基于五行有无的简单判断。增强为：
 *   - 结合宫位（年=祖/月=父母兄弟/日=配偶/时=子女）
 *   - 结合十神在对应宫位的状态
 *   - 结合大运对六亲宫位的影响
 *   - 生成更详细的六亲分析文本
 *
 * 参考：《子平真诠》《三命通会》六亲论断
 */

import {
  type BaziChart,
  getTenGod,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import type { BaziScoring } from './bazi_scoring.ts';
import { CLASH_MAP, TIANGAN } from '../constants.ts';
import { getElement, elementThatGeneratesMe } from './bazi_wuxing_utils.ts';
import { LU_MAP, analyzeZhiPositionRelations } from './bazi_scoring.ts';

/** 统计四柱（干+支藏干）中某五行出现次数 */
function countElementInChart(chart: BaziChart, el: string): number {
  let n = 0;
  for (const g of [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan]) {
    if (getElement(g) === el) n++;
  }
  for (const z of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) {
    for (const cg of (ZHI_CANG_GAN[z] || [])) {
      if (getElement(cg) === el) n++;
    }
  }
  return n;
}

/** 统计四柱（干+支藏干，排除日主自身）中目标十神出现次数 */
function countTenGodInChart(chart: BaziChart, dayGan: string, gods: string[]): number {
  let n = 0;
  for (const g of [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan]) {
    if (g === dayGan) continue; // 日主自身不计（比劫/枭等数量判需排除）
    if (gods.includes(getTenGod(dayGan, g))) n++;
  }
  for (const z of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) {
    for (const cg of (ZHI_CANG_GAN[z] || [])) {
      if (gods.includes(getTenGod(dayGan, cg))) n++;
    }
  }
  return n;
}

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface LiuqinDetail {
  /** 六亲类别 */
  relative: string;
  /** 对应宫位 */
  palace: string;
  /** 对应十神 */
  tenGod: string;
  /** 宫位状态 */
  palaceStatus: string;
  /** 十神状态 */
  starStatus: string;
  /** 大运影响 */
  dayunImpact: string;
  /** 详细分析文本 */
  reading: string;
  /** 评分（0-100） */
  score: number;
}

export interface LiuqinDeepResult {
  /** 祖父（年柱） */
  grandparent: LiuqinDetail;
  /** 父母（月柱） */
  parent: LiuqinDetail;
  /** 兄弟（月柱+比劫） */
  sibling: LiuqinDetail;
  /** 配偶（日支） */
  spouse: LiuqinDetail;
  /** 子女（时柱） */
  children: LiuqinDetail;
  /** 综合六亲评分 */
  overallScore: number;
  /** 综合批断 */
  summary: string;
}

// ═══════════════════════════════════════════
// 宫位与六亲对应
// ═══════════════════════════════════════════

/** 六亲十神对应表（男命/女命）——六亲之更定（《千里命稿》引命理约言）：
 *  「（六）子：男女命，皆以我生之伤官食神为子」（B212 修正旧法官杀为子的谬误）；
 *  夫：克我之官杀；妻：所克之财；父母：生我之印；兄弟：同我之比劫。*/
const LIUQIN_TENGOD: Record<string, { male: string[]; female: string[] }> = {
  '祖父': { male: ['偏财', '偏印'], female: ['偏财', '偏印'] },
  '父母': { male: ['正印', '偏印'], female: ['正印', '偏印'] },
  '兄弟': { male: ['比肩', '劫财'], female: ['比肩', '劫财'] },
  '配偶': { male: ['正财', '偏财'], female: ['正官', '七杀'] },
  '子女': { male: ['食神', '伤官'], female: ['食神', '伤官'] }, // 男女皆我生之食伤（韦明文，旧法官杀误）
};

// ═══════════════════════════════════════════
// 核心分析函数
// ═══════════════════════════════════════════

/**
 * 六亲详析主函数
 * @param chart 八字命盘
 * @param gender 性别
 * @param scoring 五维评分（可选）
 */
export function analyzeLiuqinDeep(
  chart: BaziChart,
  gender: string = '男',
  scoring?: BaziScoring,
): LiuqinDeepResult {
  const dayGan = chart.day.gan;
  const isMale = gender === '男' || gender === '乾造';

  // 1. 祖父（年柱）
  const grandparent = analyzeRelative(
    chart, dayGan, isMale, '祖父',
    chart.year, '年柱',
    LIUQIN_TENGOD['祖父'][isMale ? 'male' : 'female'],
    scoring,
  );

  // 2. 父母（月柱）
  const parent = analyzeRelative(
    chart, dayGan, isMale, '父母',
    chart.month, '月柱',
    LIUQIN_TENGOD['父母'][isMale ? 'male' : 'female'],
    scoring,
  );

  // 3. 兄弟（月柱+比劫星）
  const sibling = analyzeRelative(
    chart, dayGan, isMale, '兄弟',
    chart.month, '月柱',
    LIUQIN_TENGOD['兄弟'][isMale ? 'male' : 'female'],
    scoring,
  );

  // 4. 配偶（日支）
  const spouse = analyzeRelative(
    chart, dayGan, isMale, '配偶',
    chart.day, '日柱',
    LIUQIN_TENGOD['配偶'][isMale ? 'male' : 'female'],
    scoring,
  );

  // 5. 子女（时柱）
  const children = analyzeRelative(
    chart, dayGan, isMale, '子女',
    chart.hour, '时柱',
    LIUQIN_TENGOD['子女'][isMale ? 'male' : 'female'],
    scoring,
  );

  // 综合评分
  const scores = [grandparent.score, parent.score, sibling.score, spouse.score, children.score];
  const overallScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);

  // 综合批断
  const summary = generateLiuqinSummary(grandparent, parent, sibling, spouse, children);

  return {
    grandparent,
    parent,
    sibling,
    spouse,
    children,
    overallScore,
    summary,
  };
}

/**
 * 分析单个六亲
 */
function analyzeRelative(
  chart: BaziChart,
  dayGan: string,
  isMale: boolean,
  relative: string,
  pillar: { gan: string; zhi: string },
  palaceName: string,
  targetGods: string[],
  scoring?: BaziScoring,
): LiuqinDetail {
  const dayElement = getElement(dayGan);

  // 宫位状态分析
  const palaceStatus = analyzePalaceStatus(chart, pillar, relative);

  // 十神状态分析
  const starStatus = analyzeStarStatus(chart, dayGan, targetGods, relative);

  // 大运影响
  const dayunImpact = analyzeDayunImpactOnPalace(chart, dayGan, pillar, targetGods);

  // 宫位与十神的配合
  const palaceZhi = pillar.zhi;
  const palaceCangs = ZHI_CANG_GAN[palaceZhi] || [];
  const palaceCangGods = palaceCangs.map(cg => getTenGod(dayGan, cg));
  const hasTargetGodInPalace = palaceCangGods.some(g => targetGods.includes(g));

  // 六冲检查
  const clashed = CLASH_MAP[palaceZhi];
  const otherZhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]
    .filter(z => z !== palaceZhi);
  const isClashed = clashed && otherZhis.includes(clashed);

  // 生成详细分析文本
  const readingParts: string[] = [];
  readingParts.push(`【${relative}·${palaceName}】`);

  // 宫位论断
  readingParts.push(palaceStatus);

  // 十神论断
  readingParts.push(starStatus);

  // 宫位内十神
  if (hasTargetGodInPalace) {
    const matchedGod = palaceCangGods.find(g => targetGods.includes(g));
    readingParts.push(`${relative}星${matchedGod}入${palaceName}宫位，主${relative}缘分深厚。`);
  } else {
    readingParts.push(`${relative}星未入${palaceName}宫位，${relative}缘分需待大运流年补之。`);
  }

  // 冲合影响
  if (isClashed) {
    readingParts.push(`${palaceName}地支逢冲，主${relative}关系有波动或距离疏远。`);
  }

  // 大运影响
  if (dayunImpact) {
    readingParts.push(dayunImpact);
  }

  // 评分
  let score = 60;
  if (hasTargetGodInPalace) score += 15;
  if (!isClashed) score += 10;
  if (isClashed) score -= 15;
  // 十神旺度
  const allStems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const allGans = [...allStems, ...palaceCangs];
  const godCount = allGans.filter(g => targetGods.includes(getTenGod(dayGan, g))).length;
  if (godCount >= 2) score += 10;
  if (godCount === 0) score -= 10;

  // ── B212 喜忌耦合（六亲判法核心：《千里命稿》评断篇明文——
  // 「日支藏财，然非喜神，妻乃中道」「伤食亦非喜见，故前虽有子已丧」「劫财为用，宜其长兄二兄皆有名」）──
  // 六亲星五行是否为喜用/忌神，决定该亲缘分吉凶方向。
  const mainGodEl = (() => {
    for (const g of TIANGAN) {
      if (getTenGod(dayGan, g) === targetGods[0]) return getElement(g);
    }
    return '';
  })();
  const xiEls = scoring?.xiElements || [];
  const jiEls = scoring?.jiElements || [];
  let starCoupled = false;
  if (mainGodEl && (xiEls.includes(mainGodEl) || jiEls.includes(mainGodEl))) {
    starCoupled = true;
    if (xiEls.includes(mainGodEl)) {
      score += 12;
      readingParts.push(`${relative}星属${mainGodEl}为喜用，主得${relative}之力。`);
    } else {
      score -= 12;
      readingParts.push(`${relative}星属${mainGodEl}为忌神，主${relative}缘有损。`);
    }
  }

  // ── B212 结构特判（六亲篇明文条件句，结构优先于喜忌耦合）──
  if (relative === '子女') {
    const dayEl = getElement(dayGan);
    const waterCount = countElementInChart(chart, '水');
    // 六亲篇「金寒水冷，无子」「水泛木浮，无子」+潘例实证「金寒水盛则无子」。
    // 水泛木浮须无火透干（火暖局则水不泛木不漂，王例丙火食神吐秀吐吉判校准）
    const fireStemExposed = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan]
      .some(g => getElement(g) === '火');
    if ((dayEl === '金' && waterCount >= 3)
      || (dayEl === '木' && waterCount >= 3 && !fireStemExposed)) {
      score = Math.min(score, 40);
      readingParts.push(dayEl === '金'
        ? '金寒水冷，子息难求（六亲篇明文）。'
        : '水泛木浮，子息难求（六亲篇明文）。');
    }
  }
  if (relative === '父母') {
    // 六亲篇「印带贵气（如印受官生，或印兼贵人，或印为用神）父母荣显」——
    // 印受官生：印星透干（有力方受生，潘例土印不透不判——「土印化水」被旺水反乘不贵）
    // 且官杀星在局且官杀五行生印五行
    const yinStemExposed = [chart.year.gan, chart.month.gan, chart.hour.gan]
      .some(g => targetGods.includes(getTenGod(dayGan, g)));
    const yinEl = mainGodEl;
    if (yinEl && yinStemExposed) {
      const hasGuanSheng = [chart.year.gan, chart.month.gan, chart.hour.gan].some(g => {
        const god = getTenGod(dayGan, g);
        if (!['正官', '七杀'].includes(god)) return false;
        return elementThatGeneratesMe(yinEl) === getElement(g);
      }) || [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].some(z => {
        const cg = (ZHI_CANG_GAN[z] || [])[0];
        if (!cg) return false;
        const god = getTenGod(dayGan, cg);
        if (!['正官', '七杀'].includes(god)) return false;
        return elementThatGeneratesMe(yinEl) === getElement(cg);
      });
      if (hasGuanSheng) {
        score += 12;
        readingParts.push('印受官生，印带贵气，主父母荣显（六亲篇明文）。');
      }
    }
  }
  if (relative === '配偶' && pillar === chart.day) {
    // 蒋例明文「日支坐禄，中馈尚贤」——日主禄位坐于日支，配偶得力
    if (LU_MAP[dayGan] === pillar.zhi) {
      score += 10;
      readingParts.push('日支坐禄，配偶得力（《千里命稿》「日支坐禄，中馈尚贤」）。');
    }
    // ── B219 日支逢冲刑克明文（六亲篇·妻之不吉/夫之刑克）——
    // 男命「日支被冲，妻室丧亡」；女命「日支为官逢冲，夫难偕老」。
    // 冲采 B217 紧贴口径（月-日/日-时相邻位冲），间隔不作论。
    // 诚实注记：明文无例证校准，cap 40 沿用同节克夫族已验证口径，后续例证若示过严再调。
    {
      const dayPos = 2;
      const chongOnDay = analyzeZhiPositionRelations(
        [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi],
      ).some((e) => e.type === '冲' && (e.i === dayPos || e.j === dayPos));
      if (chongOnDay) {
        const zhiMain = (ZHI_CANG_GAN[pillar.zhi] || [])[0];
        const isGuanZhi = !isMale && zhiMain && getTenGod(dayGan, zhiMain) === '正官';
        if (isMale) {
          score = Math.min(score, 40);
          readingParts.push('日支被冲，妻室有损（六亲篇妻之不吉明文「日支被冲，妻室丧亡」）。');
        } else if (isGuanZhi) {
          score = Math.min(score, 40);
          readingParts.push('日支为官逢冲，夫难偕老（六亲篇夫之刑克明文）。');
        }
      }
    }
    // 六亲篇夫之刑克明文「食神多，官星微，有印绶，遇财星，必克夫」
    if (!isMale) {
      const shishangCount = countTenGodInChart(chart, dayGan, ['食神', '伤官']);
      const guanStems = [chart.year.gan, chart.month.gan, chart.hour.gan]
        .filter(g => ['正官', '七杀'].includes(getTenGod(dayGan, g))).length;
      const hasYin = countTenGodInChart(chart, dayGan, ['正印', '偏印']) > 0;
      const hasCai = countTenGodInChart(chart, dayGan, ['正财', '偏财']) > 0;
      if (shishangCount >= 3 && guanStems <= 1 && hasYin && hasCai) {
        score = Math.min(score, 40);
        readingParts.push('食神多而官星微，有印绶遇财星，夫星受制恐有刑克（六亲篇夫之刑克明文）。');
      }
    }
  }
  if (relative === '兄弟') {
    const ws = scoring?.wangshuaiScore ?? 50;
    // 六亲篇「比劫应扶而不得扶，或应抑而不得抑，兄弟非稀少，即枯涩」——
    // ① 比劫柱数≤1（不含日主）→兄弟稀少（潘例「劫比稀少终鲜四季」明文判词）
    const biJieCount = countTenGodInChart(chart, dayGan, ['比肩', '劫财']);
    if (biJieCount <= 1) {
      score = Math.min(score, 48);
      readingParts.push('比劫稀少，兄弟非稀少即枯涩（六亲篇明文）。');
    } else if (ws < 40 && biJieCount <= 2) {
      // ② 日主弱（应扶）而比劫仅余气微根（陆例「劫财无力，弱弟早夭」）
      score = Math.min(score, 48);
      readingParts.push('日主弱而比劫无力，应扶而不得扶，兄弟非稀少即枯涩（六亲篇明文）。');
    }
    // ③ 六亲篇「身旺逢枭，劫重无官，独自主持」——官杀不透为「无官」
    const guanStemExposed = [chart.year.gan, chart.month.gan, chart.hour.gan]
      .some(g => ['正官', '七杀'].includes(getTenGod(dayGan, g)));
    const xiaoCount = countTenGodInChart(chart, dayGan, ['偏印']);
    if (ws >= 55 && xiaoCount >= 2 && biJieCount >= 3 && !guanStemExposed) {
      score = Math.min(score, 48);
      readingParts.push('身旺逢枭，劫重无官，独自主持，兄弟缘薄（六亲篇明文）。');
    }
  }

  score = Math.max(10, Math.min(100, score));

  return {
    relative,
    palace: palaceName,
    tenGod: targetGods.join('/'),
    palaceStatus,
    starStatus,
    dayunImpact,
    reading: readingParts.join(''),
    score,
  };
}

/**
 * 分析宫位状态
 */
function analyzePalaceStatus(
  chart: BaziChart,
  pillar: { gan: string; zhi: string },
  relative: string,
): string {
  const zhi = pillar.zhi;
  const gan = pillar.gan;
  const parts: string[] = [];

  // 宫位天干十神
  const dayGan = chart.day.gan;
  if (gan !== dayGan) {
    const ganGod = getTenGod(dayGan, gan);
    parts.push(`${relative}宫天干透${ganGod}，`);
    if (['正官', '正印', '正财', '食神'].includes(ganGod)) {
      parts.push(`为吉神，主${relative}方面顺遂。`);
    } else if (['七杀', '伤官', '劫财'].includes(ganGod)) {
      parts.push(`为凶神，主${relative}方面多有波折。`);
    } else {
      parts.push(`影响中性。`);
    }
  }

  // 宫位纳音
  const nayin = pillar.gan + pillar.zhi;
  parts.push(`宫位干支为${nayin}。`);

  return parts.join('');
}

/**
 * 分析十神状态
 */
function analyzeStarStatus(
  chart: BaziChart,
  dayGan: string,
  targetGods: string[],
  relative: string,
): string {
  const allStems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const allCangs: string[] = [];
  for (const zhi of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) {
    allCangs.push(...(ZHI_CANG_GAN[zhi] || []));
  }
  const allGans = [...allStems, ...allCangs];
  const gods = allGans.map(g => getTenGod(dayGan, g));

  const mainGod = targetGods[0]; // 正星
  const count = gods.filter(g => targetGods.includes(g)).length;
  const mainCount = gods.filter(g => g === mainGod).length;

  if (mainCount >= 2) {
    return `${relative}星${mainGod}旺透（出现${mainCount}次），主${relative}能力强、缘分深厚。`;
  } else if (mainCount === 1) {
    return `${relative}星${mainGod}一位清透，主${relative}关系正常。`;
  } else if (count > 0) {
    return `${relative}以副星出现，力量稍逊，${relative}缘分需培养。`;
  } else {
    return `${relative}星不显，主${relative}缘分淡薄，须待运中补之。`;
  }
}

/**
 * 分析大运对六亲宫位的影响
 */
function analyzeDayunImpactOnPalace(
  chart: BaziChart,
  dayGan: string,
  pillar: { gan: string; zhi: string },
  targetGods: string[],
): string {
  const impacts: string[] = [];

  for (const luck of chart.majorLucks) {
    const luckGan = luck.ganzhi[0];
    const luckZhi = luck.ganzhi[1];
    const luckGod = getTenGod(dayGan, luckGan);

    // 大运天干为六亲星
    if (targetGods.includes(luckGod)) {
      impacts.push(`${luck.age}-${luck.age + 9}岁${luck.ganzhi}运走${luckGod}，${targetGods[0].replace('正', '').replace('偏', '')}星得力，此运利于${targetGods[0].includes('正') ? '正' : ''}${targetGods[0].replace('正', '').replace('偏', '')}。`);
    }

    // 大运地支冲宫位
    if (CLASH_MAP[luckZhi] === pillar.zhi) {
      impacts.push(`${luck.age}-${luck.age + 9}岁${luck.ganzhi}运冲宫位，此运${targetGods[0].replace('正', '').replace('偏', '')}关系多变动。`);
    }
  }

  return impacts.length > 0 ? `【大运影响】${impacts.slice(0, 3).join('')}` : '';
}

/**
 * 生成六亲综合批断
 */
function generateLiuqinSummary(
  grandparent: LiuqinDetail,
  parent: LiuqinDetail,
  sibling: LiuqinDetail,
  spouse: LiuqinDetail,
  children: LiuqinDetail,
): string {
  const parts: string[] = [];

  parts.push('【六亲总论】');

  // 排序评分
  const all = [grandparent, parent, sibling, spouse, children];
  const sorted = [...all].sort((a, b) => b.score - a.score);

  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  parts.push(`六亲缘分最佳者为${best.relative}（${best.score}分），最需关注者为${worst.relative}（${worst.score}分）。`);

  // 每位六亲简要
  for (const r of all) {
    parts.push(`${r.relative}：${r.reading}`);
  }

  return parts.join('');
}
