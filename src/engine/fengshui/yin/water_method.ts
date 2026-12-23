/**
 * 阴宅形势引擎 — 水法分析
 *
 * 基于汇水面积图提取水系，判定来去水方位，
 * 三合水法吉凶判定及水口分析。
 */

import type { WaterFeature, WaterMouthSand } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import {
  getElevation,
  coordToGrid,
  gridDistance,
  degreeToMountain,
  bearingBetween,
  gridToCoord,
} from './terrain.ts';
import { smoothPath } from './dragon_vein.ts';

// ═══════════════════════════════════════════
// 水系提取
// ═══════════════════════════════════════════

/**
 * 基于汇水面积图提取水系
 *
 * 使用 D8 汇水面积（computeFlowAccumulation）识别高汇水区域，
 * 然后沿最大汇水邻居追踪水道路径。
 */
export function extractWaterSystem(
  flowAcc: Float32Array,
  dem: DEMGrid,
): WaterFeature[] {
  const { width, height } = dem;

  // 自适应汇水阈值：网格越大阈值越高（减少碎水系）
  const threshold = Math.max(50, Math.round(width * height * 0.015));

  const features: WaterFeature[] = [];
  const visited = new Set<number>();

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      if (flowAcc[idx] < threshold || visited.has(idx)) continue;

      // 追踪水道（沿最大汇水邻居）
      const waterPath = traceWaterPath(flowAcc, dem, c, r, visited);
      if (waterPath.length < 3) continue;

      // 计算水道方向和距离（相对于网格中心）
      const centerC = Math.floor(width / 2);
      const centerR = Math.floor(height / 2);
      const midIdx = Math.floor(waterPath.length / 2);
      const [midC, midR] = waterPath[midIdx];

      const bearing = bearingBetween(dem, centerC, centerR, midC, midR);
      const distance = gridDistance(dem, centerC, centerR, midC, midR);

      // 判定来水/去水
      const [xueLat, xueLng] = gridToCoord(dem, centerC, centerR);
      const smoothCoords = smoothPath(waterPath.map(([pc, pr]) => gridToCoord(dem, pc, pr)));
      const lastPt = smoothCoords[smoothCoords.length - 1];
      const firstPt = smoothCoords[0];
      const distToXue = Math.sqrt(
        Math.pow(lastPt[0] - xueLat, 2) + Math.pow(lastPt[1] - xueLng, 2)
      );
      const startDist = Math.sqrt(
        Math.pow(firstPt[0] - xueLat, 2) + Math.pow(firstPt[1] - xueLng, 2)
      );
      const flowType = distToXue < startDist ? '来水' : '去水';

      features.push({
        direction: degreeToMountain(bearing),
        distance: Math.round(distance),
        flowType,
        path: smoothCoords,
      });
    }
  }

  // 按距离降序排列
  features.sort((a, b) => b.distance - a.distance);

  return features;
}

/**
 * 沿最大汇水面积邻居追踪水道路径
 *
 * W11 以水定龙回溯链：D8 汇水面积沿流向单调递增，正向追踪只选"最大汇水邻居"
 * 即永远向下游走，从扫描命中的首个高汇水格起步时上游源头段整体缺失。
 * 故先沿"汇水面积严格更小"的未访问邻居回溯到局部源头（选小于当前的最大值，
 * 保持主河道、避免跳入支流），将回溯段反转后 prepend，使每条水道从真正源头开始；
 * 再由起点沿最大汇水邻居正向下行。
 */
function traceWaterPath(
  flowAcc: Float32Array,
  dem: DEMGrid,
  startC: number,
  startR: number,
  visited: Set<number>,
): [number, number][] {
  const { width, height } = dem;
  const path: [number, number][] = [];
  let c = startC;
  let r = startR;

  // 上游回溯：选汇水面积严格更小的未访问邻居中最大者（=主河道上游方向）
  const upstream: [number, number][] = [];
  for (let step = 0; step < 200; step++) {
    const idx = r * width + c;
    if (visited.has(idx)) break;
    visited.add(idx);
    upstream.push([c, r]);

    const curAcc = flowAcc[idx];
    let bestC = -1;
    let bestR = -1;
    let bestAcc = -Infinity;
    for (let ddr = -1; ddr <= 1; ddr++) {
      for (let ddc = -1; ddc <= 1; ddc++) {
        if (ddr === 0 && ddc === 0) continue;
        const nc = c + ddc;
        const nr = r + ddr;
        if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
        const nIdx = nr * width + nc;
        if (visited.has(nIdx)) continue;
        const a = flowAcc[nIdx];
        // 跳过无汇水格（a<=0 非水道）：否则回溯会沿 0 值格继续“溯源”，
        // 把非河道格子当作更上游拉入路径（如源头旁的无汇水邻居）
        if (a > 0 && a < curAcc && a > bestAcc) {
          bestAcc = a;
          bestC = nc;
          bestR = nr;
        }
      }
    }
    if (bestC < 0) break; // 已是局部源头（无更小汇水邻居）
    c = bestC;
    r = bestR;
  }

  // 回溯段反转 prepend（upstream 末尾=最接近起点，反转后为 源头→起点 顺序）
  for (let i = upstream.length - 1; i >= 0; i--) path.push(upstream[i]);

  // 正向追踪：从起点沿最大汇水邻居下行（起点已入链，直接寻路）
  for (let step = 0; step < 200; step++) {
    const idx = r * width + c;
    if (step > 0) {
      if (visited.has(idx)) break;
      visited.add(idx);
      path.push([c, r]);
    }

    // 选择汇水面积最大的未访问邻居
    let bestC = -1;
    let bestR = -1;
    let bestAcc = 0;
    for (let ddr = -1; ddr <= 1; ddr++) {
      for (let ddc = -1; ddc <= 1; ddc++) {
        if (ddr === 0 && ddc === 0) continue;
        const nc = c + ddc;
        const nr = r + ddr;
        if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
        const nIdx = nr * width + nc;
        if (visited.has(nIdx)) continue;
        if (flowAcc[nIdx] > bestAcc) {
          bestAcc = flowAcc[nIdx];
          bestC = nc;
          bestR = nr;
        }
      }
    }

    if (bestC < 0) break;
    c = bestC;
    r = bestR;
  }

  return path;
}

// ═══════════════════════════════════════════
// 来去水判定
// ═══════════════════════════════════════════

/**
 * 判定来水方位（水流进入穴位区域的方向）
 * 优先选取 flowType='来水' 的水道中距离最近者；
 * 若无来水标记，则取上游方向（海拔高于穴位）最近的水道
 */
export function determineWaterEntry(
  dem: DEMGrid,
  center: [number, number],
  waterFeatures: WaterFeature[],
): WaterFeature {
  if (waterFeatures.length === 0) {
    return { direction: '子', distance: 9999, flowType: '无来水' };
  }

  // 优先选择 flowType='来水' 的水道
  const entryCandidates = waterFeatures.filter(w => w.flowType === '来水');
  if (entryCandidates.length > 0) {
    return entryCandidates.reduce((a, b) => a.distance < b.distance ? a : b);
  }

  // 回退：根据高程判断上游（海拔高于穴位 = 来水方向）
  const [cc, cr] = coordToGrid(dem, center[0], center[1]);
  const xueElev = getElevation(dem, cc, cr);
  const upstream = waterFeatures.filter(w => {
    if (!w.path || w.path.length === 0) return false;
    const midIdx = Math.floor(w.path.length / 3); // 取上游 1/3 处
    const [plat, plng] = w.path[midIdx];
    const [pc, pr] = coordToGrid(dem, plat, plng);
    const pElev = getElevation(dem, pc, pr);
    return !isNaN(pElev) && pElev > xueElev;
  });
  if (upstream.length > 0) {
    return upstream.reduce((a, b) => a.distance < b.distance ? a : b);
  }

  // 最终回退：取最近的水道
  return waterFeatures.reduce((a, b) => a.distance < b.distance ? a : b);
}

/**
 * 判定去水方位（水流离开的方向）
 * 优先选取 flowType='去水' 的水道中距离最远者；
 * 若无去水标记，则取下游方向（海拔低于穴位）最远的水道
 */
/**
 * B4322 —— **去水（水口）只能在近场里选"最远的那条"，不能用全局最远**。
 *
 * 现场（2026-11-11，B4320 把水系半径 3km → 10.49km 之后）：同一 20km 请求的**最优穴位整体移动了 13.5km**
 * （`34.4009,109.3590` → `34.4090,109.2108`），五维全变（facing 83 → 56.3）。
 * 查因：本函数取"`flowType==='去水'` 中**距离最远**者"当水口；水系扩到 10km 后"最远"成了 9.9km 外的河
 * —— 水口是"穴前水流去处"，属近场概念（明堂/水口），不该由 10km 外的河来定。
 *
 * 处置：候选限定在 `WATER_EXIT_MAX_M`（默认 **3000m**，env 可覆盖）；近场无候选时返回"无去水"（诚实）。
 */
export const WATER_EXIT_MAX_M = (() => {
  const v = Number(process.env.WATER_EXIT_MAX_M ?? 3000);
  return Number.isFinite(v) && v >= 500 ? v : 3000;
})();

export function determineWaterExit(
  dem: DEMGrid,
  center: [number, number],
  waterFeatures: WaterFeature[],
): WaterFeature {
  if (waterFeatures.length === 0) {
    return { direction: '午', distance: 9999, flowType: '无去水' };
  }
  // B4322：只在近场里挑水口（远场水系参与"水法格局"，不参与"水口方位"）
  const nearField = waterFeatures.filter(w => (w.distance ?? 0) <= WATER_EXIT_MAX_M);
  if (nearField.length === 0) {
    return { direction: '午', distance: 9999, flowType: '无去水' };
  }

  // 优先选择 flowType='去水' 的水道
  const exitCandidates = nearField.filter(w => w.flowType === '去水');
  if (exitCandidates.length > 0) {
    return exitCandidates.reduce((a, b) => a.distance > b.distance ? a : b);
  }

  // 回退：根据高程判断下游（海拔低于穴位 = 去水方向）
  const [cc, cr] = coordToGrid(dem, center[0], center[1]);
  const xueElev = getElevation(dem, cc, cr);
  const downstream = nearField.filter(w => {
    if (!w.path || w.path.length === 0) return false;
    const endIdx = w.path.length - 1;
    const [plat, plng] = w.path[endIdx];
    const [pc, pr] = coordToGrid(dem, plat, plng);
    const pElev = getElevation(dem, pc, pr);
    return !isNaN(pElev) && pElev < xueElev;
  });
  if (downstream.length > 0) {
    return downstream.reduce((a, b) => a.distance > b.distance ? a : b);
  }

  // 最终回退：取**近场**最远的水道（B4322：不再回退到全局最远，否则水口可能落在 10km 外）
  return nearField.reduce((a, b) => a.distance > b.distance ? a : b);
}

// ═══════════════════════════════════════════
// 三合水法
// ═══════════════════════════════════════════

/** 二十四山 */
const TWENTY_FOUR_MOUNTAINS = [
  '壬', '子', '癸', '丑', '艮', '寅',
  '甲', '卯', '乙', '辰', '巽', '巳',
  '丙', '午', '丁', '未', '坤', '申',
  '庚', '酉', '辛', '戌', '乾', '亥',
];

/** 四大局长生位起点 */
const BUREAU_STARTS: Record<string, string> = {
  '水': '申',  // 水局(申子辰)：长生在申
  '火': '寅',  // 火局(寅午戌)：长生在寅
  '木': '亥',  // 木局(亥卯未)：长生在亥
  '金': '巳',  // 金局(巳酉丑)：长生在巳
};

/** 十二长生位（三合水法核心） */
const TWELVE_STAGES_ORDER = [
  '长生', '沐浴', '冠带', '临官', '帝旺', '衰',
  '病', '死', '墓', '绝', '胎', '养',
] as const;

/** 三合五行局（双山五行，《地理五诀》标准体系，24山全覆盖） */
const SANHE_JU: Record<string, string> = {
  // 壬子→水局（申子辰）
  '壬': '水', '子': '水',
  // 癸丑→金局（巳酉丑）
  '癸': '金', '丑': '金',
  // 艮寅→火局（寅午戌）
  '艮': '火', '寅': '火',
  // 甲卯→木局（亥卯未）
  '甲': '木', '卯': '木',
  // 乙辰→金局（巳酉丑）
  '乙': '金', '辰': '金',
  // 巽巳→木局（亥卯未）
  '巽': '木', '巳': '木',
  // 丙午→火局（寅午戌）
  '丙': '火', '午': '火',
  // 丁未→木局（亥卯未）
  '丁': '木', '未': '木',
  // 坤申→水局（申子辰）
  '坤': '水', '申': '水',
  // 庚酉→金局（巳酉丑）
  '庚': '金', '酉': '金',
  // 辛戌→火局（寅午戌）
  '辛': '火', '戌': '火',
  // 乾亥→木局（亥卯未）
  '乾': '木', '亥': '木',
};

// ═══════════════════════════════════════════
// 流派冲突标注
// ═══════════════════════════════════════════

/** 三合派与玄空派（九星翻卦）对同一方位的吉凶冲突 */
export interface SchoolConflict {
  direction: string;          // 涉及方位（二十四山）
  sanheVerdict: '吉' | '凶' | '平';
  sanheReason: string;        // 三合派理由
  nineStarVerdict: '吉' | '凶' | '平';
  nineStarReason: string;     // 九星翻卦派理由
  recommendation: string;     // 综合建议
}

/** 三吉（不变的吉星） */
const SAN_JI = new Set(['贪狼', '巨门', '武曲']);

/** 六秀（三吉 + 辅 + 弼 + 禄存） */
const LIU_XIU = new Set(['贪狼', '巨门', '武曲', '辅', '弼', '禄存']);

/** 判断九星名称是否属吉星（翻卦水法基本吉凶） */
function isLuckyStar(starName: string): boolean {
  const lucky = new Set(['贪狼', '巨门', '武曲', '辅弼']);
  // 辅弼可能以"辅""弼"单独出现
  if (lucky.has(starName)) return true;
  if (starName.includes('贪狼') || starName.includes('巨门') || starName.includes('武曲')) return true;
  if (starName.includes('辅') || starName.includes('弼')) return true;
  return false;
}

/**
 * 六秀评分（辅星翻卦水法体系）
 * 三吉：贪狼/巨门/武曲 → +15分
 * 六秀（非三吉）：辅/弼/禄存 → +8分（半吉）
 *
 * 【流派声明】辅星翻卦水法中禄存为六秀之一（半吉），
 * 与八宅法中禄存=祸害（凶）不冲突，两个体系并存。
 */
function evaluateLiuXiu(starName: string): { bonus: number; level: '三吉' | '六秀' | '非秀' } {
  if (SAN_JI.has(starName)) return { bonus: 15, level: '三吉' };
  // 辅弼可能以"辅""弼""辅弼"出现
  if (starName === '辅' || starName === '弼' || starName === '禄存' || starName === '辅弼') {
    return { bonus: 8, level: '六秀' };
  }
  if (starName.includes('辅') || starName.includes('弼')) {
    return { bonus: 8, level: '六秀' };
  }
  return { bonus: 0, level: '非秀' };
}

/** 三合水法：来水方十二长生位 → 吉凶 */
function sanheEntryVerdict(stage: string): '吉' | '凶' | '平' {
  if (['长生', '帝旺', '临官', '冠带', '养'].includes(stage)) return '吉';
  if (['死', '墓', '绝', '病', '沐浴'].includes(stage)) return '凶';
  return '平';
}

/** 三合水法：去水方十二长生位 → 吉凶（去水宜凶方） */
function sanheExitVerdict(stage: string): '吉' | '凶' | '平' {
  if (['衰', '病', '死', '墓'].includes(stage)) return '吉';
  if (['长生', '帝旺', '临官'].includes(stage)) return '凶';
  return '平';
}

/** 从“贪狼星（子方）”这类字符串中提取星名 */
function extractStarName(starLabel: string): string {
  const match = starLabel.match(/^([^星（]+)/);
  return match ? match[1] : starLabel;
}

/**
 * 检测三合派与玄空（九星翻卦）派对同一来水/去水方位的判断冲突
 *
 * 对比维度：
 * - 三合派：按坐山五行定局，以十二长生位论来去水吉凶
 * - 玄空派：按坐山起辅星翻卦，以来水/去水方所到九星论吉凶
 *
 * 当同一方位两派给出相反吉凶（如三合吉而玄空凶）时，生成冲突记录。
 */
export function detectSchoolConflicts(
  sanheResult: {
    entryStage: string;
    exitStage: string;
    entryFortune?: { score: number; description: string };
    exitFortune?: { score: number; description: string };
  },
  nineStarResult: {
    entryStar: string;
    exitStar: string;
    auspicious: boolean;
    notes?: string;
  },
  entry: WaterFeature,
  exit: WaterFeature,
): SchoolConflict[] {
  const conflicts: SchoolConflict[] = [];

  // 来水方向
  const entrySanheVerdict = sanheEntryVerdict(sanheResult.entryStage);
  const entryStarName = extractStarName(nineStarResult.entryStar);
  const entryNineStarVerdict: '吉' | '凶' = isLuckyStar(entryStarName) ? '吉' : '凶';

  if (entrySanheVerdict !== entryNineStarVerdict) {
    conflicts.push({
      direction: entry.direction,
      sanheVerdict: entrySanheVerdict,
      sanheReason: `三合水法：来水自${sanheResult.entryStage}方(${sanheResult.entryFortune?.description ?? '未知'})`,
      nineStarVerdict: entryNineStarVerdict,
      nineStarReason: `辅星水法：来水方到${entryStarName}星，${entryNineStarVerdict === '吉' ? '吉星来水' : '凶星来水'}`,
      /**
       * B4854 —— **两处 recommendation 文案与 verdict 反了**（零引用也要修，B3950 口径）：
       * 本分支的前提是"两派相反"，而 `sanheVerdict !== nineStarVerdict`
       * ⇒ `sanhe='吉'` 时九星必然是**凶**；`sanhe!=='吉'` 时九星必然是**吉**。
       * 原 else 分支却写「九星翻卦派判此向来水不吉」—— 与事实相反（那是"三合凶而九星吉"的情形）。
       */
      recommendation: entrySanheVerdict === '吉'
        ? '三合派以长生/帝旺/临官方来水为吉，而九星翻卦判凶 —— 两派相反，需复核来水实际流向与坐山翻卦起星'
        : '三合派判此向来水为凶，而九星翻卦判吉 —— 两派相反，需核实坐山定局（三合）与翻卦起星（九星）哪一侧口径与实地不符',
    });
  }

  // 去水方向
  const exitSanheVerdict = sanheExitVerdict(sanheResult.exitStage);
  const exitStarName = extractStarName(nineStarResult.exitStar);
  const exitNineStarVerdict: '吉' | '凶' = !isLuckyStar(exitStarName) ? '吉' : '凶';

  if (exitSanheVerdict !== exitNineStarVerdict) {
    conflicts.push({
      direction: exit.direction,
      sanheVerdict: exitSanheVerdict,
      sanheReason: `三合水法：去水向${sanheResult.exitStage}方(${sanheResult.exitFortune?.description ?? '未知'})`,
      nineStarVerdict: exitNineStarVerdict,
      nineStarReason: `辅星水法：去水方到${exitStarName}星，${exitNineStarVerdict === '吉' ? '凶星去水反为吉' : '吉星去水不利'}`,
      // B4854：同上（去水的九星判据是**反向**的：凶星去水反为吉）
      recommendation: exitSanheVerdict === '吉'
        ? '三合派以衰/病/死/墓方去水为吉，而九星翻卦判凶 —— 两派相反，需检视水口关锁与真实流向'
        : '三合派判此向去水非吉，而九星翻卦以凶星去水为吉 —— 两派相反，需核实水口关锁与两派去水口径',
    });
  }

  return conflicts;
}

/** 十二长生水法完整吉凶评分表 */
export const STAGE_FORTUNE: Record<string, { score: number; description: string }> = {
  '长生': { score: 85, description: '长生水，大吉，主丁财两旺' },
  '沐浴': { score: 40, description: '沐浴水，凶，主桃花淫乱' },
  '冠带': { score: 70, description: '冠带水，吉，主文昌' },
  '临官': { score: 90, description: '临官水，大吉，主官贵' },
  '帝旺': { score: 95, description: '帝旺水，最吉，主大富大贵' },
  '衰':   { score: 50, description: '衰水，平，渐退' },
  '病':   { score: 30, description: '病水，凶，主疾病' },
  '死':   { score: 10, description: '死水，大凶' },
  '墓':   { score: 60, description: '墓库水，半吉，宜去不宜来' },
  '绝':   { score: 5,  description: '绝水，极凶' },
  '胎':   { score: 45, description: '胎水，平' },
  '养':   { score: 55, description: '养水，小吉' },
};

/**
 * 三合水法吉凶判定
 * 基于十二长生位判断来去水吉凶
 *
 * 【流派标注】按坐山五行判定四大局（申子辰水局、寅午戌火局、亥卯未木局、巳酉丑金局）
 * 依据：《地理五诀》赵九峰著，清乾隆年间版本
 * 三合水法以双山五行为主，坐山所属三合局决定长生位起点，
 * 再按24山顺行分配十二长生位，每2山对应一位。
 */
export function evaluateSanheWater(
  entry: WaterFeature,
  exit: WaterFeature,
  sitting: string,
): {
  score: number;
  notes: string;
  isAuspicious: boolean;
  entryStage: string;
  exitStage: string;
  entryFortune: { score: number; description: string };
  exitFortune: { score: number; description: string };
} {
  // 根据坐山确定五行局
  const _element = SANHE_JU[sitting] ?? '水'; // B3874：仅作占位（下方真实判定在 getStageForDirection）

  // 获取来水十二长生位
  const entryStage = getStageForDirection(entry.direction, sitting);
  const exitStage = getStageForDirection(exit.direction, sitting);

  const entryFortune = STAGE_FORTUNE[entryStage] ?? { score: 50, description: '未知' };
  const exitFortune = STAGE_FORTUNE[exitStage] ?? { score: 50, description: '未知' };

  // 评分公式：来水宜吉(60%) + 去水宜凶(40%，凶方去水反为吉用 100-score)
  let score = Math.round(
    entryFortune.score * 0.6 +
    (100 - exitFortune.score) * 0.4,
  );

  // 来水宜从长生、帝旺、临官方来
  const notes: string[] = [];
  if (['长生', '帝旺', '临官', '冠带'].includes(entryStage)) {
    score += 10;
    notes.push(`来水自${entryStage}方，吉 — ${entryFortune.description}`);
  } else if (['死', '墓', '绝', '病'].includes(entryStage)) {
    score -= 10;
    notes.push(`来水自${entryStage}方，凶 — ${entryFortune.description}`);
  } else {
    notes.push(`来水自${entryStage}方 — ${entryFortune.description}`);
  }

  // 去水宜从衰、病、死、墓方去
  if (['衰', '病', '死', '墓'].includes(exitStage)) {
    score += 10;
    notes.push(`去水向${exitStage}方，吉（水去凶方）— ${exitFortune.description}`);
  } else if (['长生', '帝旺', '临官'].includes(exitStage)) {
    score -= 10;
    notes.push(`去水向${exitStage}方，凶（水流吉方）— ${exitFortune.description}`);
  } else {
    notes.push(`去水向${exitStage}方 — ${exitFortune.description}`);
  }

  score = Math.min(100, Math.max(0, score));

  return {
    score,
    notes: notes.join('；'),
    isAuspicious: score >= 60,
    entryStage,
    exitStage,
    entryFortune,
    exitFortune,
  };
}

/** 根据来/去水方向和坐山推算十二长生位（基于四大局长生位标准映射） */
/** B1403 导出：三合四大局十二长生宫位（双山按二十四山顺数） */
export function getStageForDirection(waterDir: string, sitting: string): string {
  // 根据坐山确定五行局
  /**
   * B3874：**坐山不认识时不许按「水局」推整条十二长生链**（B3863–B3868 同类）。
   * 原来 `SANHE_JU[sitting] || '水'`：山名缺失 ⇒ 一律按水局起长生 ⇒ 来/去水吉凶全错但看起来正常。
   * 现在缺数据直接返回 `'无法判定'`（调用方按字符串处理，不会误判成长生吉位）。
   */
  const elementRaw = SANHE_JU[sitting];
  if (!elementRaw) return '无法判定';
  const element = elementRaw;
  const startMountain = BUREAU_STARTS[element] || '申';

  const startIdx = TWENTY_FOUR_MOUNTAINS.indexOf(startMountain);
  const dirIdx = TWENTY_FOUR_MOUNTAINS.indexOf(waterDir);
  /**
   * B5087 —— **同一函数的第二个 guard 也要同口径**（B5085/B5086 同族）。
   * 上面刚判过「坐山不认识 ⇒ 无法判定」，这里「起始山/来去水方向不认识」却仍返回 `'长生'`
   * —— 而「长生」是十二长生**第一项**（吉位）。查不到却拿到吉位，正是本族最典型的形状。
   */
  if (startIdx < 0 || dirIdx < 0) return '无法判定';

  // 从长生位开始，按24山顺数，每2山对应一个长生位
  const diff = (dirIdx - startIdx + 24) % 24;
  return TWELVE_STAGES_ORDER[Math.floor(diff / 2) % 12];
}

/**
 * B1378：三合水法四大局十二长生条文 token 产出（genWaterMouth income/mouth 家族，96 条）
 * 局序 0木/1火/2金/3水（条文序），宫序=TWELVE_STAGES_ORDER（长生0…养11）。
 * mouth_{ju}_{stage}=去水(水口)宫位；income_{ju}_{stage}=来水宫位。
 * 诚实差距：hall（聚堂）无独立水法产出，不产；direction/坐山非 24 山时缺省不产（防误判兜底）。
 */
export function produceWaterMouthTokens(
  sitting: string | undefined,
  entryDir: string | undefined,
  exitDir: string | undefined,
): string[] {
  if (!sitting) return [];
  const ju = SANHE_JU[sitting];
  if (!ju) return [];
  const juIdx = { '木': 0, '火': 1, '金': 2, '水': 3 }[ju];
  const toks: string[] = [];
  const stageIndexOf = (dir: string): number => {
    if (!TWENTY_FOUR_MOUNTAINS.includes(dir)) return -1;
    const stage = getStageForDirection(dir, sitting);
    return (TWELVE_STAGES_ORDER as readonly string[]).indexOf(stage);
  };
  if (entryDir) {
    const i = stageIndexOf(entryDir);
    if (i >= 0 && juIdx !== undefined) toks.push(`income_${juIdx}_${i}`);
  }
  if (exitDir) {
    const i = stageIndexOf(exitDir);
    if (i >= 0 && juIdx !== undefined) toks.push(`mouth_${juIdx}_${i}`);
  }
  return toks;
}

// ═══════════════════════════════════════════
// 九星水法（辅星翻卦法 — 逐山分配）
// 依据：《地理辨正》赖布衣辅星水法
// ═══════════════════════════════════════════

/** 24山 → 后天八卦 映射 */
const MOUNTAIN_TO_BAGUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',   // 坎卦三山
  '丑': '艮', '艮': '艮', '寅': '艮',   // 艮卦三山
  '甲': '震', '卯': '震', '乙': '震',   // 震卦三山
  '辰': '巽', '巽': '巽', '巳': '巽',   // 巽卦三山
  '丙': '离', '午': '离', '丁': '离',   // 离卦三山
  '未': '坤', '坤': '坤', '申': '坤',   // 坤卦三山
  '庚': '兑', '酉': '兑', '辛': '兑',   // 兑卦三山
  '戌': '乾', '乾': '乾', '亥': '乾',   // 乾卦三山
};

// ── 后天八卦二进制编码（下→中→上） ──

function getBaguaBinary(name: string): number {
  const map: Record<string, number> = {
    '坎': 0b010, '艮': 0b001, '震': 0b100, '巽': 0b011,
    '离': 0b101, '坤': 0b000, '兑': 0b110, '乾': 0b111,
  };
  return map[name] ?? 0;
}

function getBaguaFromBinary(code: number): string {
  const map: Record<number, string> = {
    0b010: '坎', 0b001: '艮', 0b100: '震', 0b011: '巽',
    0b101: '离', 0b000: '坤', 0b110: '兑', 0b111: '乾',
  };
  return map[code] ?? '坤';
}

/** 八卦对应的三山 */
const BAGUA_MOUNTAINS: Record<string, string[]> = {
  '坎': ['壬','子','癸'], '艮': ['丑','艮','寅'],
  '震': ['甲','卯','乙'], '巽': ['辰','巽','巳'],
  '离': ['丙','午','丁'], '坤': ['未','坤','申'],
  '兑': ['庚','酉','辛'], '乾': ['戌','乾','亥'],
};

/**
 * 按照传统辅星翻卦法，从坐山起翻，24山逐一分配九星
 * 依据：《地理辨正》赖布衣辅星水法
 *
 * 核心原理：
 * - 本卦（坐山所属八卦）= 辅弼星（吉）
 * - 按上→中→下→中→上→中→下变爻，产生7个变卦
 * - 每个变卦对应的三山，分别分配：贪狼、巨门、禄存、文曲、廉贞、武曲、破军
 * - 吉星：贪狼、巨门、武曲、辅弼
 * - 凶星：禄存、文曲、廉贞、破军
 *
 * 【流派声明】当前采用赖布衣辅星水法翻卦版本。
 * FLIP_SEQUENCE=[2,1,0,1,2,1,0] 对应“上→中→下→中→上→中→下”变爻；
 * 其中 0/1/2 分别对应后天八卦三爻中的下/中/上爻（二进制位 0/1/2）。
 * 依据《地理辨正》“变爻从上爻起”，故首变为上爻（2）。
 *
 * @param sitting   坐山（二十四山之一）
 * @param flipOrder 可选：自定义变爻顺序；未提供时默认使用赖布衣辅星水法顺序
 */
function buildNineStarPerMountain(
  sitting: string,
  flipOrder?: number[],
): Record<string, { star: string; luck: '吉' | '凶' }> {
  const MOUNTAINS_24 = ['壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥'];

  // 坐山所属八卦
  const sittingBagua = MOUNTAIN_TO_BAGUA[sitting];
  if (!sittingBagua) {
    // 回退：所有山标记未知
    const fallback: Record<string, { star: string; luck: '吉' | '凶' }> = {};
    for (const m of MOUNTAINS_24) {
      fallback[m] = { star: '未知', luck: '凶' };
    }
    return fallback;
  }

  /**
   * 默认翻卦序列：上(2)→中(1)→下(0)→中(1)→上(2)→中(1)→下(0)
   * 注：二进制位从下爻(0)、中爻(1)到上爻(2)编号，
   *     与后天八卦二进制编码 getBaguaBinary 的位序一致。
   */
  const FLIP_SEQ = flipOrder ?? [2, 1, 0, 1, 2, 1, 0]; // 上中下中上中下
  const STARS = ['贪狼','巨门','禄存','文曲','廉贞','武曲','破军'];
  const LUCKY_STARS_SET = new Set(['贪狼','巨门','武曲','辅弼']);

  const result: Record<string, { star: string; luck: '吉' | '凶' }> = {};

  // 本卦三山 = 辅弼（辅弼同宫，但六秀计数中区分左辅/右弼）
  // 第一山=左辅，第二山=右弼，第三山=辅弼（同宫合称）
  const homeMountains = BAGUA_MOUNTAINS[sittingBagua];
  const homeLabels = ['左辅', '右弼', '辅弼'];
  for (let i = 0; i < homeMountains.length; i++) {
    result[homeMountains[i]] = { star: homeLabels[i], luck: '吉' };
  }

  // 变爻产生7个卦，每卦三山逐一分配对应九星
  let current = getBaguaBinary(sittingBagua);
  for (let i = 0; i < 7; i++) {
    current = current ^ (1 << FLIP_SEQ[i]);
    const flippedBagua = getBaguaFromBinary(current);
    const mountains = BAGUA_MOUNTAINS[flippedBagua];
    const star = STARS[i];
    const luck: '吉' | '凶' = LUCKY_STARS_SET.has(star) ? '吉' : '凶';
    for (const m of mountains) {
      result[m] = { star, luck };
    }
  }

  // 确保24山全覆盖
  for (const m of MOUNTAINS_24) {
    if (!result[m]) {
      result[m] = { star: '未知', luck: '凶' };
    }
  }

  return result;
}

/** 获取指定坐山下某方向对应的九星（逐山分配） */
function getNineStarForDirection(sitting: string, direction: string): { name: string; auspicious: boolean } {
  const starMap = buildNineStarPerMountain(sitting);
  const info = starMap[direction];
  if (!info) return { name: '未知', auspicious: false };
  return { name: info.star, auspicious: info.luck === '吉' };
}

// ── B4771：九星水法「八方位」产出端（此前只有逐山内部表，2D 图层恒空） ──

/** 后天八卦 → 方位名 + 度数（正北 0°，顺时针） */
const BAGUA_DIRECTION_ANGLE: Record<string, { dir: string; angle: number }> = {
  '坎': { dir: '北', angle: 0 },
  '艮': { dir: '东北', angle: 45 },
  '震': { dir: '东', angle: 90 },
  '巽': { dir: '东南', angle: 135 },
  '离': { dir: '南', angle: 180 },
  '坤': { dir: '西南', angle: 225 },
  '兑': { dir: '西', angle: 270 },
  '乾': { dir: '西北', angle: 315 },
};

export interface NineStarDirection {
  /** 方位名（北/东北/东/东南/南/西南/西/西北） */
  dir: string;
  /** 方位度数（正北 0°，顺时针） */
  angle: number;
  /** 九星名（贪狼/巨门/禄存/文曲/廉贞/武曲/破军/左辅/右弼/辅弼） */
  star: string;
  luck: 'auspicious' | 'inauspicious';
}

/**
 * B4771 —— 九星水法八方位表（供 2D/3D 图层与导出使用）。
 *
 * **单一真源**：直接复用 `buildNineStarPerMountain()`（逐山分配）再按卦聚合，
 * 不另写一套翻卦（B4711 同族：同一概念两套实现必然漂移）。
 * 每组三山同星，故取该卦首山即可代表整卦方位。
 *
 * 坐山非法（非二十四山）⇒ 返回 `[]`（不产出「未知」标签，B3918 口径）。
 */
export function buildNineStarDirections(sitting: string): NineStarDirection[] {
  if (!MOUNTAIN_TO_BAGUA[sitting]) return [];
  const perMountain = buildNineStarPerMountain(sitting);
  /** 本卦三山分别叫左辅/右弼/辅弼（逐山分配），方位级统一为「辅弼」 */
  const normalizeHome = (star: string): string =>
    star === '左辅' || star === '右弼' || star === '辅弼' ? '辅弼' : star;
  const out: NineStarDirection[] = [];
  for (const [gua, { dir, angle }] of Object.entries(BAGUA_DIRECTION_ANGLE)) {
    const head = BAGUA_MOUNTAINS[gua]?.[0];
    const info = head ? perMountain[head] : undefined;
    // 未知星不产出（宁可少一条标签，也不写「未知」）
    if (!info || info.star === '未知') continue;
    out.push({
      dir,
      angle,
      star: normalizeHome(info.star),
      luck: info.luck === '吉' ? 'auspicious' : 'inauspicious',
    });
  }
  return out;
}

/**
 * 九星水法分析
 * - 贪狼/巨门/武曲/辅/弼方来水为吉
 * - 禄存/文曲/廉贞/破军方来水为凶
 */
export function analyzeNineStarWater(
  entry: WaterFeature,
  exit: WaterFeature,
  sitting: string,
): {
  entryStar: string;
  exitStar: string;
  auspicious: boolean;
  notes: string;
} {
  const entryInfo = getNineStarForDirection(sitting, entry.direction);
  const exitInfo = getNineStarForDirection(sitting, exit.direction);

  const entryStar = `${entryInfo.name}星（${entry.direction}方）`;
  const exitStar = `${exitInfo.name}星（${exit.direction}方）`;

  const notes: string[] = [];

  // 来水方九星吉凶
  if (entryInfo.auspicious) {
    notes.push(`来水自${entryInfo.name}星方（${entry.direction}），为吉水`);
  } else {
    notes.push(`来水自${entryInfo.name}星方（${entry.direction}），为凶水`);
  }

  // 去水方九星吉凶（去水宜从凶方去）
  if (!exitInfo.auspicious) {
    notes.push(`去水向${exitInfo.name}星方（${exit.direction}），水去凶方，吉`);
  } else {
    notes.push(`去水向${exitInfo.name}星方（${exit.direction}），水去吉方，不利`);
  }

  const auspicious = entryInfo.auspicious && !exitInfo.auspicious;

  return { entryStar, exitStar, auspicious, notes: notes.join('；') };
}

/**
 * 三合水法评分（带古籍断语）
 * 使用完整十二长生吉凶表，来水宜吉，去水宜凶（凶方去水反为吉）
 *
 * 【流派标注】按坐山五行判定四大局
 * 依据：《地理五诀》赵九峰著 + 《水龙经》杨筠松传
 */
export function evaluateSanheWaterScore(entry: WaterFeature, exit: WaterFeature, sitting: string): {
  score: number;
  entryStage: string;
  exitStage: string;
  notes: string;
} {
  const result = evaluateSanheWater(entry, exit, sitting);
  const { entryStage, exitStage, entryFortune, exitFortune } = result;

  // 根据吉凶生成古籍断语
  let ancientNote = '';
  if (['长生', '帝旺', '临官'].includes(entryStage)) {
    ancientNote = `《水龙经》"水对三叉细认踪" — 来水自${entryStage}方(${entryFortune.description})`;
  } else if (['死', '墓', '绝'].includes(entryStage)) {
    ancientNote = `《葬书》"气乘风则散，界水则止" — 来水自${entryStage}方(${entryFortune.description})`;
  } else {
    ancientNote = `来水${entryStage}(${entryFortune.description})`;
  }

  if (['衰', '病', '死', '墓'].includes(exitStage)) {
    ancientNote += `；去水向${exitStage}方(${exitFortune.description})，水去凶方反为吉`;
  } else {
    ancientNote += `；去水向${exitStage}方(${exitFortune.description})`;
  }

  return {
    score: result.score,
    entryStage,
    exitStage,
    notes: ancientNote,
  };
}

import { OPPOSITE_SHAN } from './period_tokens';

/**
 * 九星水法评分（带古籍断语）
 * 整合黄泉水法检查，若来水方犯黄泉则额外扣分
 */
export function evaluateNineStarWater(entry: WaterFeature, exit: WaterFeature, sitting: string): {
  score: number;
  entryStar: string;
  exitStar: string;
  notes: string;
} {
  const result = analyzeNineStarWater(entry, exit, sitting);

  // 根据吉凶生成古籍断语
  let ancientNote = '';
  if (result.entryStar.includes('贪狼') || result.entryStar.includes('巨门') || result.entryStar.includes('武曲')) {
    ancientNote = `《水龙经》“水对三叉细认踪” — ${result.entryStar}来水为吉`;
  } else {
    ancientNote = `《葬书》“气乘风则散，界水则止” — ${result.entryStar}来水为凶`;
  }
  ancientNote += `；${result.exitStar}去水${result.notes.includes('水去凶方') ? '反为吉' : '不利'}`;

  // 计算分数：来水吉星加分，去水凶星加分
  let score = 50;
  if (result.auspicious) score = 85;
  else if (result.entryStar.includes('贪狼') || result.entryStar.includes('巨门')) score = 70;
  else score = 35;

  // 整合黄泉/八煞水法检查（B1425 修正口径：黄泉八煞以向论，由坐山取对向；未登录向则退回坐山原值）
  const facingOfSitting = OPPOSITE_SHAN[sitting]
    || Object.entries(OPPOSITE_SHAN).find(([, v]) => v === sitting)?.[0]
    || sitting;
  const huangQuanEntry = checkHuangQuan(facingOfSitting, entry.direction);
  if (huangQuanEntry.isHuangQuan) {
    score += huangQuanEntry.penalty;
    ancientNote += `；${huangQuanEntry.description}`;
  }
  const huangQuanExit = checkHuangQuan(facingOfSitting, exit.direction);
  if (huangQuanExit.isHuangQuan) {
    score += huangQuanExit.penalty;
    ancientNote += `；${huangQuanExit.description}`;
  }
  // 八煞黄泉（红囊经，来去皆凶）
  const baShaEntry = checkBaShaHuangQuan(facingOfSitting, entry.direction);
  if (baShaEntry.isBaSha) {
    score += baShaEntry.penalty;
    ancientNote += `；${baShaEntry.description}`;
  }
  const baShaExit = checkBaShaHuangQuan(facingOfSitting, exit.direction);
  if (baShaExit.isBaSha) {
    score += baShaExit.penalty;
    ancientNote += `；${baShaExit.description}`;
  }
  score = Math.min(100, Math.max(0, score));

  return {
    score,
    entryStar: result.entryStar,
    exitStar: result.exitStar,
    notes: ancientNote,
  };
}

// ═══════════════════════════════════════════
// 黄泉水法
// 依据：《入地眼全书》“黄泉煞”章
// ═══════════════════════════════════════════

/**
 * 黄泉水法 - 各朝向的黄泉禁忌方位
 * 依据：《入地眼全书》“黄泉煞”章 + 《红囊经·论八煞黄泉断》（HNJ_045，七向对照逐字语证：
 *       甲→寅、乙→已、丙→巽、庚→申、辛→乾、壬→亥、癸→艮，均已被本表覆盖）
 * 口诀：“庚丁坤上是黄泉，乙丙须防巽水先，
 *        甲癸向中忧见艮，辛壬水路怕当乾。”
 * 语义：以**向**论（B1425 修正：此前参数误名 sitting、文案误写“坐X”，而生产调用方
 *       facing_tokens 传的是朝向；八煞黄泉断亦以向论水）
 */
const HUANG_QUAN_MAP: Record<string, string[]> = {
  // ── 四大黄泉（依据《入地眼全书》；红囊经 HNJ_044 四路黄泉断同口径）──
  // 口诀："庚丁坤上是黄泉，乙丙须防巽水先，
  //        甲癸向中忧见艮，辛壬水路怕当乾。"
  '庚': ['坤', '未', '申'], '丁': ['坤', '未', '申'],
  '乙': ['巽', '辰', '巳'], '丙': ['巽', '辰', '巳'],
  '甲': ['艮', '丑', '寅'], '癸': ['艮', '丑', '寅'],
  '辛': ['乾', '戌', '亥'], '壬': ['乾', '戌', '亥', '巽', '辰', '巳'],
  // ── 八路四路黄泉后四句（B3140 对拍补全：HNJ_044 逐字「乾向若教辛水见。艮逢甲癸宅须迁。巽逢乙丙须当忌。坤向庚丁不可言」）──
  // 原仅由对称反推（壬向忌乾→坐乾忌壬）填壬子癸/甲卯乙/乙辰巳/丁午丙，缺语证字面忌水；
  // B3140 补：乾+辛/艮+癸/巽+丙/坤+庚（语证字面），双山同宫扩展保留。
  '乾': ['辛','壬','子','癸'],
  // 艮向忌甲→坐甲已覆盖; 甲向忌艮→坐艮忌甲
  '艮': ['甲','癸','卯','乙'],
  // 巽向忌乙→坐乙已覆盖; 乙向忌巽→坐巽忌乙
  '巽': ['乙','丙','辰','巳'],
  // 坤向忌丁→坐丁已覆盖; 丁向忌坤→坐坤忌丁
  '坤': ['丁','庚','午','丙'],
  // 补充坐山：子/午/卯/酉/辰/戌/丑/未/申/寅/巳/亥
  '子': ['乾','戌','亥'], '午': ['坤','未','申'],
  '卯': ['艮','丑','寅'], '酉': ['巽','辰','巳'],
  '辰': ['巽','辰','巳'], '戌': ['乾','戌','亥'],
  '丑': ['艮','丑','寅'], '未': ['坤','未','申'],
  '申': ['坤','未','申'], '寅': ['艮','丑','寅'],
  '巳': ['巽','辰','巳'], '亥': ['乾','戌','亥'],
};

/**
 * 黄泉煞位检查
 * 判断来水/去水方位是否犯黄泉
 *
 * B3140 登记口径分歧：红囊经 HNJ_044 注「此专以去水言……坤申同宫，来则为催官故能救人，
 * 去则冲破官禄故能杀人」（来水吉/去水凶）与《入地眼全书》黄泉煞章（来水凶/去水消煞反吉）
 * 两派相反；现实现取入地眼保守口径（来凶去吉），红囊经口径另评不改判。
 */
export function checkHuangQuan(
  facing: string,
  waterFromDirection: string,
  flowType?: '来水' | '去水',
): { isHuangQuan: boolean; penalty: number; description: string } {
  const forbidden = HUANG_QUAN_MAP[facing];
  if (!forbidden) return { isHuangQuan: false, penalty: 0, description: '' };
  if (forbidden.includes(waterFromDirection)) {
    // 黄泉忌核心原则：来水从黄泉方=大凶（破财伤丁），去水向黄泉方反为吉（消煞）
    if (flowType === '去水') {
      return {
        isHuangQuan: false,
        penalty: +10,
        description: `黄泉消煞：向${facing}朝${waterFromDirection}方去水，水去黄泉方反吉（消煞纳福）`,
      };
    }
    return {
      isHuangQuan: true,
      penalty: -30,
      description: `黄泉破局：向${facing}忌${waterFromDirection}方来水（《入地眼全书》黄泉煞章、《红囊经》四路黄泉断），主破财伤丁`,
    };
  }
  return { isHuangQuan: false, penalty: 0, description: '' };
}

// ═══════════════════════════════════════
// 八煞黄泉（B1425 新增）
// 依据：《红囊经·论八煞黄泉断》（HNJ_045 逐字语证）
// “甲向黄泉水在寅……乙向坟前已水流……丙向黄泉巽水流……庚向坟前若见申……
//   辛向黄泉何处寻，朝来乾上损人丁……壬向坟前亥水流……癸向黄泉艮莫流”
// 诗诀未区分来去水（逢之即凶），故来/去水均扣分（诚实登记：无去水反吉依据，不臆补）；
// 丁向不在红囊经八煞断内（诚实缺省，四路黄泉已覆盖丁→坤）
// ═══════════════════════════════════════
const BA_SHA_HUANG_QUAN_MAP: Record<string, string> = {
  '甲': '寅', '乙': '巳', '丙': '巽', '庚': '申', '辛': '乾', '壬': '亥', '癸': '艮',
};

/**
 * 八煞黄泉检查（以向论水）
 * @param facing 朝向（八干之一）
 * @param waterFromDirection 水流经方位（二十四山之一）
 */
export function checkBaShaHuangQuan(
  facing: string,
  waterFromDirection: string,
): { isBaSha: boolean; penalty: number; description: string } {
  const forbidden = BA_SHA_HUANG_QUAN_MAP[facing];
  if (!forbidden) return { isBaSha: false, penalty: 0, description: '' };
  if (forbidden === waterFromDirection) {
    return {
      isBaSha: true,
      penalty: -25,
      description: `八煞黄泉：${facing}向忌${forbidden}方水（《红囊经·论八煞黄泉断》“${facing}向”句），主损丁破财`,
    };
  }
  return { isBaSha: false, penalty: 0, description: '' };
}

// ═══════════════════════════════════════════
// 水体形态检测（反弓/环抱/直冲/斜飞）
// 依据：《地理水龙经》"水形有五种：曲水、直水、横水、环水、反水"
//       《葬书》"气乘风则散，界水则止"
// ═══════════════════════════════════════════

/**
 * 水体形态检测结果
 */
export interface WaterShapeResult {
  /** 水形判定 */
  shape: '环抱' | '反弓' | '直冲' | '斜飞' | '横水' | '无情';
  /** 曲率指标(正=环抱向穴弯曲,负=反弓背穴弯曲) */
  curvature: number;
  /** 评分调整(-30~+20) */
  scoreAdjustment: number;
  /** 断语 */
  description: string;
  /** 检测依据明细 */
  details: {
    startDist: number;    // 水路起点到穴位距离(m)
    midDist: number;      // 水路中段到穴位距离(m)
    endDist: number;      // 水路终点到穴位距离(m)
    avgDist: number;      // 平均距离(m)
    isConvexToXue: boolean; // 水路凸向穴位=环抱
  };
}

/**
 * 检测水体相对穴位的几何形态
 *
 * 核心算法：
 * 1. 取水路path各点到穴位的距离序列 D[i]
 * 2. 计算中段(25%~75%)平均距离 vs 端点(0~25%和75%~100%)平均距离
 * 3. 若中段距离 < 端点距离 → 水凸向穴位 = 环抱有情
 * 4. 若中段距离 > 端点距离 → 水凹离穴位 = 反弓无情
 * 5. 差异极小 → 直水/斜飞
 *
 * 依据：
 * - 《地理水龙经·卷三》"环水聚气主富，反水散气主贫"
 * - 《葬书》"界水则止"：水环抱处气聚，水反背处气散
 * - 《撼龙经》"水缠便是山缠样，缠得真龙如仰掌"
 */
export function detectWaterShape(
  waterPath: [number, number][],
  xueCoord: [number, number],
): WaterShapeResult {
  // 默认结果（路径太短无法判定）
  const defaultResult: WaterShapeResult = {
    shape: '无情',
    curvature: 0,
    scoreAdjustment: 0,
    description: '水路过短，无法判定形态',
    details: { startDist: 0, midDist: 0, endDist: 0, avgDist: 0, isConvexToXue: false },
  };

  if (!waterPath || waterPath.length < 5) return defaultResult;

  // 计算各点到穴位的距离(米)
  const distances: number[] = waterPath.map(([lat, lng]) => {
    const dlat = (lat - xueCoord[0]) * 110540;
    const dlng = (lng - xueCoord[1]) * 111320 * Math.cos(xueCoord[0] * Math.PI / 180);
    return Math.sqrt(dlat * dlat + dlng * dlng);
  });

  const n = distances.length;
  const q1 = Math.floor(n * 0.25);
  const q3 = Math.floor(n * 0.75);

  // 端点区域平均距离（前25% + 后25%）
  let edgeSum = 0, edgeCount = 0;
  for (let i = 0; i < q1; i++) { edgeSum += distances[i]; edgeCount++; }
  for (let i = q3; i < n; i++) { edgeSum += distances[i]; edgeCount++; }
  const edgeAvg = edgeCount > 0 ? edgeSum / edgeCount : 0;

  // 中段区域平均距离（25%~75%）
  let midSum = 0, midCount = 0;
  for (let i = q1; i < q3; i++) { midSum += distances[i]; midCount++; }
  const midAvg = midCount > 0 ? midSum / midCount : 0;

  // 总平均距离
  const totalAvg = distances.reduce((a, b) => a + b, 0) / n;

  // 关键指标：中段距离相对端点距离的比率
  // < 1 表示中段更靠近穴位（环抱）
  // > 1 表示中段更远离穴位（反弓）
  const ratio = edgeAvg > 0 ? midAvg / edgeAvg : 1;

  /**
   * B4041b — **「反弓」的判据改成几何真判据**（原实现只看距离比 ⇒ 4 个地块 100% 误判）。
   *
   * 形法定义（《地理五诀》「反弓者，水弯而背穴」）：**河道弯曲的外侧（凸面）朝向穴场**才是反弓；
   * 水弯向穴是**环抱**（吉）。而 `ratio = midAvg / edgeAvg` 只表达"穴在这段水的侧面还是延长线上"，
   * 与凸凹无关 —— 实测：秦始皇陵 / 北京 / 西湖 / 广州 **4/4 地块、20/20 候选全部被判「水反弓」**，
   * 而 DEM 推演谷线天然"中段远离穴"，于是所有分析都落到"不宜立穴"。
   *
   * 真判据（三点圆弧）：
   *   弦 P0→P1，取中段点 Pm；
   *   水侧 = sign(cross(P1−P0, Pm−P0))，穴侧 = sign(cross(P1−P0, Xue−P0))；
   *   · **同侧** ⇒ 水的中段朝穴的方向凸出 ⇒ **凸面朝穴** ⇒ **反弓**（《地理五诀》「水弯而背穴」）；
   *   · **异侧** ⇒ 穴在弯内 ⇒ **凹面朝穴** ⇒ **环抱**（吉）；
   *   · Pm 到弦的垂距 < 弦长的 5% ⇒ 近似直水 ⇒ **不判反弓**（横水/无情）。
   *
   *   初版把同/异侧写反了（同侧判环抱），锁1 立刻红 —— 几何符号必须用**具体构造**验证，
   *   不能只靠推理（"看着对"在符号翻转上最不可靠）。
   */
  const geo = (() => {
    const p0 = waterPath[0];
    const p1 = waterPath[waterPath.length - 1];
    const pm = waterPath[Math.floor(waterPath.length / 2)];
    const toM = (a: [number, number], b: [number, number]): [number, number] => [
      (b[1] - a[1]) * 111320 * Math.cos(a[0] * Math.PI / 180),
      (b[0] - a[0]) * 110540,
    ];
    const chord = toM(p0, p1);
    const toMid = toM(p0, pm);
    const toXue = toM(p0, xueCoord);
    const cross = (u: [number, number], v: [number, number]): number => u[0] * v[1] - u[1] * v[0];
    const chordLen = Math.hypot(chord[0], chord[1]);
    if (chordLen < 30) return null; // 弦太短：无从判凸凹
    const waterSide = Math.sign(cross(chord, toMid));
    const xueSide = Math.sign(cross(chord, toXue));
    const perpDistM = Math.abs(cross(chord, toMid)) / chordLen;
    const sagittaRatio = perpDistM / chordLen; // 弯曲深度相对弦长
    return { waterSide, xueSide, sagittaRatio, chordLenM: chordLen };
  })();
  /**
   * B4041e — **闭环/面状水体不适用"三点圆弧"**（实测抓到的第 3 层原因）。
   *
   * OSM 的湖/库几何是**闭合多边形**，`P0` 与 `P1` 在环上相邻 ⇒ 弦几乎为零、中点也在环上，
   * `waterSide/xueSide` 变成"穴在多边形哪一侧"的随机结果 ⇒ 反弓/环抱判定失去意义
   * （实测：4 个内陆地块的 OSM 面状水体仍 5/5 判反弓）。
   *
   * 判据：`首尾距离 / 路径总长 < 0.2` ⇒ 视为闭合环 ⇒ **不判反弓/环抱**，按"面状水体"处理
   * （面状水的吉凶由「聚水/割脚/水口」等专门判据负责，不归"反弓"）。
   */
  const loopRatio = (() => {
    const p0 = waterPath[0];
    const p1 = waterPath[waterPath.length - 1];
    const closeM = Math.hypot((p1[0] - p0[0]) * 110540, (p1[1] - p0[1]) * 111320 * Math.cos(p0[0] * Math.PI / 180));
    let total = 0;
    for (let i = 1; i < waterPath.length; i += 1) {
      total += Math.hypot(
        (waterPath[i][0] - waterPath[i - 1][0]) * 110540,
        (waterPath[i][1] - waterPath[i - 1][1]) * 111320 * Math.cos(waterPath[i - 1][0] * Math.PI / 180),
      );
    }
    return total > 0 ? closeM / total : 1;
  })();
  const isClosedRing = loopRatio < 0.2;
  const isStraight = !geo || geo.sagittaRatio < 0.05;                 // 近似直水
  const validSides = !!geo && !isStraight && geo.waterSide !== 0 && geo.xueSide !== 0;
  /**
   * B4057 — **符号纠正**（B4041b 那次把方向改反了，等于把「反弓」判据关掉）。
   *
   * 几何事实：弦 P0→P1，中段 Pm 与穴在同一侧 ⇒ **中段朝穴方向弯** ⇒ 穴在弯**内** ⇒
   *          「凹面朝穴」⇒ **环抱**（水抱穴）。
   * 反之（Pm 与穴异侧）⇒ 穴在弯**外** ⇒ 「凸面朝穴」⇒ **反弓**。
   *
   * 这与距离比 `ratio = midAvg/edgeAvg` 是一致的：中段更近穴 ⇔ ratio < 1 ⇔ 环抱。
   * B4041b 写成"同侧 ⇒ 反弓"，于是 `b1227` 那条**中段向穴凸出**的弧被判成反弓；
   * 而当时我拿"4 地块水反弓 5/5 → 0%"当成功证据 —— **实际是把判据关掉了**
   * （异侧组合罕见 ⇒ 几乎永不触发）。这是本轮最需要记住的一次自我欺骗。
   */
  const waterBowsTowardXue = validSides && geo!.waterSide === geo!.xueSide;  // 凹面朝穴 = 环抱
  const waterBacksXue = validSides && geo!.waterSide !== geo!.xueSide;       // 凸面朝穴 = 反弓
  // 曲率指标：正=环抱，负=反弓
  const curvature = parseFloat(((1 - ratio) * 100).toFixed(2));

  const startDist = Math.round(distances[0]);
  const midDist = Math.round(midAvg);
  const endDist = Math.round(distances[n - 1]);

  // 判定阈值
  // 环抱：中段距离比端点距离小15%以上
  // 反弓：中段距离比端点距离大15%以上
  // 直水：差异在15%以内
  const EMBRACE_THRESHOLD = 0.85;  // ratio < 0.85 = 环抱
  const REVERSE_THRESHOLD = 1.15;  // ratio > 1.15 = 反弓
  const STRAIGHT_THRESHOLD_LOW = 0.92;
  const STRAIGHT_THRESHOLD_HIGH = 1.08;

  let shape: WaterShapeResult['shape'];
  let scoreAdjustment: number;
  let description: string;
  let isConvexToXue: boolean;

  /**
   * B4041c — **反弓必须先满足几何"凸面朝穴"**（B4041b 的落地）。
   *
   * 原逻辑纯看 `ratio`（距离比）⇒ `ratio ≥ 1.15` 一律判反弓 −30，而 DEM 推演谷线天然"中段远离穴"
   * ⇒ 4 个地块 20/20 候选全被判反弓。现在：
   *   · 环抱（+20） 需要 `waterBowsTowardXue`（凹面朝穴）**且** ratio 达标；
   *   · 反弓（−30） 需要 `waterBacksXue`（**凸面朝穴**）**且** ratio 达标；
   *   · 几何判不出（直水/弦太短）时，只给"斜飞 −10"这种轻档，**不进硬否决**。
   */
  /**
   * B4041c — **几何为主、距离比只调强度**。
   *
   * 初版是"先按 ratio 分档、再要求几何"，两个维度交叉时矛盾组合会落到错误档
   * （实测：`ratio=0.30` + 凸面朝穴 ⇒ 两个分支都不满足 ⇒ 落到"轻度环抱 +10"，把最凶的判成吉）。
   * 现在结构：
   *   ① 近似直水（弯曲深度/弦长 < 5%）⇒ 横水/无情，按 ratio 微调；
   *   ② `waterBacksXue`（凸面朝穴）⇒ **反弓**（−30；若中段并未明显远离穴则 −15）；
   *   ③ `waterBowsTowardXue`（凹面朝穴）⇒ **环抱**（+20；若中段并未明显贴近穴则 +10）；
   *   ④ 几何判不出（弦太短）⇒ 不入硬否决，按斜飞 −10。
   */
  if (isClosedRing) {
    // B4041e：闭合环（湖/库面状水体）——「反弓/环抱」不适用，由聚水/割脚判据负责
    shape = '横水';
    scoreAdjustment = 0;
    isConvexToXue = false;
    description = `面状水体（闭合轮廓，首尾距/周长=${(loopRatio * 100).toFixed(1)}%），`
      + `不适用「反弓/环抱」判据，吉凶由聚水/割脚/水口判据负责`;
  } else if (isStraight) {
    // B4041c：直水里再分「直冲」（水流方向指向穴）与「横水」—— 直冲是形煞（-15），横水只是不聚气（-5）
    const startToEnd = Math.atan2(
      waterPath[n - 1][1] - waterPath[0][1],
      waterPath[n - 1][0] - waterPath[0][0],
    );
    const xueToMid = Math.atan2(
      waterPath[Math.floor(n / 2)][1] - xueCoord[1],
      waterPath[Math.floor(n / 2)][0] - xueCoord[0],
    );
    const angleDiff = Math.abs(startToEnd - xueToMid);
    if (angleDiff > Math.PI * 0.6 && angleDiff < Math.PI * 1.4) {
      shape = '直冲';
      scoreAdjustment = -15;
      isConvexToXue = false;
      description = `水路直冲穴位（中段距穴${midDist}m），据《葬书》"直来直去损人丁"，水无弯曲直射为凶，扣${Math.abs(scoreAdjustment)}分`;
    } else {
      shape = '横水';
      scoreAdjustment = -5;
      isConvexToXue = false;
      description = `水路横过穴前（中段距穴${midDist}m），弯曲深度不足，不构成反弓。据《水龙经》横水不聚气，扣${Math.abs(scoreAdjustment)}分`;
    }
  } else if (waterBacksXue) {
    const severe = ratio >= REVERSE_THRESHOLD || ratio <= EMBRACE_THRESHOLD;
    shape = '反弓';
    scoreAdjustment = severe ? -30 : -15;
    isConvexToXue = false;
    description = `水路反弓无情（中段距穴${midDist}m，端点距穴${Math.round(edgeAvg)}m，`
      + `**凸面朝穴**，弯曲深度/弦长=${(geo ? geo.sagittaRatio * 100 : 0).toFixed(1)}%）。`
      + `据《地理水龙经》"反水散气主贫"，水背穴场，离心力将气甩出，主退财破败，扣水法${Math.abs(scoreAdjustment)}分。`
      + `《阳宅十书》"反弓水主人退财"，此为形煞大忌`;
  } else if (waterBowsTowardXue) {
    const strong = ratio <= EMBRACE_THRESHOLD;
    shape = '环抱';
    scoreAdjustment = strong ? 20 : 10;
    isConvexToXue = true;
    description = `水路环抱有情（中段距穴${midDist}m，端点距穴${Math.round(edgeAvg)}m，**凹面朝穴**）。`
      + `据《地理水龙经》"环水聚气主富"，水缠穴场，气聚不散，加水法${scoreAdjustment}分`;
  } else {
    /**
     * 几何判不出凸凹（弦太短 / 点在弦上）：**不入硬否决**，按斜飞轻扣。
     * 形法上"看不出弯向"时不应断言"反弓"（B4041 的教训）。
     */
    shape = '斜飞';
    scoreAdjustment = -10;
    isConvexToXue = false;
    description = `水路形态不明（中段距穴${midDist}m，端点距穴${Math.round(edgeAvg)}m，弦长不足或近似共线），`
      + `不判反弓，按斜飞扣${Math.abs(scoreAdjustment)}分（不入硬否决）`;
  }

  return {
    shape,
    curvature,
    scoreAdjustment,
    description,
    details: {
      startDist,
      midDist,
      endDist,
      avgDist: Math.round(totalAvg),
      isConvexToXue,
    },
  };
}

// ═══════════════════════════════════════════
// 弧形几何泛化检测（供道路/任意线状要素复用）
// ═══════════════════════════════════════════

/** 弧形几何检测结果（detectWaterShape 的纯几何泛化版） */
export interface ArcShapeResult {
  /** 弧形判定：embrace=环抱（凸向参考点）, reverse=反弓（背向参考点）, straight=直线/无明显弧度 */
  arc: 'embrace' | 'reverse' | 'straight';
  /** 中段/端点距离比（<0.85 环抱，>1.15 反弓） */
  ratio: number;
  /** 曲率指标（正=环抱，负=反弓） */
  curvature: number;
  /** 线路到参考点的最近距离（米） */
  minDistance: number;
  /** 线路末段是否直冲参考点（末段方向指向参考点 ±22.5°且端点距离<200m） */
  isRushing: boolean;
}

/**
 * 检测任意线状路径相对参考点的弧形形态（道路反弓/环抱泛化）
 *
 * 与 detectWaterShape 同源算法：中段(25%~75%)平均距离 vs 端点平均距离之比。
 * 剥离水法断语与评分，仅输出几何指标，供道路煞检测（路反弓/路直冲）复用。
 *
 * @param path  线路点序列 [lat, lng][]（与 OSM/DEM 水路同坐标系）
 * @param point 参考点 [lat, lng]（穴位/宅位）
 */
export function detectArcShape(
  path: [number, number][],
  point: [number, number],
): ArcShapeResult {
  const defaultResult: ArcShapeResult = {
    arc: 'straight', ratio: 1, curvature: 0, minDistance: Infinity, isRushing: false,
  };
  if (!path || path.length < 5) {
    // 短路径仍计算最近距离（供近距贴穴判定），无法判弧形
    if (path && path.length > 0) {
      let minD = Infinity;
      for (const [lat, lng] of path) {
        const dlat = (lat - point[0]) * 110540;
        const dlng = (lng - point[1]) * 111320 * Math.cos(point[0] * Math.PI / 180);
        const d = Math.sqrt(dlat * dlat + dlng * dlng);
        if (d < minD) minD = d;
      }
      return { ...defaultResult, minDistance: minD };
    }
    return defaultResult;
  }

  const distances: number[] = path.map(([lat, lng]) => {
    const dlat = (lat - point[0]) * 110540;
    const dlng = (lng - point[1]) * 111320 * Math.cos(point[0] * Math.PI / 180);
    return Math.sqrt(dlat * dlat + dlng * dlng);
  });
  const minDistance = Math.min(...distances);

  const n = distances.length;
  const q1 = Math.floor(n * 0.25);
  const q3 = Math.floor(n * 0.75);

  let edgeSum = 0, edgeCount = 0;
  for (let i = 0; i < q1; i++) { edgeSum += distances[i]; edgeCount++; }
  for (let i = q3; i < n; i++) { edgeSum += distances[i]; edgeCount++; }
  const edgeAvg = edgeCount > 0 ? edgeSum / edgeCount : 0;

  let midSum = 0, midCount = 0;
  for (let i = q1; i < q3; i++) { midSum += distances[i]; midCount++; }
  const midAvg = midCount > 0 ? midSum / midCount : 0;

  const ratio = edgeAvg > 0 ? midAvg / edgeAvg : 1;
  const curvature = parseFloat(((1 - ratio) * 100).toFixed(2));

  // 直冲判定：距参考点最近的端点段方向是否指向参考点
  let isRushing = false;
  const headFirst = distances[0] <= distances[n - 1];
  const endIdx = headFirst ? 0 : n - 1;
  const innerIdx = headFirst ? Math.min(2, n - 1) : Math.max(n - 3, 0);
  if (distances[endIdx] < 200 && endIdx !== innerIdx) {
    // 末段行进方向（从内向端点）与端点→参考点方向的夹角
    const segBearing = Math.atan2(
      path[endIdx][1] - path[innerIdx][1],
      path[endIdx][0] - path[innerIdx][0],
    );
    const toPointBearing = Math.atan2(
      point[1] - path[endIdx][1],
      point[0] - path[endIdx][0],
    );
    let diff = Math.abs(segBearing - toPointBearing);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    isRushing = diff < Math.PI / 8; // ±22.5°
  }

  const arc: ArcShapeResult['arc'] =
    ratio >= 1.15 ? 'reverse' : ratio <= 0.85 ? 'embrace' : 'straight';

  return { arc, ratio, curvature, minDistance, isRushing };
}

/**
 * 对所有水系进行形态检测，返回最近水体的形态结果
 */
export function detectAllWaterShapes(
  waterFeatures: WaterFeature[],
  xueCoord: [number, number],
): WaterShapeResult[] {
  return waterFeatures
    .filter(w => w.path && w.path.length >= 5)
    .map(w => detectWaterShape(w.path!, xueCoord))
    .sort((a, b) => Math.abs(b.curvature) - Math.abs(a.curvature));
}

// ═══════════════════════════════════════════
// 水口判定
// ═══════════════════════════════════════════

/**
 * 水口判定（水流出山脉之间的缺口）
 * 增强版：加入水流改向度检测，夹角>45°才认定为真正关锁
 */
export function findWaterGate(
  dem: DEMGrid,
  waterExit: WaterFeature,
  xuePoint?: [number, number],
): {
  position: [number, number];
  width: number;
  isLocked: boolean;
  lockLevel: 'full' | 'half' | 'none';  // 关锁程度
  leftHeight: number;   // 左侧山体高度
  rightHeight: number;  // 右侧山体高度
  lockDistance: number; // 水口两侧间距
  symmetry: number;     // 左右山对称度 (0~1)
  flowDeflectionDeg: number; // 水流改向角度（度）
} {
  const { width, height } = dem;
  // 以穴位为参考点，未传则回退到网格中心
  const [centerC, centerR] = xuePoint
    ? coordToGrid(dem, xuePoint[0], xuePoint[1])
    : [Math.floor(width / 2), Math.floor(height / 2)];

  const mountains = [
    '壬', '子', '癸', '丑', '艮', '寅',
    '甲', '卯', '乙', '辰', '巽', '巳',
    '丙', '午', '丁', '未', '坤', '申',
    '庚', '酉', '辛', '戌', '乾', '亥',
  ];
  const dirIdx = mountains.indexOf(waterExit.direction);
  const bearing = dirIdx >= 0 ? dirIdx * 15 : 180;
  const radDir = bearing * (Math.PI / 180);
  const sinD = Math.sin(radDir);
  const cosD = Math.cos(radDir);

  let narrowestWidth = Infinity;
  let gateC = centerC;
  let gateR = centerR;
  let bestLeftHeight = 0;
  let bestRightHeight = 0;
  let bestLockDist = 0;

  for (let s = 10; s <= 100; s += 3) {
    const c = Math.round(centerC + sinD * s);
    const r = Math.round(centerR - cosD * s);
    if (c < 0 || c >= width || r < 0 || r >= height) break;

    const perpSin = Math.cos(radDir);
    const perpCos = -Math.sin(radDir);
    let leftMaxElev = 0;
    let rightMaxElev = 0;
    let leftHigh = false;
    let rightHigh = false;

    for (let w = 2; w <= 25; w += 2) {
      const lc = Math.round(c + perpSin * w);
      const lr = Math.round(r + perpCos * w);
      const rc = Math.round(c - perpSin * w);
      const rr = Math.round(r - perpCos * w);

      const centerElev = getElevation(dem, c, r);
      const leftElev = getElevation(dem, lc, lr);
      const rightElev = getElevation(dem, rc, rr);

      if (!isNaN(centerElev) && !isNaN(leftElev)) {
        const leftRelH = leftElev - centerElev;
        if (leftRelH > leftMaxElev) leftMaxElev = leftRelH;
        if (leftRelH > 10) leftHigh = true;
      }
      if (!isNaN(centerElev) && !isNaN(rightElev)) {
        const rightRelH = rightElev - centerElev;
        if (rightRelH > rightMaxElev) rightMaxElev = rightRelH;
        if (rightRelH > 10) rightHigh = true;
      }
    }

    if (leftHigh && rightHigh) {
      const w = 25 * dem.resolution;
      if (w < narrowestWidth) {
        narrowestWidth = w;
        gateC = c;
        gateR = r;
        bestLeftHeight = Math.round(leftMaxElev);
        bestRightHeight = Math.round(rightMaxElev);
        bestLockDist = Math.round(25 * dem.resolution);
      }
    }
  }

  const isLocked = narrowestWidth < Infinity;
  const gateCoord: [number, number] = gridToCoord(dem, gateC, gateR);

  // 关锁程度判定
  let lockLevel: 'full' | 'half' | 'none' = 'none';
  if (isLocked) {
    const avgHeight = (bestLeftHeight + bestRightHeight) / 2;
    const dist = bestLockDist;
    if (avgHeight > 30 && dist < 200) lockLevel = 'full';
    else if (avgHeight > 15 && dist < 400) lockLevel = 'half';
    else lockLevel = 'half';
  }

  // 水流改向度检测：计算关锁前后水流方向向量夹角
  let flowDeflectionDeg = 0;
  if (isLocked && waterExit.path && waterExit.path.length >= 4) {
    const path = waterExit.path;
    // 取关锁点前后各2个路径点估算方向
    const midLen = path.length;
    const beforeIdx = Math.max(0, Math.floor(midLen * 0.3));
    const afterIdx = Math.min(midLen - 1, Math.floor(midLen * 0.7));
    const [lat1, lng1] = path[beforeIdx];
    const [lat2, lng2] = path[Math.min(beforeIdx + 1, midLen - 1)];
    const [lat3, lng3] = path[afterIdx];
    const [lat4, lng4] = path[Math.min(afterIdx + 1, midLen - 1)];
    const v1 = [lat2 - lat1, lng2 - lng1];
    const v2 = [lat4 - lat3, lng4 - lng3];
    const dot = v1[0] * v2[0] + v1[1] * v2[1];
    const mag1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1]) || 1e-9;
    const mag2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1]) || 1e-9;
    const cosAngle = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
    flowDeflectionDeg = Math.round(Math.acos(cosAngle) * (180 / Math.PI));
    // 改向角度不足45°时，降级关锁等级
    if (flowDeflectionDeg < 45 && lockLevel === 'full') {
      lockLevel = 'half';
    }
  }

  // 左右山对称度
  const maxHeight = Math.max(bestLeftHeight, bestRightHeight, 1);
  const symmetry = Math.round((1 - Math.abs(bestLeftHeight - bestRightHeight) / maxHeight) * 100) / 100;

  return {
    position: gateCoord,
    width: isLocked ? Math.round(narrowestWidth) : 0,
    isLocked,
    lockLevel,
    leftHeight: bestLeftHeight,
    rightHeight: bestRightHeight,
    lockDistance: bestLockDist,
    symmetry,
    flowDeflectionDeg,
  };
}

// ═══════════════════════════════════════════
// 禄马贵人计算
// 依据：《催官篇》赖布衣、《地理人子须知》
// ═══════════════════════════════════════════

/**
 * 统一禄马贵人表（精确10天干映射）
 * 依据：《催官篇》赖布衣、《地理人子须知》
 *
 * 天乙贵人分阳贵/阴贵：
 *   - 阳贵（guiRen[0]）：白天出生或阳宅优先，力量偏强
 *   - 阴贵（guiRen[1]）：夜间出生或阴宅优先，力量偏强
 *   阴宅分析中优先取阴贵方位（guiRen[1]）
 *
 * 关键差异：己马在亥（非标准驿马的巳），天干贵人方位与标准八宅贵人表一致
 */
const LU_MA_GUI_REN_TABLE: Record<string, {
  lu: string;        // 禄位地支
  guiRen: string[];  // 贵人地支：[阳贵, 阴贵]
  ma: string;        // 马位地支
}> = {
  '甲': { lu: '寅', guiRen: ['未', '丑'], ma: '申' },  // 阳贵未(西南偏南)，阴贵丑(东北偏北)
  '乙': { lu: '卯', guiRen: ['申', '子'], ma: '巳' },  // 阳贵申(西南偏西)，阴贵子(正北)
  '丙': { lu: '巳', guiRen: ['酉', '亥'], ma: '寅' },  // 阳贵酉(正西)，阴贵亥(西北偏北)
  '丁': { lu: '午', guiRen: ['酉', '亥'], ma: '巳' },  // 阳贵酉(正西)，阴贵亥(西北偏北)
  '戊': { lu: '巳', guiRen: ['丑', '未'], ma: '申' },  // 阳贵丑(东北偏北)，阴贵未(西南偏南)
  '己': { lu: '午', guiRen: ['申', '子'], ma: '亥' },  // 阳贵申(西南偏西)，阴贵子(正北)，马在亥
  '庚': { lu: '申', guiRen: ['丑', '未'], ma: '申' },  // 阳贵丑(东北偏北)，阴贵未(西南偏南)
  '辛': { lu: '酉', guiRen: ['寅', '午'], ma: '亥' },  // 阳贵寅(东北偏东)，阴贵午(正南)
  '壬': { lu: '亥', guiRen: ['巳', '卯'], ma: '寅' },  // 阳贵=巳(夜贵), 阴贵=卯(昼贵)
  '癸': { lu: '子', guiRen: ['卯', '巳'], ma: '巳' },  // 同壬
};

/**
 * 三奇贵人 - 按日干/坐山天干推算
 * 天上三奇（甲戊庚）> 地下三奇（乙丙丁）> 人中三奇（壬癸辛）
 */
const SAN_QI_MAP: Record<string, { type: string; stems: string[] } | null> = {
  '甲': { type: '天上三奇', stems: ['甲', '戊', '庚'] },
  '戊': { type: '天上三奇', stems: ['甲', '戊', '庚'] },
  '庚': { type: '天上三奇', stems: ['甲', '戊', '庚'] },
  '乙': { type: '地下三奇', stems: ['乙', '丙', '丁'] },
  '丙': { type: '地下三奇', stems: ['乙', '丙', '丁'] },
  '丁': { type: '地下三奇', stems: ['乙', '丙', '丁'] },
  '辛': { type: '人中三奇', stems: ['壬', '癸', '辛'] },
  '壬': { type: '人中三奇', stems: ['壬', '癸', '辛'] },
  '癸': { type: '人中三奇', stems: ['壬', '癸', '辛'] },
  '己': null, // 己日干无三奇
};

/** 天官贵人（按日干/坐山天干推算） */
const TIAN_GUAN_GUI_REN: Record<string, string> = {
  '甲': '未', '乙': '辰', '丙': '巳', '丁': '寅',
  '戊': '未', '己': '戌', '庚': '丑', '辛': '午',
  '壬': '巳', '癸': '申',
};

/** 太极贵人（按日干/坐山天干推算，甲乙丙丁庚辛壬癸各2方位，戊己4方位） */
const TAI_JI_GUI_REN: Record<string, string[]> = {
  '甲': ['子', '午'], '乙': ['子', '午'],
  '丙': ['卯', '酉'], '丁': ['卯', '酉'],
  '戊': ['子', '午', '辰', '戌'], '己': ['子', '午', '辰', '戌'],
  '庚': ['寅', '亥'], '辛': ['寅', '亥'],
  '壬': ['巳', '申'], '癸': ['巳', '申'],
};

// ═══════════════════════════════════════════
// 九类贵人数据表
// ═══════════════════════════════════════════

/** 文昌贵人（按日干） */
const WEN_CHANG_GUI_REN: Record<string, string> = {
  '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '巳',
  '己': '午', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯',
};

/** 福星贵人（按日干） */
const FU_XING_GUI_REN: Record<string, string> = {
  '甲': '寅', '乙': '丑', '丙': '子', '丁': '亥', '戊': '戌',
  '己': '酉', '庚': '申', '辛': '未', '壬': '午', '癸': '巳',
};

/** 国印贵人（按日干） */
const GUO_YIN_GUI_REN: Record<string, string> = {
  '甲': '戌', '乙': '亥', '丙': '丑', '丁': '子', '戊': '丑',
  '己': '未', '庚': '辰', '辛': '巳', '壬': '未', '癸': '申',
};

/** 金舆贵人（按日干） */
const JIN_YU_GUI_REN: Record<string, string> = {
  '甲': '辰', '乙': '巳', '丙': '未', '丁': '申', '戊': '未',
  '己': '申', '庚': '戌', '辛': '亥', '壬': '丑', '癸': '寅',
};

/** 将星（按年支/日支三合局） */
const JIANG_XING: Record<string, string> = {
  '寅': '午', '午': '午', '戌': '午',  // 寅午戌局→将星在午
  '申': '子', '子': '子', '辰': '子',  // 申子辰局→将星在子
  '巳': '酉', '酉': '酉', '丑': '酉',  // 巳酉丑局→将星在酉
  '亥': '卯', '卯': '卯', '未': '卯',  // 亥卯未局→将星在卯
};

/** 华盖（按年支/日支三合局） */
const HUA_GAI: Record<string, string> = {
  '寅': '戌', '午': '戌', '戌': '戌',  // 寅午戌局→华盖在戌
  '申': '辰', '子': '辰', '辰': '辰',  // 申子辰局→华盖在辰
  '巳': '丑', '酉': '丑', '丑': '丑',  // 巳酉丑局→华盖在丑
  '亥': '未', '卯': '未', '未': '未',  // 亥卯未局→华盖在未
};

/** 桃花（按年支/日支三合局） */
const TAO_HUA: Record<string, string> = {
  '寅': '卯', '午': '卯', '戌': '卯',  // 寅午戌局→桃花在卯
  '申': '酉', '子': '酉', '辰': '酉',  // 申子辰局→桃花在酉
  '巳': '午', '酉': '午', '丑': '午',  // 巳酉丑局→桃花在午
  '亥': '子', '卯': '子', '未': '子',  // 亥卯未局→桃花在子
};

/** 天德贵人（按月支） */
const TIAN_DE_GUI_REN: Record<string, string> = {
  '寅': '丁', '卯': '申', '辰': '壬', '巳': '辛',
  '午': '亥', '未': '甲', '申': '癸', '酉': '寅',
  '戌': '丙', '亥': '乙', '子': '巳', '丑': '庚',
};

/** 月德贵人（按月支） */
const YUE_DE_GUI_REN: Record<string, string> = {
  '寅': '丙', '卯': '甲', '辰': '壬', '巳': '庚',
  '午': '丙', '未': '甲', '申': '壬', '酉': '庚',
  '戌': '丙', '亥': '甲', '子': '壬', '丑': '庚',
};

/** 地支→后天八卦方位映射 */
const DI_ZHI_TO_BAGUA: Record<string, string> = {
  '子': '坎', '丑': '艮', '寅': '艮', '卯': '震', '辰': '巽', '巳': '巽',
  '午': '离', '未': '坤', '申': '坤', '酉': '兑', '戌': '乾', '亥': '乾',
};

/** 二十四山→天干提取（仅天干山有效） */
const MOUNTAIN_TO_TIANGAN: Record<string, string> = {
  '甲': '甲', '乙': '乙', '丙': '丙', '丁': '丁',
  '庚': '庚', '辛': '辛', '壬': '壬', '癸': '癸',
};

/** 禄马贵人计算结果 */
export interface LuMaGuiRenResult {
  lu: { diZhi: string; direction: string; bagua: string; isAuspicious: boolean; description: string };
  ma: { diZhi: string; direction: string; bagua: string; isAuspicious: boolean; description: string };
  guiRen: Array<{ diZhi: string; direction: string; bagua: string; description: string }>;
  luMaGuiRenScore: number;
  isLuFangOpen: boolean;
  isMaFangOpen: boolean;
  isGuiRenFangOpen: boolean;
  recommendations: string[];
  sanQi?: {
    type: string;        // '天上三奇' | '地下三奇' | '人中三奇'
    established: boolean; // 是否成立（三干齐聚）
    score: number;       // 天上+15, 地下+12, 人中+8
    description: string;
  };
  tianGuanGuiRen?: { diZhi: string; direction: string; isAuspicious: boolean };
  taiJiGuiRen?: Array<{ diZhi: string; direction: string; isAuspicious: boolean }>;
  wenChang?: { diZhi: string; direction: string; score: number };
  fuXing?: { diZhi: string; direction: string; score: number };
  guoYin?: { diZhi: string; direction: string; score: number };
  jinYu?: { diZhi: string; direction: string; score: number };
  jiangXing?: { diZhi: string; direction: string; score: number };
  huaGai?: { diZhi: string; direction: string; score: number };
  taoHua?: { diZhi: string; direction: string; score: number };
  tianDe?: { stem: string; score: number };
  yueDe?: { stem: string; score: number };
  totalGuiRenCount: number; // 贵人总数（天乙+天官+太极+文昌+福星+国印+金舆+将星+华盖+桃花+天德+月德）
}

/** 从地支山提取地支（天干山→纳甲天干转换） */
function getDiZhiFromMountain(mountain: string): string {
  const dizhiMountains = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  if (dizhiMountains.includes(mountain)) return mountain;
  const tianganToDizhi: Record<string, string> = {
    '壬': '子', '癸': '子', '甲': '寅', '乙': '卯',
    '丙': '午', '丁': '午', '庚': '申', '辛': '酉',
  };
  return tianganToDizhi[mountain] || '子';
}

/** 从坐山（地支/八卦）推算等效天干（用于禄/贵人推算） */
function deriveTianGanFromMountain(mountain: string): string {
  const baguaToGan: Record<string, string> = {
    '艮': '甲', '巽': '乙', '坤': '丁', '乾': '辛',
  };
  if (baguaToGan[mountain]) return baguaToGan[mountain];
  const dizhiToGan: Record<string, string> = {
    '子': '壬', '丑': '癸', '寅': '甲', '卯': '乙', '辰': '丙', '巳': '丙',
    '午': '丙', '未': '丁', '申': '庚', '酉': '辛', '戌': '戊', '亥': '壬',
  };
  return dizhiToGan[mountain] || '甲';
}

/**
 * 禄马贵人计算
 *
 * 依据坐山天干推算禄/马/贵人方位，并检查来水/朝向是否匹配。
 * - 禄方来水为吉（禄存得水）
 * - 马方开阔为吉（驿马动则利远行）
 * - 贵人方有朝案为吉
 * - 综合评分：禄30分 + 马25分 + 贵人25分 + 配合度20分
 *
 * @param sittingMountain 坐山（二十四山之一）
 * @param facing          朝向角度（度）
 * @param waterDirections 来水方位数组（二十四山）
 */
export function calculateLuMaGuiRen(
  sittingMountain: string,
  facing: number,
  waterDirections?: string[],
): LuMaGuiRenResult {
  const tianGan = MOUNTAIN_TO_TIANGAN[sittingMountain];
  const effectiveGan = tianGan || deriveTianGanFromMountain(sittingMountain);

  // 从统一禄马贵人表取值
  const luMaData = LU_MA_GUI_REN_TABLE[effectiveGan] || { lu: '寅', guiRen: ['未', '丑'], ma: '申' };
  const luDiZhi = luMaData.lu;
  const luBagua = DI_ZHI_TO_BAGUA[luDiZhi] || '艮';
  const maDiZhi = luMaData.ma;
  const maBagua = DI_ZHI_TO_BAGUA[maDiZhi] || '坤';
  const guiRenDiZhiList = luMaData.guiRen;
  // 阴宅分析：优先取阴贵（guiRen[1]），阳贵作参考
  const yinGuiRen = guiRenDiZhiList[1]; // 阴贵（夜间/阴宅优先）
  const yangGuiRen = guiRenDiZhiList[0]; // 阳贵（白天/阳宅优先）
  const guiRen = [
    {
      diZhi: yinGuiRen,
      direction: yinGuiRen,
      bagua: DI_ZHI_TO_BAGUA[yinGuiRen] || '艮',
      description: `阴贵（天乙贵人·阴）在${yinGuiRen}方（${DI_ZHI_TO_BAGUA[yinGuiRen] || '?'}卦），阴宅优先`,
    },
    {
      diZhi: yangGuiRen,
      direction: yangGuiRen,
      bagua: DI_ZHI_TO_BAGUA[yangGuiRen] || '艮',
      description: `阳贵（天乙贵人·阳）在${yangGuiRen}方（${DI_ZHI_TO_BAGUA[yangGuiRen] || '?'}卦）`,
    },
  ];

  // 检查来水方向匹配
  const waterDirs = waterDirections || [];
  const isLuFangOpen = waterDirs.some(w => w === luDiZhi);
  const isMaFangOpen = waterDirs.some(w => w === maDiZhi);
  const isGuiRenFangOpen = guiRen.some(gr => waterDirs.some(w => w === gr.direction));

  // 阴宅贵人评分：阴贵优先
  const yinGuiOpen = waterDirs.some(w => w === yinGuiRen);
  const yangGuiOpen = waterDirs.some(w => w === yangGuiRen);
  let guiRenScore: number;
  if (yinGuiOpen && yangGuiOpen) {
    guiRenScore = 15; // 双贵齐到
  } else if (yinGuiOpen) {
    guiRenScore = 12; // 阴贵来水（阴宅强加分）
  } else if (yangGuiOpen) {
    guiRenScore = 8;  // 阳贵来水（次加分）
  } else {
    guiRenScore = 0;
  }

  // 评分：禄30 + 马25 + 贵人25 + 配合度20
  const luScore = isLuFangOpen ? 30 : 10;
  const maScore = isMaFangOpen ? 25 : 8;
  const openCount = [isLuFangOpen, isMaFangOpen, isGuiRenFangOpen].filter(Boolean).length;
  const comboScore = openCount === 3 ? 20 : openCount === 2 ? 12 : openCount === 1 ? 5 : 0;

  // ── 三奇贵人检查 ──
  const sanQiInfo = SAN_QI_MAP[effectiveGan];
  let sanQi: LuMaGuiRenResult['sanQi'];
  if (sanQiInfo) {
    // 收集周围方位天干（水口方向 + 四象方位）
    const surroundingStems = new Set<string>();
    for (const w of waterDirs) {
      const gan = MOUNTAIN_TO_TIANGAN[w];
      if (gan) surroundingStems.add(gan);
    }
    // 坐山本身天干也纳入
    surroundingStems.add(effectiveGan);
    // 检查三奇组合三干是否齐聚
    const allPresent = sanQiInfo.stems.every(s => surroundingStems.has(s));
    const qiScore = sanQiInfo.type === '天上三奇' ? 15 : sanQiInfo.type === '地下三奇' ? 12 : 8;
    sanQi = {
      type: sanQiInfo.type,
      established: allPresent,
      score: allPresent ? qiScore : 0,
      description: allPresent
        ? `${sanQiInfo.type}成立（${sanQiInfo.stems.join('')}齐聚），加${qiScore}分`
        : `${sanQiInfo.type}未成立（缺${sanQiInfo.stems.filter(s => !surroundingStems.has(s)).join('')}）`,
    };
  }

  // ── 天官贵人检查 ──
  const tianGuanDZ = TIAN_GUAN_GUI_REN[effectiveGan];
  let tianGuanGuiRen: LuMaGuiRenResult['tianGuanGuiRen'];
  let tianGuanScore = 0;
  if (tianGuanDZ) {
    const tianGuanOpen = waterDirs.some(w => w === tianGuanDZ);
    tianGuanGuiRen = { diZhi: tianGuanDZ, direction: tianGuanDZ, isAuspicious: tianGuanOpen };
    if (tianGuanOpen) tianGuanScore = 10;
  }

  // ── 太极贵人检查 ──
  const taiJiDZList = TAI_JI_GUI_REN[effectiveGan];
  let taiJiGuiRen: LuMaGuiRenResult['taiJiGuiRen'];
  let taiJiScore = 0;
  if (taiJiDZList) {
    taiJiGuiRen = taiJiDZList.map(dz => {
      const isOpen = waterDirs.some(w => w === dz);
      return { diZhi: dz, direction: dz, isAuspicious: isOpen };
    });
    const taiJiOpenCount = taiJiGuiRen.filter(t => t.isAuspicious).length;
    if (taiJiOpenCount > 0) taiJiScore = 8;
  }

  // ── 文昌贵人检查（按日干，来水+8分，利学业文运） ──
  const wenChangDZ = WEN_CHANG_GUI_REN[effectiveGan];
  const wenChangOpen = wenChangDZ ? waterDirs.some(w => w === wenChangDZ) : false;
  const wenChang: LuMaGuiRenResult['wenChang'] = wenChangDZ
    ? { diZhi: wenChangDZ, direction: wenChangDZ, score: wenChangOpen ? 8 : 0 }
    : undefined;

  // ── 福星贵人检查（按日干，来水+10分，主福气） ──
  const fuXingDZ = FU_XING_GUI_REN[effectiveGan];
  const fuXingOpen = fuXingDZ ? waterDirs.some(w => w === fuXingDZ) : false;
  const fuXing: LuMaGuiRenResult['fuXing'] = fuXingDZ
    ? { diZhi: fuXingDZ, direction: fuXingDZ, score: fuXingOpen ? 10 : 0 }
    : undefined;

  // ── 国印贵人检查（按日干，来水+10分，主权力印信） ──
  const guoYinDZ = GUO_YIN_GUI_REN[effectiveGan];
  const guoYinOpen = guoYinDZ ? waterDirs.some(w => w === guoYinDZ) : false;
  const guoYin: LuMaGuiRenResult['guoYin'] = guoYinDZ
    ? { diZhi: guoYinDZ, direction: guoYinDZ, score: guoYinOpen ? 10 : 0 }
    : undefined;

  // ── 金舆贵人检查（按日干，来水+8分，主财富车马） ──
  const jinYuDZ = JIN_YU_GUI_REN[effectiveGan];
  const jinYuOpen = jinYuDZ ? waterDirs.some(w => w === jinYuDZ) : false;
  const jinYu: LuMaGuiRenResult['jinYu'] = jinYuDZ
    ? { diZhi: jinYuDZ, direction: jinYuDZ, score: jinYuOpen ? 8 : 0 }
    : undefined;

  // ── 将星检查（坐山地支作为年支查三合局，来水+8分，主权威将帅） ──
  const sittingDiZhi = getDiZhiFromMountain(sittingMountain);
  const jiangXingDZ = JIANG_XING[sittingDiZhi];
  const jiangXingOpen = jiangXingDZ ? waterDirs.some(w => w === jiangXingDZ) : false;
  const jiangXing: LuMaGuiRenResult['jiangXing'] = jiangXingDZ
    ? { diZhi: jiangXingDZ, direction: jiangXingDZ, score: jiangXingOpen ? 8 : 0 }
    : undefined;

  // ── 华盖检查（坐山地支作为年支查三合局，来水+6分，主才艺宗教） ──
  const huaGaiDZ = HUA_GAI[sittingDiZhi];
  const huaGaiOpen = huaGaiDZ ? waterDirs.some(w => w === huaGaiDZ) : false;
  const huaGai: LuMaGuiRenResult['huaGai'] = huaGaiDZ
    ? { diZhi: huaGaiDZ, direction: huaGaiDZ, score: huaGaiOpen ? 6 : 0 }
    : undefined;

  // ── 桃花检查（坐山地支作为年支查三合局，来水+5分，主人缘） ──
  const taoHuaDZ = TAO_HUA[sittingDiZhi];
  const taoHuaOpen = taoHuaDZ ? waterDirs.some(w => w === taoHuaDZ) : false;
  const taoHua: LuMaGuiRenResult['taoHua'] = taoHuaDZ
    ? { diZhi: taoHuaDZ, direction: taoHuaDZ, score: taoHuaOpen ? 5 : 0 }
    : undefined;

  // ── 天德贵人检查（坐山地支作为月支，来水+10分，主化解灾厄） ──
  const tianDeStem = TIAN_DE_GUI_REN[sittingDiZhi];
  const tianDeOpen = tianDeStem ? waterDirs.some(w => w === tianDeStem) : false;
  const tianDe: LuMaGuiRenResult['tianDe'] = tianDeStem
    ? { stem: tianDeStem, score: tianDeOpen ? 10 : 0 }
    : undefined;

  // ── 月德贵人检查（坐山地支作为月支，来水+10分，主化解灾厄） ──
  const yueDeStem = YUE_DE_GUI_REN[sittingDiZhi];
  const yueDeOpen = yueDeStem ? waterDirs.some(w => w === yueDeStem) : false;
  const yueDe: LuMaGuiRenResult['yueDe'] = yueDeStem
    ? { stem: yueDeStem, score: yueDeOpen ? 10 : 0 }
    : undefined;

  // ── 贵人综合计数 ──
  let totalGuiRenCount = 0;
  if (yinGuiOpen) totalGuiRenCount++;
  if (yangGuiOpen) totalGuiRenCount++;
  if (tianGuanGuiRen?.isAuspicious) totalGuiRenCount++;
  if (taiJiGuiRen) totalGuiRenCount += taiJiGuiRen.filter(t => t.isAuspicious).length;
  if (sanQi?.established) totalGuiRenCount++; // 三奇视为特殊贵人
  if (wenChangOpen) totalGuiRenCount++;
  if (fuXingOpen) totalGuiRenCount++;
  if (guoYinOpen) totalGuiRenCount++;
  if (jinYuOpen) totalGuiRenCount++;
  if (jiangXingOpen) totalGuiRenCount++;
  if (huaGaiOpen) totalGuiRenCount++;
  if (taoHuaOpen) totalGuiRenCount++;
  if (tianDeOpen) totalGuiRenCount++;
  if (yueDeOpen) totalGuiRenCount++;

  // 贵人越多越吉：额外递增奖励
  const guiRenMultiBonus = totalGuiRenCount >= 3 ? 10 : totalGuiRenCount >= 2 ? 5 : 0;

  // 9类贵人评分汇总
  const extraGuiRenScore =
    (wenChang?.score ?? 0) + (fuXing?.score ?? 0) + (guoYin?.score ?? 0) +
    (jinYu?.score ?? 0) + (jiangXing?.score ?? 0) + (huaGai?.score ?? 0) +
    (taoHua?.score ?? 0) + (tianDe?.score ?? 0) + (yueDe?.score ?? 0);

  const luMaGuiRenScore = Math.min(
    100,
    luScore + maScore + guiRenScore + tianGuanScore + taiJiScore +
    (sanQi?.score ?? 0) + comboScore + guiRenMultiBonus + extraGuiRenScore,
  );

  const recommendations: string[] = [];
  if (!isLuFangOpen) {
    recommendations.push(`禄方在${luDiZhi}（${luBagua}卦），宜引${luDiZhi}方来水以催禄`);
  } else {
    recommendations.push(`禄方${luDiZhi}已有来水，禄存得水，主财源广进`);
  }
  if (!isMaFangOpen) {
    recommendations.push(`马方在${maDiZhi}（${maBagua}卦），宜保持${maDiZhi}方开阔以催驿马`);
  } else {
    recommendations.push(`马方${maDiZhi}已有水动，驿马动利远行、升迁`);
  }
  if (!isGuiRenFangOpen) {
    recommendations.push(`贵人方在${guiRen.map(g => g.direction).join('/')}，宜有朝案山以催贵人`);
  } else {
    recommendations.push('贵人方有朝案，主得贵人相助');
  }
  if (tianGuanGuiRen && !tianGuanGuiRen.isAuspicious) {
    recommendations.push(`天官贵人在${tianGuanGuiRen.direction}方，宜引${tianGuanGuiRen.direction}方来水以催天官贵人`);
  }
  if (sanQi && !sanQi.established) {
    recommendations.push(sanQi.description);
  }
  if (wenChang && !wenChangOpen) {
    recommendations.push(`文昌贵人在${wenChang.diZhi}方，宜引${wenChang.diZhi}方来水以催文运`);
  }
  if (fuXing && !fuXingOpen) {
    recommendations.push(`福星贵人在${fuXing.diZhi}方，宜引${fuXing.diZhi}方来水以催福气`);
  }
  if (guoYin && !guoYinOpen) {
    recommendations.push(`国印贵人在${guoYin.diZhi}方，宜引${guoYin.diZhi}方来水以催权力印信`);
  }
  if (jinYu && !jinYuOpen) {
    recommendations.push(`金舆贵人在${jinYu.diZhi}方，宜引${jinYu.diZhi}方来水以催财富车马`);
  }

  return {
    lu: {
      diZhi: luDiZhi, direction: luDiZhi, bagua: luBagua,
      isAuspicious: isLuFangOpen,
      description: `${effectiveGan}禄在${luDiZhi}方（${luBagua}卦），${isLuFangOpen ? '得来水催禄吉' : '未得来水'}`,
    },
    ma: {
      diZhi: maDiZhi, direction: maDiZhi, bagua: maBagua,
      isAuspicious: isMaFangOpen,
      description: `驿马在${maDiZhi}方（${maBagua}卦），${isMaFangOpen ? '得水动吉' : '未得水动'}`,
    },
    guiRen, luMaGuiRenScore,
    isLuFangOpen, isMaFangOpen, isGuiRenFangOpen,
    recommendations,
    sanQi,
    tianGuanGuiRen,
    taiJiGuiRen,
    wenChang, fuXing, guoYin, jinYu,
    jiangXing, huaGai, taoHua,
    tianDe, yueDe,
    totalGuiRenCount,
  };
}

// ═══════════════════════════════════════════
// 三合取吉综合评分
// ═══════════════════════════════════════════

/**
 * 三合取吉综合评分
 *
 * 整合十二长生位、三吉六秀、黄泉、禄马贵人的综合水法评分：
 * - 长生/帝旺/临官方来水 → +15分
 * - 死/绝/墓方去水 → +10分
 * - 三吉方位来水 → +10分
 * - 六秀方位来水 → +5分
 * - 黄泉方位来水 → -30分
 * - 禄方来水 → +10分
 * - 贵人方来水 → +8分
 */
export function evaluateSanheComprehensiveScore(
  entry: WaterFeature,
  exit: WaterFeature,
  sitting: string,
): {
  score: number;
  notes: string;
  sanheScore: number;
  luMaGuiRenResult: LuMaGuiRenResult;
  breakdown: {
    changShengBonus: number;
    sanJiBonus: number;
    liuXiuBonus: number;
    huangQuanPenalty: number;
    luFangBonus: number;
    guiRenBonus: number;
    maFangBonus: number;
    comboBonus: number;
  };
} {
  const notes: string[] = [];
  let score = 50;

  // 1. 三合水法基础评分
  const sanheResult = evaluateSanheWaterScore(entry, exit, sitting);
  notes.push(`三合水法：${sanheResult.notes}`);

  // 2. 十二长生位加分
  let changShengBonus = 0;
  if (['长生', '帝旺', '临官'].includes(sanheResult.entryStage)) {
    changShengBonus = 15;
    notes.push(`${sanheResult.entryStage}方来水+${changShengBonus}分`);
  }
  if (['死', '绝', '墓'].includes(sanheResult.exitStage)) {
    changShengBonus += 10;
    notes.push(`${sanheResult.exitStage}方去水+10分`);
  }
  score += changShengBonus;

  // 3. 三吉六秀方位（辅星翻卦水法体系）
  let sanJiBonus = 0;
  let liuXiuBonus = 0;
  const entryNineStar = getNineStarForDirection(sitting, entry.direction);
  const liuXiuResult = evaluateLiuXiu(entryNineStar.name);
  if (liuXiuResult.level === '三吉') {
    sanJiBonus = 15;
    notes.push(`三吉方位来水（${entryNineStar.name}星）+${sanJiBonus}分`);
  } else if (liuXiuResult.level === '六秀') {
    liuXiuBonus = 8;
    notes.push(`六秀方位来水（${entryNineStar.name}星，半吉）+${liuXiuBonus}分`);
  }
  score += sanJiBonus + liuXiuBonus;

  // 5. 黄泉检查（方向性：来水忌、去水吉）
  let huangQuanPenalty = 0;
  const hqEntry = checkHuangQuan(sitting, entry.direction, '来水');
  if (hqEntry.isHuangQuan) {
    huangQuanPenalty = hqEntry.penalty;
    notes.push(hqEntry.description);
  }
  const hqExit = checkHuangQuan(sitting, exit.direction, '去水');
  if (hqExit.penalty > 0) {
    huangQuanPenalty += hqExit.penalty;
    notes.push(hqExit.description);
  } else if (hqExit.isHuangQuan) {
    huangQuanPenalty += hqExit.penalty;
    notes.push(hqExit.description);
  }
  score += huangQuanPenalty;

  // 5. 禄马贵人评分（阴宅分金应用）
  const luMaGuiRenResult = calculateLuMaGuiRen(sitting, 0, [entry.direction]);
  let luFangBonus = 0;
  let maFangBonus = 0;
  let guiRenBonus = 0;
  // 禄方来水：大吉，催官催禄（+15分）
  if (luMaGuiRenResult.isLuFangOpen) {
    luFangBonus = 15;
    notes.push(`禄方${luMaGuiRenResult.lu.direction}来水，催官催禄+${luFangBonus}分`);
  }
  // 马方开阔/动：主出行、远游（+10分）
  if (luMaGuiRenResult.isMaFangOpen) {
    maFangBonus = 10;
    notes.push(`马方${luMaGuiRenResult.ma.direction}水动，利出行远游+${maFangBonus}分`);
  }
  // 贵人方有朝案：主贵人扶持（+12分）
  if (luMaGuiRenResult.isGuiRenFangOpen) {
    guiRenBonus = 12;
    notes.push(`贵人方来水，主贵人扶持+${guiRenBonus}分`);
  }
  // 三者兼备：额外加+20分
  let comboBonus = 0;
  if (luMaGuiRenResult.isLuFangOpen && luMaGuiRenResult.isMaFangOpen && luMaGuiRenResult.isGuiRenFangOpen) {
    comboBonus = 20;
    notes.push(`禄马贵人三者兼备，额外+${comboBonus}分`);
  }
  score += luFangBonus + maFangBonus + guiRenBonus + comboBonus;

  // 7. 整合三合基础分与附加分
  score = Math.round(score * 0.5 + sanheResult.score * 0.5);
  score = Math.min(100, Math.max(0, score));

  return {
    score,
    notes: notes.join('；'),
    sanheScore: sanheResult.score,
    luMaGuiRenResult,
    breakdown: { changShengBonus, sanJiBonus, liuXiuBonus, huangQuanPenalty, luFangBonus, guiRenBonus, maFangBonus, comboBonus },
  };
}

// ═══════════════════════════════════════════
// 水口砂六类（R15-T1.6）
// ═══════════════════════════════════════════

/** 二十四山 → 方位角（度，0=北顺时针） */
const MOUNTAIN_BEARING: Record<string, number> = (() => {
  const names = ['壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥'];
  const map: Record<string, number> = {};
  names.forEach((n, i) => { map[n] = i * 15; });
  return map;
})();

/**
 * 去水方位角（度）。优先用去水道末段航向，回退二十四山方位
 */
function waterExitBearingDeg(waterExit: WaterFeature | undefined): number {
  if (waterExit?.path && waterExit.path.length >= 2) {
    const a = waterExit.path[waterExit.path.length - 2];
    const b = waterExit.path[waterExit.path.length - 1];
    const rad = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return (rad * 180 / Math.PI + 360) % 360;
  }
  if (waterExit?.direction && MOUNTAIN_BEARING[waterExit.direction] != null) {
    return MOUNTAIN_BEARING[waterExit.direction];
  }
  return 0;
}

/** 从原点沿方位角偏移 distM 米（经纬度近似） */
function offsetBearing(origin: [number, number], bearingDeg: number, distM: number): [number, number] {
  const rad = bearingDeg * Math.PI / 180;
  return [
    origin[0] + Math.cos(rad) * distM / 110540,
    origin[1] + Math.sin(rad) * distM / (111320 * Math.cos(origin[0] * Math.PI / 180)),
  ];
}

/** 两点近似距离（米） */
function approxDistM(a: [number, number], b: [number, number]): number {
  const dLat = (a[0] - b[0]) * 110540;
  const dLng = (a[1] - b[1]) * 111320 * Math.cos((a[0] + b[0]) / 2 * Math.PI / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

/**
 * 水口砂六类检测（R15-T1.6）
 * 以去水口为基准，按方位+形态分类（纯函数，无 UI 依赖）：
 * - 罗星：水口下游独立峰（300-1500m 单峰突起，塞水口主贵）
 * - 罗城：水口外环列屏障（优先复用 fortress 罗城点集，否则环形扫描兜底）
 * - 华表：双峰高耸对峙夹水（两翼峰均高 > 45m 且对称）
 * - 北辰：水口正中孤立尖体（3×3 邻域局部极大且高出邻域均值 > 10m）
 * - 捍门：两岸对山夹锁（两翼峰均高 25-45m 且对称）
 * - 鱼袋：水口侧翼低矮平顶印台（相对高差 10-25m、2 格邻域平坦）
 */
export function detectWaterMouthSands(
  xuePoint: [number, number],
  waterExit: WaterFeature | undefined,
  dem: DEMGrid,
  options?: { fortress?: [number, number][]; radius?: number },
): WaterMouthSand[] {
  const sands: WaterMouthSand[] = [];
  const radius = options?.radius ?? 1500;
  const bearingDeg = waterExitBearingDeg(waterExit);
  // 水口位置：去水路径末端；回退为沿去水方位 700m 处
  const gate: [number, number] = (waterExit?.path && waterExit.path.length > 0)
    ? waterExit.path[waterExit.path.length - 1]
    : offsetBearing(xuePoint, bearingDeg, 700);
  const [gc, gr] = coordToGrid(dem, gate[0], gate[1]);
  const gateElev = getElevation(dem, gc, gr);
  if (isNaN(gateElev)) return sands;
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const xueElev = getElevation(dem, xc, xr);
  const res = dem.resolution;
  const push = (type: WaterMouthSand['type'], pos: [number, number], distFromGateM: number, desc: string) => {
    sands.push({
      type, pos,
      distM: Math.round(approxDistM(xuePoint, pos)),
      distFromGateM: Math.round(distFromGateM),
      desc,
    });
  };

  // 1. 罗星：沿去水方向剖面找独立峰（相对水口高 ≥ 15m，峰幅 ≥ 8m，前后 2 格均下降）
  const profile: { lat: number; lng: number; elev: number; dist: number }[] = [];
  for (let s = 1; s <= Math.floor(radius / res); s++) {
    const p = offsetBearing(gate, bearingDeg, s * res);
    const [pc, pr] = coordToGrid(dem, p[0], p[1]);
    const e = getElevation(dem, pc, pr);
    if (!isNaN(e)) profile.push({ lat: p[0], lng: p[1], elev: e, dist: s * res });
  }
  for (let i = 2; i < profile.length - 2; i++) {
    const p = profile[i];
    if (p.elev - gateElev < 15) continue;
    if (p.elev <= profile[i - 1].elev || p.elev < profile[i + 1].elev) continue;
    if (p.elev - profile[i - 1].elev < 8 || p.elev - profile[i + 1].elev < 8) continue;
    if (p.elev <= profile[i - 2].elev || p.elev <= profile[i + 2].elev) continue; // 独立单峰
    push('罗星', [p.lat, p.lng], p.dist,
      `水口下游 ${Math.round(p.dist)}m 独立峰，峰高 ${Math.round(p.elev - gateElev)}m（罗星塞水口，主贵）`);
    break;
  }

  // 2. 横向剖面：垂直水流方向 ±800m 采样（供华表/捍门/鱼袋）
  const perpDeg = (bearingDeg + 90) % 360;
  const wing: { lat: number; lng: number; elev: number; dist: number; side: 1 | -1 }[] = [];
  for (let s = 1; s <= Math.floor(800 / res); s++) {
    const pl = offsetBearing(gate, perpDeg, s * res);
    const pr2 = offsetBearing(gate, (perpDeg + 180) % 360, s * res);
    for (const [p, side] of [[pl, 1], [pr2, -1]] as [typeof pl, 1 | -1][]) {
      const [pc, prc] = coordToGrid(dem, p[0], p[1]);
      const e = getElevation(dem, pc, prc);
      if (!isNaN(e)) wing.push({ lat: p[0], lng: p[1], elev: e, dist: s * res, side });
    }
  }

  // 华表/捍门：两翼各取最高峰（相对水口高 ≥ 25m），对称（高差 ≤ 25m）才成对
  let leftPeak: (typeof wing)[number] | undefined;
  let rightPeak: (typeof wing)[number] | undefined;
  for (const w of wing) {
    const relH = w.elev - gateElev;
    if (relH < 25) continue;
    const ref = w.side === 1 ? leftPeak : rightPeak;
    if (!ref || w.elev > ref.elev) {
      if (w.side === 1) leftPeak = w; else rightPeak = w;
    }
  }
  if (leftPeak && rightPeak && Math.abs(leftPeak.elev - rightPeak.elev) <= 25) {
    const avgH = ((leftPeak.elev + rightPeak.elev) / 2) - gateElev;
    const rep = leftPeak.elev >= rightPeak.elev ? leftPeak : rightPeak;
    const opp = rep === leftPeak ? rightPeak : leftPeak;
    const gap = Math.round(approxDistM([leftPeak.lat, leftPeak.lng], [rightPeak.lat, rightPeak.lng]));
    if (avgH > 45) {
      push('华表', [rep.lat, rep.lng], rep.dist,
        `双峰对峙夹水（峰距 ${gap}m，均高 ${Math.round(avgH)}m），高耸如华表`);
    } else if (avgH >= 25) {
      push('捍门', [rep.lat, rep.lng], rep.dist,
        `两岸对山夹锁（峰距 ${gap}m，均高 ${Math.round(avgH)}m），如门闩锁水`);
    }
  }

  // 3. 鱼袋：水口侧翼低矮平顶印台（相对高差 10-25m、2 格邻域平坦）
  for (const w of wing) {
    const relH = w.elev - gateElev;
    if (relH < 10 || relH > 25) continue;
    const [wc, wr] = coordToGrid(dem, w.lat, w.lng);
    let flat = true;
    outer:
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        if (dr === 0 && dc === 0) continue;
        const e2 = getElevation(dem, wc + dc, wr + dr);
        if (!isNaN(e2) && Math.abs(e2 - w.elev) > 8) { flat = false; break outer; }
      }
    }
    if (flat) {
      push('鱼袋', [w.lat, w.lng], w.dist,
        `水口侧翼低矮平顶 ${Math.round(relH)}m，形如印台（鱼袋三印）`);
      break;
    }
  }

  // 4. 北辰：水口正中 3×3 邻域孤立尖体（高出邻域均值 > 10m）
  {
    let beichen: [number, number] | undefined;
    let bestScore = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const e = getElevation(dem, gc + dc, gr + dr);
        if (isNaN(e)) continue;
        const nb: number[] = [];
        for (let dr2 = -1; dr2 <= 1; dr2++) {
          for (let dc2 = -1; dc2 <= 1; dc2++) {
            if (dr2 === 0 && dc2 === 0) continue;
            const e2 = getElevation(dem, gc + dc2 + dc, gr + dr2 + dr);
            if (!isNaN(e2)) nb.push(e2);
          }
        }
        if (nb.length < 4) continue;
        const mean = nb.reduce((s, v) => s + v, 0) / nb.length;
        if (e - mean > 10 && e - mean > bestScore) {
          bestScore = e - mean;
          beichen = gridToCoord(dem, gc + dc, gr + dr);
        }
      }
    }
    if (beichen) {
      push('北辰', beichen, approxDistM(gate, beichen),
        `水口正中孤立尖体，高于周边均值 ${Math.round(bestScore)}m（北辰镇水，主贵而速发）`);
    }
  }

  // 5. 罗城：水口外环列（优先复用 fortress 罗城点集，否则环形扫描兜底）
  if (options?.fortress && options.fortress.length > 5) {
    let rep: [number, number] | undefined;
    let bestD = Infinity;
    let inSector = 0;
    for (const f of options.fortress) {
      const dGate = approxDistM(gate, f);
      if (dGate < 2000) inSector++;
      const fBearing = (Math.atan2(f[1] - xuePoint[1], f[0] - xuePoint[0]) * 180 / Math.PI + 360) % 360;
      const diff = Math.min(Math.abs(fBearing - bearingDeg), 360 - Math.abs(fBearing - bearingDeg));
      if (diff < 90 && dGate < bestD) { bestD = dGate; rep = f; }
    }
    if (rep) {
      push('罗城', rep, bestD,
        `水口外罗城环列 ${inSector} 个方位屏障，于去水方位收束（罗城绕抱，贵气）`);
    }
  } else {
    const ring: [number, number][] = [];
    for (let a = 0; a < 360; a += 15) {
      for (let d = 0.6; d <= 1.0; d += 0.2) {
        const p = offsetBearing(gate, a, radius * d);
        const [pc, pr] = coordToGrid(dem, p[0], p[1]);
        const e = getElevation(dem, pc, pr);
        if (!isNaN(e) && e - gateElev > 20) { ring.push(p); break; }
      }
    }
    if (ring.length >= 6) {
      const mid = ring[Math.floor(ring.length / 2)];
      push('罗城', mid, approxDistM(gate, mid),
        `水口外环形屏障覆盖 ${ring.length * 15}° 方位（${ring.length}/24，罗城周匝）`);
    }
  }

  // 距穴位由近及远排序
  sands.sort((a, b) => a.distM - b.distM);
  return sands;
}
