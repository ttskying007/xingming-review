/**
 * 三元九运 — 真算法模块（G53 需求 5.3，替换各处九宫伪算法）
 *
 * 以 1864 年上元甲子（一白入中）为当前 180 年大周期起点：
 *   上元 1864-1923（甲子一白起）／中元 1924-1983（甲子四绿起）／下元 1984-2043（甲子七赤起）
 *
 * 提供：
 *   - annualCenterStar  流年紫白入中星（真算法：元界重置 + 元内逐年顺飞）
 *   - currentYunStar    当运星（20 年一运，九运循环）
 *   - monthCenterStar   流月紫白入中星（年支定正月起星，逐月逆数）
 *   - flyStar / buildStarPan  洛书顺飞（入中星 → 九宫分布）
 *   - buildSanYuanPan   三层飞星盘（运星盘／年星盘／流月星盘）
 *
 * 口诀依据：
 *   - 年紫白：上元甲子一白、中元甲子四绿、下元甲子七赤入中，元内逐年顺飞
 *   - 月紫白："子午卯酉八白宫，辰戌丑未五黄中，寅申巳亥居何位，逆行二黑是真踪"
 *     ——正月起星依年支而定，入中星逐月逆数（递减），宫位分布仍按洛书顺飞
 *
 * 纯逻辑无环境依赖：node（vitest）与浏览器均可安全 import。
 */

/** 洛书九宫数字分布（行主序 3×3）：巽四 离九 坤二／震三 中五 兑七／艮八 坎一 乾六 */
export const LUOSHU: number[][] = [
  [4, 9, 2],
  [3, 5, 7],
  [8, 1, 6],
];

/** 九星名称（下标 1-9） */
export const STAR_NAMES = ['', '一白', '二黑', '三碧', '四绿', '五黄', '六白', '七赤', '八白', '九紫'];

/** 九宫方位名（行主序，与 LUOSHU 对应） */
export const PALACE_NAMES: string[][] = [
  ['巽', '离', '坤'],
  ['震', '中', '兑'],
  ['艮', '坎', '乾'],
];

/** 三元大周期起算年：1864 上元甲子（一白入中） */
export const CYCLE_START_YEAR = 1864;
/** 一元 60 年 */
export const YUAN_YEARS = 60;
/** 一运 20 年 */
export const YUN_YEARS = 20;
/** 三元九运大周期 180 年 */
export const CYCLE_YEARS = 180;

/** 上元一白／中元四绿／下元七赤（各元甲子年入中星基准） */
const YUAN_BASE_STAR = [1, 4, 7];

/** 年支 → 正月入中星：子午卯酉八白／寅申巳亥二黑／辰戌丑未五黄（0=子 … 11=亥） */
const MONTH_BASE_STAR: Record<number, number> = (() => {
  const m: Record<number, number> = {};
  for (const i of [0, 6, 3, 9]) m[i] = 8; // 子午卯酉（四旺）
  for (const i of [2, 8, 5, 11]) m[i] = 2; // 寅申巳亥（四生）
  for (const i of [4, 10, 1, 7]) m[i] = 5; // 辰戌丑未（四墓）
  return m;
})();

/**
 * 年支 index（0=子 1=丑 … 11=亥）。
 * 以 4 年甲子为基准：year-4 为 12 整除 → 子年。
 */
export function yearBranchIndex(year: number): number {
  return (((year - 4) % 12) + 12) % 12;
}

/** 在 180 年大周期内的 0-based 位置（负数年份安全回卷） */
function cycleOffset(year: number): number {
  return (((year - CYCLE_START_YEAR) % CYCLE_YEARS) + CYCLE_YEARS) % CYCLE_YEARS;
}

/**
 * 流年紫白入中星（真算法）：
 * 定位当前大周期内的元界（上/中/下元），元内从该元甲子基准星逐年顺飞。
 * 例：2024 → 二黑、2000 → 五黄、1984（下元甲子）→ 七赤、1924（中元甲子）→ 四绿、1864（上元甲子）→ 一白。
 */
export function annualCenterStar(year: number): number {
  const off = cycleOffset(year);
  const yuan = Math.floor(off / YUAN_YEARS);
  // B560 修复（P1，B503 裁定反正）：年紫白逐年**逆行**——《协纪辨方书》引《考原》明文
  // 「甲子年中宫起一白，乙丑年中宫起九紫」「上元甲子一白入中宫，乙丑九紫，丙寅八白…以次逆数」，
  // 通书实证 2024 三碧/2025 二黑（乙丑→九紫即逐年减一）。元内顺加系 B503 误判，现改元内逆数。
  return ((((YUAN_BASE_STAR[yuan] - 1 - (off % YUAN_YEARS)) % 9) + 9) % 9) + 1;
}

/**
 * 当运星：1864 起每 20 年一运（一运 1864-1883 … 九运 2024-2043，180 年一轮）。
 * 例：2024 → 九紫、2004 → 八白、2044 → 一白（新大周期上元一运）。
 */
export function currentYunStar(year: number): { yun: number; name: string } {
  const yun = Math.floor(cycleOffset(year) / YUN_YEARS) + 1;
  return { yun, name: STAR_NAMES[yun] };
}

/**
 * 流月紫白入中星：年支定正月起星（子午卯酉八白／寅申巳亥二黑／辰戌丑未五黄），
 * 入中星逐月逆数（"每月地星逆去，而每宫则顺飞"）。
 * 例：2024 甲辰（四墓）正月五黄、二月四绿；2023 癸卯（四旺）正月八白、二月七赤。
 * 注：以公历月号近似农历月序（1-12），闰月不计。
 */
export function monthCenterStar(year: number, month: number): number {
  /**
   * B3889：**年份非法时不许默认「八白」（四旺档）**（B3880–B3888 同族：缺数据落成具体结论）。
   * `yearBranchIndex(NaN)` 是 NaN ⇒ 表里 undefined ⇒ 原来兜底 8（子午卯酉），
   * 等于宣称"当月八白入中"，会顺着排出整套流月飞星。
   * 现在返回 **0** 表示"无法判定"（`0` 不是有效入中星，调用方须按未判定处理）。
   */
  if (!Number.isFinite(year)) return 0;
  const base = MONTH_BASE_STAR[yearBranchIndex(year)];
  if (typeof base !== 'number') return 0;
  const m = (((Math.round(month) - 1) % 12) + 12) % 12;
  return (((base - 1 - m) % 9) + 9) % 9 + 1;
}

/**
 * 洛书顺飞：入中星 center 时，洛书数 base 所在宫位的飞星。
 * 例：center=2（2024 二黑入中）→ 中宫 2、乾宫 3、兑宫 4、艮宫 5、离宫 6、坎宫 7、坤宫 8、震宫 9、巽宫 1。
 */
export function flyStar(base: number, center: number): number {
  return (((center + (base - 5) - 1) % 9) + 9) % 9 + 1;
}

/** 单层飞星盘：3×3 行主序（r 行 c 列），center 为入中星 */
export function buildStarPan(center: number): number[][] {
  return LUOSHU.map(row => row.map(v => flyStar(v, center)));
}

/** 三层飞星盘（运星盘／年星盘／流月星盘） */
export interface SanYuanPan {
  /** 公历年 */
  year: number;
  /** 月（1-12，公历月近似农历月序） */
  month: number;
  /** 当运星（1-9） */
  yunStar: number;
  /** 流年入中星（1-9） */
  yearStar: number;
  /** 流月入中星（1-9） */
  monthStar: number;
  /** 运星盘（3×3） */
  yunPan: number[][];
  /** 年星盘（3×3） */
  yearPan: number[][];
  /** 流月星盘（3×3） */
  monthPan: number[][];
}

/** 构建三层飞星盘：运星盘 / 年星盘 / 流月星盘 */
export function buildSanYuanPan(year: number, month: number): SanYuanPan {
  const yunStar = currentYunStar(year).yun;
  const yearStar = annualCenterStar(year);
  const monthStar = monthCenterStar(year, month);
  return {
    year,
    month,
    yunStar,
    yearStar,
    monthStar,
    yunPan: buildStarPan(yunStar),
    yearPan: buildStarPan(yearStar),
    // B3889：monthStar=0 表示"无法判定" ⇒ 不排流月盘（返回空 3×3，而不是排一张假的八白盘）
    monthPan: monthStar > 0 ? buildStarPan(monthStar) : [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
  };
}
