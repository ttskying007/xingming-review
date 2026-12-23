/**
 * 阴宅元运/双星理气 token 生产（阶段五：死规则接通 P1#5 第一批）
 *
 * 依据《沈氏玄空学》生成条文族（passages/generated/genYunDetail.genYun216.genDualStar）
 * 的触发需求，从罗盘坐向 + 建穴元运生产 feature_match token：
 *
 *   yun{运}_{坐山}_{向山}   —— 216 组宅运组合（每运 24 坐向组合）
 *   yund_{运}_{向山}_{0-3}  —— 运盘向星四态（0 当旺/1 退气/2 进气/3 煞气）
 *   dual_p{运}_{山}_双星    —— 双星会坐/会向（GEN_DUALSTAR 双星条目共用此 token）
 *
 * 法理依据（ developer_note，工程口径——生成条文族自身即按此四态组织）：
 *   - 当旺（0）：运星飞临向方（向星=当运旺星）；
 *   - 退气（1）：向星为已过之运（运序在当前运之前）；
 *   - 进气（2）：向星为未来之运（运序在当前运之后）；
 *   - 煞气（3）：其余（合十/伏吟等复杂格局并入，条文族按 4 态闭环）。
 *
 * 元运来源优先级：input.moveInYear（用户显式建穴/迁葬年）→ 当前公历年份（默认口径，
 * 与 yang/xuankong.getPeriod 相同）。period 解算复用 yang/xuankong.getPeriod。
 *
 * 诚实化边界：
 *   - dual 只产「双星」家族 token（到山/上山/全盘/伏吟判定依赖全盘星象综合，
 *     与 checkFourPatterns 口径交叉，不在本批冒进）；
 *   - 兼向（isJian）替卦情形不产 yund/dual token（替卦盘面不同，避免误判）；
 *   - 坐-向非标准对向组合（如坤山艮向）时 yun token 缺省不产（genYun216 仅覆盖
 *     24 标准坐向对，诚实缺省）。
 */
import type { YinHouseInput } from '../types';
import { PERIOD_YEARS } from '../constants';
import { buildFlyingStarChart } from '../yang/xuankong';

/** 二十四山标准对向表（genYun216 覆盖的 24 组合；反向同表） */
export const OPPOSITE_SHAN: Record<string, string> = {
  '壬': '丙', '子': '午', '癸': '丁',
  '丑': '未', '艮': '坤', '寅': '申',
  '甲': '庚', '卯': '酉', '乙': '辛',
  '辰': '戌', '巽': '乾', '巳': '亥',
};

/**
 * 运星序关系 → 向星四态（0 当旺 / 1 退气 / 2 进气 / 3 煞气）
 * 口径：旺=当运星临向；进气=下运星临向（未来近气）；退气=上运星临向（已过近气）；
 * 其余=煞气（远气/伏吟反吟等复杂星象并入）。四态闭环，与生成条文族一致。
 */
function facingStarState(facingStar: number, period: number): 0 | 1 | 2 | 3 {
  if (facingStar === period) return 0;
  const next = period === 9 ? 1 : period + 1;
  const prev = period === 1 ? 9 : period - 1;
  if (facingStar === next) return 2;
  if (facingStar === prev) return 1;
  return 3;
}

/**
 * 解算建穴年份所属元运（1-9），失败返回 0。
 * 主区间 1864-2043 走 PERIOD_YEARS 查表（与 yang/xuankong 同口径）；
 * 2044 起按标准下元循环自实现（9 运 2024-2043 → 1 运 2044-2063 循环）——
 * ⚠ xuankong.getPeriod 的 2044+ 回退分支存在 off-by-one（2044 算出 2 运），
 * 已登记 P2；本模块不沿用该缺陷口径，也不在阶段五顺手改阳宅引擎语义。
 */
function resolvePeriod(year: number): number {
  for (let p = 1; p <= 9; p++) {
    const range = PERIOD_YEARS[p];
    if (range && year >= range[0] && year <= range[1]) return p;
  }
  if (year >= 2044) {
    // 2044-2063=1运, 2064-2083=2运, ...（2024 为 9 运起点循环）
    return ((Math.floor((year - 2024) / 20) + 8) % 9) + 1;
  }
  return 0; // 1864 前超出覆盖，诚实拒绝
}

export interface PeriodTokenResult {
  /** 生产出的 token 列表（追加到 terrainFeatures） */
  tokens: string[];
  /** 解算说明（审计可见） */
  note: string;
  /** 使用的元运（1-9）；无法解算时为 0 */
  period: number;
  /** 元运来源 */
  source: 'moveInYear' | 'currentYear' | 'unavailable';
}

/**
 * 从阴宅输入 + 罗盘结果生产元运理气 token。
 * 纯追加：失败/缺省时返回空 tokens，不阻塞主分析。
 */
export function producePeriodTokens(
  input: YinHouseInput,
  luopan: { sitting: string; facing: string; isJian: boolean } | null | undefined,
): PeriodTokenResult {
  const tokens: string[] = [];
  const year = input.moveInYear ?? new Date().getFullYear();
  const source: PeriodTokenResult['source'] = input.moveInYear ? 'moveInYear' : 'currentYear';

  let period = 0;
  try {
    period = resolvePeriod(year);
  } catch {
    return { tokens, note: '元运解算失败', period: 0, source: 'unavailable' };
  }
  if (!period || period < 1 || period > 9) {
    return { tokens, note: '元运超出 1-9 范围', period: 0, source: 'unavailable' };
  }
  if (!luopan || !luopan.sitting || !luopan.facing) {
    return { tokens, note: `元运 ${period}（${source === 'moveInYear' ? '建穴年' : '默认当前年'}），坐向缺失不产理气 token`, period, source };
  }

  // 兼向替卦：盘面不同，本批诚实缺省（不冒充下卦盘判定）
  if (luopan.isJian) {
    return { tokens, note: `元运 ${period}；兼向替卦盘不产 yund/dual token（待替卦口径接通）`, period, source };
  }

  const { sitting, facing } = luopan;

  // ① yun{运}_{坐}_{向}：genYun216 24 标准坐向组合（双向查表）
  const facingOfSitting = OPPOSITE_SHAN[sitting];
  const sittingOfFacing = OPPOSITE_SHAN[facing];
  if (facingOfSitting === facing) {
    tokens.push(`yun${period}_${sitting}_${facing}`);
  } else if (sittingOfFacing === sitting) {
    // 反向组合（如坤山艮向）：genYun216 同表覆盖，token 以「坐_向」序组织
    tokens.push(`yun${period}_${sitting}_${facing}`);
  }
  // 非标准组合（如壬山艮向）：诚实缺省不产

  // ② 排盘得向星四态 + 双星（复用阳宅玄空排盘核心，同一沈氏口径）
  try {
    // 阴宅以向山度数近似排盘入参（无兼向时 isJian=false 不触发替卦分支）
    const chart = buildFlyingStarChart(sitting, facing, year, false);
    const palaces = chart.palaces ?? [];
    const facingPalace = palaces.find(p => p.direction === directionOfShan(facing));
    if (facingPalace) {
      const state = facingStarState(facingPalace.facingStar, period);
      tokens.push(`yund_${period}_${facing}_${state}`);
    }

    // ③ dual_p{运}_{山}_双星：双星会坐（山星向星同到坐山宫）或会向（同到向山宫）
    // token 家族仅覆盖 8 山（壬丑甲辰丙未庚戌），其余坐山诚实缺省
    // ⚠ GEN_DUALSTAR 双星会坐/会向两条共用同一 token，触发时成对命中（生成器
    // 设计缺陷，P2 登记）；生产端仍按实际格局产出，不改条文。
    const DUAL_FAM_MOUNTAINS = new Set(['壬', '丑', '甲', '辰', '丙', '未', '庚', '戌']);
    const sittingPalace = palaces.find(p => p.direction === directionOfShan(sitting));
    const p = `dual_p${period}`;
    if (sittingPalace && facingPalace && DUAL_FAM_MOUNTAINS.has(sitting)) {
      if (sittingPalace.mountainStar === period && sittingPalace.facingStar === period) {
        tokens.push(`${p}_${sitting}_双星`); // 双星会坐
      } else if (facingPalace.mountainStar === period && facingPalace.facingStar === period) {
        tokens.push(`${p}_${sitting}_双星`); // 双星会向（同坐山 token，条文成对触发）
      }
    }
  } catch {
    // 排盘异常不影响 yun token 与主流程
  }

  return {
    tokens,
    note: `元运 ${period}（${source === 'moveInYear' ? `建穴年 ${year}` : `默认当前年 ${year}`}），坐 ${sitting} 向 ${facing}`,
    period,
    source,
  };
}

/** 二十四山 → 罗盘方位名（palace.direction 口径：北/东北/东/...） */
export function directionOfShan(shan: string): string {
  const gua: Record<string, string> = {
    '壬': '北', '子': '北', '癸': '北',
    '丑': '东北', '艮': '东北', '寅': '东北',
    '甲': '东', '卯': '东', '乙': '东',
    '辰': '东南', '巽': '东南', '巳': '东南',
    '丙': '南', '午': '南', '丁': '南',
    '未': '西南', '坤': '西南', '申': '西南',
    '庚': '西', '酉': '西', '辛': '西',
    '戌': '西北', '乾': '西北', '亥': '西北',
  };
  return gua[shan] ?? '';
}
