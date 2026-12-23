/**
 * M2-T2.2：五维评分权重共享常量（spec §5.3 权重收敛）
 *
 * 收敛前权重字面量分散三处（point_selection.ts WEIGHT_PRESETS['综合']、
 * index.ts 总分重算、manual_merge.ts 手动覆盖总分），数值完全一致
 * （dragon .25 / sand .20 / water .20 / xue .20 / facing .15）。
 * 收敛为单一来源，三处 import 共享（行为不变，仅去重）。
 *
 * 4.4 山龙/平原龙差异化：新增 terrainType 权重预设。
 *  - 山龙（mountain）：四象砂环权重提升（砂环水抱，山龙结穴重藏风）
 *  - 平原龙（flat）：水绕权重提升（水绕便是龙，水法为先）
 *  - 丘陵（hilly）：均衡（砂环水抱并重，维持默认）
 * 默认权重保持原值（behavior 不变）；地形分支仅在地形类型已知时启用。
 */
export const DRAGON_W = 0.25;
export const SAND_W = 0.20;
export const WATER_W = 0.20;
export const XUE_W = 0.20;
export const FACING_W = 0.15;

/** 4.4 地形类型权重预设（山龙/平原龙差异化；hilly 与默认一致） */
export const TERRAIN_WEIGHT_PRESETS: Record<
  'mountain' | 'hilly' | 'flat',
  { dragon: number; sand: number; water: number; xue: number; facing: number }
> = {
  // 山龙：砂环权重提升（砂环水抱，藏风聚气为要）
  mountain: { dragon: 0.25, sand: 0.24, water: 0.17, xue: 0.19, facing: 0.15 },
  // 丘陵：均衡（默认权重）
  hilly: { dragon: 0.25, sand: 0.20, water: 0.20, xue: 0.20, facing: 0.15 },
  // 平原水龙：水绕权重提升（水绕便是龙，水法为先）
  flat: { dragon: 0.22, sand: 0.17, water: 0.26, xue: 0.20, facing: 0.15 },
};

/** 五维加权总分（Math.round 与既有字面量计算完全一致） */
export function weightedTotal(scores: {
  dragon: number;
  sand: number;
  water: number;
  xue: number;
  facing: number;
}): number {
  return Math.round(
    scores.dragon * DRAGON_W +
    scores.sand * SAND_W +
    scores.water * WATER_W +
    scores.xue * XUE_W +
    scores.facing * FACING_W,
  );
}

/**
 * 4.4 地形感知加权总分（传入 terrainType 时按地形预设，否则用默认权重）。
 *
 * @unwired 已知未接线（B4849）：主链在 `point_selection` 里按地形直接取 `TERRAIN_WEIGHT_PRESETS`
 * 并加权；这条包装无读者（且两条路径并存会让权重出现第二种口径，接线前须先收敛）。
 */
export function weightedTotalForTerrain(
  scores: { dragon: number; sand: number; water: number; xue: number; facing: number },
  terrainType?: 'mountain' | 'hilly' | 'flat' | null,
): number {
  const w = terrainType ? TERRAIN_WEIGHT_PRESETS[terrainType] : null;
  if (!w) return weightedTotal(scores);
  return Math.round(
    scores.dragon * w.dragon +
    scores.sand * w.sand +
    scores.water * w.water +
    scores.xue * w.xue +
    scores.facing * w.facing,
  );
}
