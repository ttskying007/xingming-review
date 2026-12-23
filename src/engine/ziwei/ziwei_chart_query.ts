/**
 * 紫微命盘**查询助手**（B1018：B1015–B1017 重复实现治理的延续）
 *
 * 背景：以下函数在紫微域**多处逐字重复**（均为 `ZiweiChart` 上的纯查询）：
 *   · `getPalaceByName`   —— `ziwei_engine`（导出）与 `ziwei_hepan`（私有）
 *   · `findStarPalaceIndex` —— `ziwei_palace_flying` 与 `ziwei_zihua`
 * 本模块作为**唯一实现**，各处改为引用；`ziwei_engine` 保留**再导出**以维持既有 API。
 *
 * 设计约束：本模块**不得** import `ziwei_engine`（否则与 `ziwei_engine → 本模块` 形成环），
 * 故参数使用**结构性泛型**（`{ palaces: T[] }`），既避免环、又保持调用方返回类型精确
 * （`T` 由调用点推断为其自身的宫位类型）。
 */

import { getSanFangSiZheng } from './ziwei_palace_config.ts'; // 叶模块（不 import 引擎）⇒ 无环

/** 查询所需的最小宫位结构 */
export interface QueryablePalace {
  name?: string;
  mainStars?: string[];
  auxStars?: string[];
  shaStars?: string[];
}

/** 按宫名取宫位（返回调用方自身类型） */
export function getPalaceByName<T extends QueryablePalace>(
  chart: { palaces: T[] },
  name: string,
): T | undefined {
  return chart.palaces.find((p) => p.name === name);
}

/** 按星名取所在宫位下标（0-11）；未找到返回 -1 */
export function findStarPalaceIndex(
  chart: { palaces: QueryablePalace[] },
  starName: string,
): number {
  for (let i = 0; i < 12; i++) {
    const p = chart.palaces[i];
    // B1018 健壮性：宫位数不足 12 或缺该宫位时跳过（旧实现直接解引用会抛错）
    if (!p) continue;
    if (
      (p.mainStars ?? []).includes(starName) ||
      (p.auxStars ?? []).includes(starName) ||
      (p.shaStars ?? []).includes(starName)
    ) {
      return i;
    }
  }
  return -1;
}

/** `findStarPalace` 与 `findStarPalaceIndex` 为**同一逻辑的两个历史名**（共 4 份副本）
 *  ⇒ B1019 起统一由本模块提供：`findStarPalace` 为 `findStarPalaceIndex` 的**别名**。 */
export const findStarPalace = findStarPalaceIndex;

/** 指定宫位是否含该星 */
export function hasStarInPalace(
  chart: { palaces: QueryablePalace[] },
  starName: string,
  palaceName: string,
): boolean {
  const palace = chart.palaces.find((p) => p.name === palaceName);
  if (!palace) return false;
  return [...(palace.mainStars ?? []), ...(palace.auxStars ?? []), ...(palace.shaStars ?? [])].includes(starName);
}

/** 命宫**三方四正**（本宫 + 三合 + 对宫）是否含该星 */
export function hasStarInMingSanfang(
  chart: { palaces: QueryablePalace[] },
  starName: string,
  mingGongIndex: number,
): boolean {
  for (const idx of getSanFangSiZheng(mingGongIndex)) {
    const p = chart.palaces[idx];
    if (!p) continue;
    if ([...(p.mainStars ?? []), ...(p.auxStars ?? []), ...(p.shaStars ?? [])].includes(starName)) return true;
  }
  return false;
}

/** 指定宫位是否有煞星 */
export function palaceHasSha(
  chart: { palaces: QueryablePalace[] },
  palaceName: string,
): boolean {
  const palace = chart.palaces.find((p) => p.name === palaceName);
  return palace ? (palace.shaStars ?? []).length > 0 : false;
}
