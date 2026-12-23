/**
 * 河洛风水引擎
 *
 * 核心算法：
 * 1. 河图数（1-6水/2-7火/3-8木/4-9金/5-10土）与方位配合
 * 2. 洛书数与后天八卦对应
 * 3. 先天八卦与后天八卦体用关系
 * 4. 坐山与朝向的河洛数配合吉凶
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { MOUNTAIN_WUXING, WUXING_SHENG, WUXING_KE } from '../constants';

// ===== 常量 =====

/** 河图数配五行 */
const HETU_WUXING: Record<number, string> = {
  1: '水', 6: '水', 2: '火', 7: '火',
  3: '木', 8: '木', 4: '金', 9: '金', 5: '土', 10: '土',
};

/** 后天八卦 → 洛书数 */
const BAGUA_LUOSHU: Record<string, number> = {
  '坎': 1, '坤': 2, '震': 3, '巽': 4, '中': 5,
  '乾': 6, '兑': 7, '艮': 8, '离': 9,
};

/** 先天八卦数 */
const BAGUA_XIANTIAN: Record<string, number> = {
  '乾': 1, '兑': 2, '离': 3, '震': 4,
  '巽': 5, '坎': 6, '艮': 7, '坤': 8,
};

/** 二十四山 → 八卦 */
const MOUNTAIN_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

/** 方位 → 后天八卦 */
const DIR_GUA: Record<string, string> = {
  '北': '坎', '南': '离', '东': '震', '西': '兑',
  '西北': '乾', '东南': '巽', '东北': '艮', '西南': '坤',
};

/** 河图生成数配对（生数→成数） */
const HETU_PAIRS: Record<string, [number, number]> = {
  '水': [1, 6], '火': [2, 7], '木': [3, 8], '金': [4, 9], '土': [5, 10],
};

// ===== 核心算法 =====

/** 计算坐山与朝向的河洛配合分数 */
function evaluateHeluoMatch(sitting: string, facing: string): {
  score: number;
  details: Record<string, unknown>;
  notes: string[];
} {
  /**
   * B3882：**卦名解析不出来时不许用默认洛书/先天数去算合数**（B3863–B3881 同类）。
   * 原来 `BAGUA_LUOSHU[gua] ?? 1/9` + `BAGUA_XIANTIAN[gua] ?? 6/1`：
   * 缺卦时这对数会凑出「洛书合数 10/5/15」⇒ **+15**、或「先天差 0/4」⇒ **+10** —— 缺数据变成加分。
   * 现在：坐/向卦任一未解析 ⇒ 跳过洛书与先天两段，并写入 `unresolved` 标记（详情可见）。
   */
  const sitGuaRaw = MOUNTAIN_TO_GUA[sitting];
  const facGuaRaw = MOUNTAIN_TO_GUA[facing];
  const sitGua = sitGuaRaw ?? '坎';
  const facGua = facGuaRaw ?? '离';
  const guaResolved = !!sitGuaRaw && !!facGuaRaw;

  const sitLuoshuRaw = BAGUA_LUOSHU[sitGua];
  const facLuoshuRaw = BAGUA_LUOSHU[facGua];
  const sitLuoshu = sitLuoshuRaw ?? 1;
  const facLuoshu = facLuoshuRaw ?? 9;

  const sitXiantianRaw = BAGUA_XIANTIAN[sitGua];
  const facXiantianRaw = BAGUA_XIANTIAN[facGua];
  const sitXiantian = sitXiantianRaw ?? 6;
  const facXiantian = facXiantianRaw ?? 1;

  const sitWuxing = MOUNTAIN_WUXING[sitting] || '水';
  const facWuxing = MOUNTAIN_WUXING[facing] || '火';

  const notes: string[] = [];
  let score = 50;

  // 1. 洛书数配合（坐与朝向洛书数之和）
  const luoshuSum = sitLuoshu + facLuoshu;
  if (!guaResolved) {
    notes.push('坐/向卦名未解析 ⇒ 洛书合数与先天体用不判定（不作吉凶加分）');
  } else if (luoshuSum === 10 || luoshuSum === 5 || luoshuSum === 15) {
    score += 15;
    notes.push(`坐${sitLuoshu}向${facLuoshu}，洛书合数${luoshuSum}，合河图生成数`);
  } else if (luoshuSum % 5 === 0) {
    score += 8;
    notes.push(`坐${sitLuoshu}向${facLuoshu}，洛书合数${luoshuSum}，五行土数，中宫和合`);
  }

  // 2. 先天八卦体用关系
  const xiantianDiff = Math.abs(sitXiantian - facXiantian);
  if (!guaResolved) {
    // 已在上面记过一条说明，这里不重复加分/减分
  } else if (xiantianDiff === 4 || xiantianDiff === 0) {
    score += 10;
    notes.push('先天数配合良好（体用相生）');
  } else if (xiantianDiff === 1 || xiantianDiff === 7) {
    score -= 5;
    notes.push('先天数体用相克，需注意化解');
  }

  // 3. 坐山与朝向五行生克
  // B5617：本段此前**没有** guaResolved 守卫 —— 缺卦时会拿兜底「水/火」判出 ±12/±10，
  // 正是 B3882 说的"缺数据变成加分"。现在缺卦整段跳过（不判吉凶）。
  if (!guaResolved) {
    // 缺卦：五行生克与河图生成数两段都不判定（notes 已在上面记过）
  } else if (WUXING_SHENG[sitWuxing] === facWuxing) {
    score += 12;
    notes.push(`坐${sitWuxing}生向${facWuxing}（坐生向），龙气旺盛`);
  } else if (WUXING_SHENG[facWuxing] === sitWuxing) {
    score += 8;
    notes.push(`向${facWuxing}生坐${sitWuxing}（向生坐），水聚明堂`);
  } else if (WUXING_KE[sitWuxing] === facWuxing) {
    score -= 5;
    notes.push(`坐${sitWuxing}克向${facWuxing}，龙克水，需观水口`);
  } else if (WUXING_KE[facWuxing] === sitWuxing) {
    score -= 10;
    notes.push(`向${facWuxing}克坐${sitWuxing}（水克龙），不利，宜调整`);
  } else {
    notes.push(`坐${sitWuxing}向${facWuxing}，五行关系平和`);
  }

  // 4. 河图生成数配合
  if (guaResolved) for (const [wx, [sheng, cheng]] of Object.entries(HETU_PAIRS)) {
    if ((sitLuoshu === sheng && facLuoshu === cheng) ||
        (sitLuoshu === cheng && facLuoshu === sheng)) {
      score += 10;
      notes.push(`坐向配合河图${wx}局（${sheng}-${cheng}），生成数相合`);
      break;
    }
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    details: {
      /** B3882：false ⇒ 洛书合数/先天体用两段被跳过（缺卦不判吉凶） */
      guaResolved,
      sittingGua: sitGua,
      facingGua: facGua,
      sittingLuoshu: sitLuoshu,
      facingLuoshu: facLuoshu,
      sittingXiantian: sitXiantian,
      facingXiantian: facXiantian,
      sittingWuxing: sitWuxing,
      facingWuxing: facWuxing,
    },
    notes,
  };
}

// ===== 九宫河洛分析 =====

/** 九宫方位信息 */
const NINE_PALACES: ReadonlyArray<{
  position: string;
  gua: string;
  luoshu: number;
  wuxing: string;
}> = [
  { position: '中宫', gua: '中', luoshu: 5, wuxing: '土' },
  { position: '乾宫', gua: '乾', luoshu: 6, wuxing: '金' },
  { position: '兑宫', gua: '兑', luoshu: 7, wuxing: '金' },
  { position: '艮宫', gua: '艮', luoshu: 8, wuxing: '土' },
  { position: '离宫', gua: '离', luoshu: 9, wuxing: '火' },
  { position: '坎宫', gua: '坎', luoshu: 1, wuxing: '水' },
  { position: '坤宫', gua: '坤', luoshu: 2, wuxing: '土' },
  { position: '震宫', gua: '震', luoshu: 3, wuxing: '木' },
  { position: '巽宫', gua: '巽', luoshu: 4, wuxing: '木' },
];

/** 河图数（洛书数 → 对应河图生成数） */
function getHetuNumber(luoshu: number): number {
  // 洛书数 → 河图生成数配对
  // 1→6(水), 2→7(火), 3→8(木), 4→9(金), 5→10(土)
  // 6→1(水), 7→2(火), 8→3(木), 9→4(金)
  if (luoshu <= 5) return luoshu + 5;
  return luoshu - 5;
}

function getHetuWuxing(hetuNum: number): string {
  return HETU_WUXING[hetuNum] || '土';
}

/**
 * 九宫各方位的河洛分析
 * - 九宫配洛书数（中5, 乾6, 兑7, 艮8, 离9, 坎1, 坤2, 震3, 巽4）
 * - 各宫位河图生成数配合（1-6水, 2-7火, 3-8木, 4-9金, 5-10土）
 * - 坐向宫位的河洛数理关系
 * - 各宫位间的生克关系评估
 */
function analyzeNinePalacesHeluo(sitting: string, facing: string): {
  palaces: Array<{
    position: string;
    hetuNumber: number;
    luoshuNumber: number;
    wuxing: string;
    auspicious: boolean;
    notes: string;
  }>;
  overallHarmony: number;
  /** false ⇒ 坐/向卦未解析，九宫河洛**不作判定**（空数组 + 0 分会被读成"和谐度 0%"） */
  resolved: boolean;
} {
  /**
   * B5617：与 `evaluateHeluoMatch`（B3882）同族——九宫河洛这条路径此前**没有** `guaResolved` 守卫：
   * `MOUNTAIN_TO_GUA[sitting] || '坎'` + `MOUNTAIN_WUXING[sitting] || '水'` 会拿坎/水
   * 把 9 个宫位的河图洛书数全算一遍，产出「九宫整体和谐度 62%」这种**看起来像结论**的数字。
   * 现在：任一卦未解析 ⇒ 不判定（resolved=false，palaces=[]）。
   */
  const sitGuaRaw = MOUNTAIN_TO_GUA[sitting];
  const facGuaRaw = MOUNTAIN_TO_GUA[facing];
  const resolved = !!sitGuaRaw && !!facGuaRaw;
  if (!resolved) return { palaces: [], overallHarmony: 0, resolved };
  const sitGua = sitGuaRaw;
  const facGua = facGuaRaw;
  const sitLuoshu = BAGUA_LUOSHU[sitGua] || 1;
  const facLuoshu = BAGUA_LUOSHU[facGua] || 9;
  const sitWuxing = MOUNTAIN_WUXING[sitting] || '水';

  const palaces: Array<{
    position: string;
    hetuNumber: number;
    luoshuNumber: number;
    wuxing: string;
    auspicious: boolean;
    notes: string;
  }> = [];

  let harmonySum = 0;

  for (const palace of NINE_PALACES) {
    const hetuNumber = getHetuNumber(palace.luoshu);
    const hetuWuxing = getHetuWuxing(hetuNumber);
    const isSitting = palace.gua === sitGua;
    const isFacing = palace.gua === facGua;
    const notes: string[] = [];
    let palaceHarmony = 50;

    // 河图生成数配合：洛书数与其河图数同五行则吉
    if (hetuWuxing === palace.wuxing) {
      palaceHarmony += 15;
      notes.push(`洛书${palace.luoshu}与河图${hetuNumber}同属${palace.wuxing}，生成数相合`);
    }

    // 与坐山的关系
    if (isSitting) {
      if (WUXING_SHENG[palace.wuxing] === sitWuxing) {
        palaceHarmony += 10;
        notes.push(`坐山宫${palace.wuxing}生坐山${sitWuxing}，龙气旺盛`);
      } else if (WUXING_KE[palace.wuxing] === sitWuxing) {
        palaceHarmony -= 10;
        notes.push(`坐山宫${palace.wuxing}克坐山${sitWuxing}，龙气受克`);
      }
    }

    // 与朝向的关系
    if (isFacing) {
      const facWuxing = MOUNTAIN_WUXING[facing] || '火';
      if (WUXING_SHENG[facWuxing] === palace.wuxing) {
        palaceHarmony += 8;
        notes.push(`朝向${facWuxing}生宫位${palace.wuxing}，明堂气聚`);
      }
    }

    // 河图配对检查：坐向两宫是否构成河图生成数对
    if (isSitting || isFacing) {
      for (const [wx, [sheng, cheng]] of Object.entries(HETU_PAIRS)) {
        if ((sitLuoshu === sheng && facLuoshu === cheng) ||
            (sitLuoshu === cheng && facLuoshu === sheng)) {
          if (isSitting) {
            palaceHarmony += 5;
            notes.push(`坐向配合河图${wx}局（${sheng}-${cheng}）`);
          }
        }
      }
    }

    // 宫位间生克（与中宫的关系）
    if (palace.gua !== '中') {
      const centerWuxing = '土';
      if (WUXING_SHENG[palace.wuxing] === centerWuxing) {
        palaceHarmony += 3;
      } else if (WUXING_KE[palace.wuxing] === centerWuxing) {
        palaceHarmony -= 3;
        notes.push(`${palace.position}${palace.wuxing}克中宫土，气场不稳`);
      }
    }

    const auspicious = palaceHarmony >= 55;
    harmonySum += Math.max(0, Math.min(100, palaceHarmony));

    palaces.push({
      position: palace.position,
      hetuNumber,
      luoshuNumber: palace.luoshu,
      wuxing: palace.wuxing,
      auspicious,
      notes: notes.join('；'),
    });
  }

  const overallHarmony = Math.round(harmonySum / NINE_PALACES.length);
  return { palaces, overallHarmony: Math.max(0, Math.min(100, overallHarmony)), resolved: true };
}

// ===== 插件导出 =====

/**
 * B5617 —— **坐向未提供 ⇒ 按「子山午向」推演**必须留痕（B3859/B5615/B5616 同族）。
 * 河洛是**计分派**（洛书合数 +15/+8、先天体用 ±10/±5、五行生克 ±12…），
 * 旧写法 `sitting || '子'` 会拿虚构坐向把分数算出来，而报告只写「河洛风水 62 分」。
 */
export const heluoFallbacks: string[] = [];
const tracedHeluo = (kind: string, key: unknown, fallback: string): string => {
  heluoFallbacks.push(`${kind}:${String(key)}→${fallback}`);
  return fallback;
};

export const heluoPlugin: FengshuiSchoolPlugin = {
  school: 'heluo',
  name: '河洛风水',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    // B5617：坐向是河洛盘的根，缺了必须留痕（不再静默 子/午）
    const sittingInput = String(yangInput.sitting ?? '');
    const facingInput = String(yangInput.facing ?? '');
    const sittingResolved = Boolean(MOUNTAIN_TO_GUA[sittingInput]);
    const facingResolved = Boolean(MOUNTAIN_TO_GUA[facingInput]);
    const sitting = sittingResolved ? sittingInput : tracedHeluo('sitting', sittingInput, '子');
    const facing = facingResolved ? facingInput : tracedHeluo('facing', facingInput, '午');

    /**
     * B5617：**必须传原始输入**。旧写法先归一成 子/午 再传，于是
     * `evaluateHeluoMatch` 的 `guaResolved` 守卫与九宫河洛的判定**永远为真**——
     * B3882 的"缺卦不判吉凶"在插件路径上从未生效。
     */
    const inputResolved = sittingResolved && facingResolved;
    const result = evaluateHeluoMatch(inputResolved ? sitting : sittingInput, inputResolved ? facing : facingInput);
    const ninePalaces = analyzeNinePalacesHeluo(inputResolved ? sitting : sittingInput, inputResolved ? facing : facingInput);

    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 根据河图数判定吉方（B5617：缺卦不判吉方，别拿兜底五行凑）
    const sitWuxing = MOUNTAIN_WUXING[sitting] || '水';
    const shengWx = inputResolved
      ? Object.entries(WUXING_SHENG).find(([, v]) => v === sitWuxing)?.[0]
      : undefined;
    if (shengWx) auspicious.push(`${shengWx}方（生坐山五行）`);

    // 九宫中吉利的宫位
    for (const p of ninePalaces.palaces) {
      if (p.auspicious && p.position !== '中宫') {
        auspicious.push(`${p.position}（河洛和谐）`);
      }
    }

    // 被坐山所克之方不宜开门（B5617：缺卦不判）
    const keWx = inputResolved ? WUXING_KE[sitWuxing] : undefined;
    if (keWx) inauspicious.push(`${keWx}方（坐山所克）`);

    return {
      school: 'heluo',
      schoolName: '河洛风水',
      score: result.score,
      details: {
        ...result.details,
        ninePalaces: ninePalaces.palaces,
        overallHarmony: ninePalaces.overallHarmony,
        /** B5617：九宫河洛是否作了判定（false ⇒ 上面两个字段是"未判定"占位，不是 0 分） */
        ninePalacesResolved: ninePalaces.resolved,
        /** B5617：坐向来源（与 B5616 玄空 / B5615 宅卦 / B4080 入住年同构） */
        sittingProvenance: {
          source: sittingResolved && facingResolved ? 'input' : 'assumed',
          assumed: !(sittingResolved && facingResolved),
          assumedSitting: !sittingResolved,
          assumedFacing: !facingResolved,
        },
        ...((sittingResolved && facingResolved)
          ? {}
          : {
              provenanceNote: `未提供坐向（坐山「${sittingInput || '空'}」/向「${facingInput || '空'}」），河洛盘按子山午向推演——九宫河洛与吉方结论仅供参考`,
            }),
      },
      auspicious,
      inauspicious,
      recommendations: [
        ...(!(sittingResolved && facingResolved)
          ? ['坐向未提供，本盘按子山午向推演，河洛吉凶结论仅供参照（补填坐向后重算）']
          : []),
        ...result.notes,
        // B5617：未判定时不许写「和谐度 0%」（那是"算出来是 0 分"，不是"没算"）
        ninePalaces.resolved
          ? `九宫整体和谐度：${ninePalaces.overallHarmony}%`
          : '九宫河洛：坐向未解析，不作判定',
        ...(inputResolved ? [] : ['坐向未解析，吉方/凶方不判定（补填坐向后重算）']),
      ],
      passages: [
        '河洛理数·先天后天八卦',
        '青囊经·卷上',
        '天玉经·河洛配合',
      ],
      sourceVerification: 'inferred',
    };
  },
};
