/**
 * 翻卦派风水引擎（辅星翻卦法/黄石公翻卦法）
 *
 * 核心算法：
 * 1. 根据纳甲起卦，确定坐山所属卦
 * 2. 翻出九星：贪狼、巨门、禄存、文曲、廉贞、武曲、破军、辅弼
 * 3. 九星配山水论吉凶
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';

// ===== 常量 =====

/** 九星名称及吉凶 */
const NINE_STARS_FG = [
  { name: '贪狼', luck: 'auspicious',   element: '木' },
  { name: '巨门', luck: 'auspicious',   element: '土' },
  { name: '禄存', luck: 'inauspicious', element: '土' },
  { name: '文曲', luck: 'inauspicious', element: '水' },
  { name: '廉贞', luck: 'inauspicious', element: '火' },
  { name: '武曲', luck: 'auspicious',   element: '金' },
  { name: '破军', luck: 'inauspicious', element: '金' },
  { name: '辅弼', luck: 'neutral',      element: '木' },
] as const;

/** 八卦三爻二进制编码（上/中/下 → bit2/bit1/bit0） */
const GUA_BIN: Record<string, number> = {
  '乾': 0b111, '兑': 0b110, '离': 0b101, '震': 0b100,
  '巽': 0b011, '坎': 0b010, '艮': 0b001, '坤': 0b000,
};

const BIN_GUA: Record<number, string> = Object.fromEntries(
  Object.entries(GUA_BIN).map(([k, v]) => [v, k]),
);

/** 二十四山纳甲（山 → 所属卦） */
const NAJIA: Record<string, string> = {
  '壬': '离', '子': '坎', '癸': '坎',
  '丑': '兑', '艮': '艮', '寅': '艮',
  '甲': '乾', '卯': '震', '乙': '震',
  '辰': '兑', '巽': '巽', '巳': '兑',
  '丙': '艮', '午': '离', '丁': '兑',
  '未': '震', '坤': '坤', '申': '坎',
  '庚': '震', '酉': '兑', '辛': '巽',
  '戌': '离', '乾': '乾', '亥': '乾',
};

/** 翻卦变爻顺序（辅星翻卦法）：上→中→下→中→上→中→下 */
const FLIP_ORDER = [0b100, 0b010, 0b001, 0b010, 0b100, 0b010, 0b001];

/** 后天八卦 → 方位 */
const GUA_DIR: Record<string, string> = {
  '坎': '北', '坤': '西南', '震': '东', '巽': '东南',
  '乾': '西北', '兑': '西', '艮': '东北', '离': '南',
};

// ===== 核心算法 =====

/** 辅星翻卦：从起始卦翻出九星对应卦 */
function flipStars(startGua: string): Record<string, { star: string; gua: string; dir: string; luck: string }> {
  const startBin = GUA_BIN[startGua];
  if (startBin === undefined) return {};

  const result: Record<string, { star: string; gua: string; dir: string; luck: string }> = {};
  let current = startBin;

  // 辅弼为伏位（起始卦本身）
  result[startGua] = {
    star: '辅弼',
    gua: startGua,
    dir: GUA_DIR[startGua] || '中',
    luck: 'neutral',
  };

  for (let i = 0; i < FLIP_ORDER.length; i++) {
    current ^= FLIP_ORDER[i];
    const gua = BIN_GUA[current];
    if (!gua) continue;
    const starInfo = NINE_STARS_FG[i];
    result[gua] = {
      star: starInfo.name,
      gua,
      dir: GUA_DIR[gua] || '中',
      luck: starInfo.luck,
    };
  }

  return result;
}

/** 评估翻卦结果 */
function evaluateFangua(
  starMap: Record<string, { star: string; dir: string; luck: string }>,
  sitting: string,
  facing: string,
  /**
   * B5618：起始卦是否真的解析出来了。false ⇒ `starMap` 是**按坎起翻**的，
   * 由此推出的「贪狼方宜来水」「武曲方宜高大」属于**虚构星位**，不能当结论说。
   */
  startResolved = true,
): {
  score: number;
  auspicious: string[];
  inauspicious: string[];
  recommendations: string[];
} {
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const recommendations: string[] = [];
  let score = 50;

  for (const [, info] of Object.entries(starMap)) {
    if (info.luck === 'auspicious') {
      auspicious.push(`${info.dir}方（${info.star}）`);
      score += 4;
    } else if (info.luck === 'inauspicious') {
      inauspicious.push(`${info.dir}方（${info.star}）`);
      score -= 3;
    }
  }

  // 坐山方宜吉星
  /**
   * B3874：**兜底值不许直接决定吉凶与加减分**（B3863–B3868 同类，本处落在翻卦派）。
   * `NAJIA[sitting] || '坎'` ⇒ 山名不认识时按坎卦翻星 ⇒ 可能凭空 +10/−8。
   * 现在先判解析成功，缺数据只写一句"无法判定"，不动分。
   */
  const sitGuaRaw = NAJIA[sitting];
  const sitGua = sitGuaRaw ?? '坎';
  const sitInfo = sitGuaRaw ? starMap[sitGua] : undefined;
  if (sitInfo) {
    recommendations.push(`坐山${sitting}（${sitGua}卦）翻得${sitInfo.star}（${sitInfo.dir}方）`);
    if (sitInfo.luck === 'auspicious') {
      score += 10;
      recommendations.push('坐山得吉星，龙气旺盛');
    } else if (sitInfo.luck === 'inauspicious') {
      score -= 8;
      recommendations.push('坐山得凶星，宜通过理气调整');
    }
  }

  // 朝向方宜吉星
  const facGuaRaw = NAJIA[facing];
  const facGua = facGuaRaw ?? '离';
  const facInfo = facGuaRaw ? starMap[facGua] : undefined;
  if (facInfo) {
    recommendations.push(`朝向${facing}（${facGua}卦）翻得${facInfo.star}（${facInfo.dir}方）`);
    if (facInfo.luck === 'auspicious') {
      score += 8;
      recommendations.push('朝向得吉星，明堂开阔');
    } else if (facInfo.luck === 'inauspicious') {
      score -= 6;
      recommendations.push('朝向得凶星，门前宜设化煞之物');
    }
  }

  // 贪狼方宜来水（B5618：起始卦未解析 ⇒ 星位是虚构的，不输出结论）
  if (!startResolved) {
    recommendations.push('坐向未解析，八星分布按坎起翻，贪狼/武曲方位不作判定（补填坐向后重算）');
  } else {
    const tanlangEntry = Object.entries(starMap).find(([, v]) => v.star === '贪狼');
    if (tanlangEntry) {
      recommendations.push(`${tanlangEntry[1].dir}方为贪狼位，宜来水或开门`);
    }

    // 武曲方宜高大
    const wuquEntry = Object.entries(starMap).find(([, v]) => v.star === '武曲');
    if (wuquEntry) {
      recommendations.push(`${wuquEntry[1].dir}方为武曲位，宜高大建筑`);
    }
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    auspicious,
    inauspicious,
    recommendations,
  };
}

// ===== 插件导出 =====

/**
 * B5618 —— **翻卦起始卦未解析 ⇒ 按「坎」起翻**必须留痕（B3859/B5615/B5616/B5617 同族）。
 * B3874 只守住了"坐/向两星不加减分"，但 `starDistribution`（八星）与
 * 「贪狼方宜来水 / 武曲方宜高大」两条建议仍由虚构的坎卦翻出来。
 */
export const fanguaFallbacks: string[] = [];
const tracedFangua = (kind: string, key: unknown, fallback: string): string => {
  fanguaFallbacks.push(`${kind}:${String(key)}→${fallback}`);
  return fallback;
};

export const fanguaPlugin: FengshuiSchoolPlugin = {
  school: 'fangua',
  name: '翻卦派',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    // B5618：坐向缺了必须留痕（不再静默 子/午）
    const sittingInput = String(yangInput.sitting ?? '');
    const facingInput = String(yangInput.facing ?? '');
    const sittingResolved = Boolean(NAJIA[sittingInput]);
    const facingResolved = Boolean(NAJIA[facingInput]);
    const sitting = sittingResolved ? sittingInput : tracedFangua('sitting', sittingInput, '子');
    const facing = facingResolved ? facingInput : tracedFangua('facing', facingInput, '午');

    // B3874：同上（起点卦用于后续翻卦链，缺数据不该按坎起翻）
    /**
     * B5618：**起点卦必须从原始输入取**。旧写法先归一成「子/午」再查 `NAJIA`，
     * 于是 `sitGuaRaw` 永远命中 ⇒ B3874 的"缺数据不判吉凶"守卫是**死代码**（B5617 同型）。
     */
    const startGuaRaw = NAJIA[sittingInput];
    const startGua = startGuaRaw ?? tracedFangua('startGua', sittingInput, '坎');
    const starMap = flipStars(startGua);
    const startResolved = !!startGuaRaw;
    const result = evaluateFangua(
      starMap,
      sittingResolved ? sitting : sittingInput,
      facingResolved ? facing : facingInput,
      startResolved,
    );

    return {
      school: 'fangua',
      schoolName: '翻卦派',
      score: result.score,
      details: {
        startGua,
        starDistribution: starMap,
        /** B5618：起始卦来源（false ⇒ 八星分布按坎起翻，仅作参考） */
        startGuaProvenance: {
          source: startResolved ? 'input' : 'assumed',
          assumed: !startResolved,
        },
        sittingProvenance: {
          source: sittingResolved && facingResolved ? 'input' : 'assumed',
          assumed: !(sittingResolved && facingResolved),
          assumedSitting: !sittingResolved,
          assumedFacing: !facingResolved,
        },
        ...(startResolved && sittingResolved && facingResolved
          ? {}
          : {
              provenanceNote: `未提供坐向（坐山「${sittingInput || '空'}」/向「${facingInput || '空'}」），翻卦按坎起翻——八星分布与吉凶结论仅供参考`,
            }),
      },
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: [
        ...(startResolved && sittingResolved && facingResolved
          ? []
          : ['坐向未提供，本盘按坎起翻推演，翻卦吉凶结论仅供参照（补填坐向后重算）']),
        ...result.recommendations,
      ],
      passages: [
        '黄石公翻卦经',
        '地理铅弹子·翻卦法',
        '催官篇·卷一',
      ],
      sourceVerification: 'inferred',
    };
  },
};
