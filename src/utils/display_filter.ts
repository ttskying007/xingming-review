/**
 * 显示过滤纯函数（深度设计 M2）
 *
 * 依据评分/相关性/距离对要素做密度截断（top N%），链节点与高分要素强制保留。
 * 纯函数（无副作用、无 UI 依赖），供 2D/3D 渲染层共用，可单测。
 *
 * 设计文档：docs/阴宅图层显示深度设计方案.md 第四节
 */

/** 可显示的要素（引擎产出 + 相关性评分附加） */
export interface DisplayFeature {
  id: string;
  kind: 'gorge' | 'peel' | 'node' | 'water' | 'sand' | 'xue' | 'independent';
  /** 本体评分（0-100，过峡质量/水法吉凶等） */
  score: number;
  /** 位置 [lat, lng] */
  pos?: [number, number];
  /** 显示名 */
  label?: string;
  /** 与穴位相关性（0-100；引擎产出，缺失时估算） */
  relevanceScore?: number;
  /** 龙脉链角色（链节点恒显） */
  chainRole?: 'taizu' | 'shaozu' | 'fumu' | 'bohuan' | 'guoxia' | 'kaizhang' | 'suqi' | 'rushou' | 'xue';
  /** 距穴位距离（米） */
  distanceToXue?: number;
  /** 是否被用户手工 pin（永不被密度截断隐藏） */
  pinned?: boolean;
}

/**
 * 相关性评分：链角色优先 → 距离+本体分组合。
 * 供引擎未产出 relevanceScore 的旧数据兜底。
 */
export function computeRelevance(
  f: Pick<DisplayFeature, 'score' | 'chainRole' | 'distanceToXue'>,
  xue?: { lat: number; lng: number },
): number {
  // 1. 龙脉链节点：按角色权重（结穴 100 递减）
  if (f.chainRole) {
    const CHAIN_WEIGHTS: Record<string, number> = {
      taizu: 90, shaozu: 92, fumu: 94, bohuan: 95, guoxia: 96,
      kaizhang: 97, suqi: 98, rushou: 99, xue: 100,
    };
    return CHAIN_WEIGHTS[f.chainRole] ?? 90;
  }
  // 2. 距离 + 本体分组合（距离优先）
  const d = f.distanceToXue ?? 5000;
  let distScore = 0;
  if (d < 300) distScore = 80;
  else if (d < 1000) distScore = 55;
  else if (d < 3000) distScore = 30;
  else distScore = 10;
  return Math.max(0, Math.min(100, Math.round((distScore * 0.6 + (f.score ?? 0) * 0.4))));
}

/**
 * 密度截断（核心）：
 * - 过滤 score < minScore
 * - 按 relevance 降序，保留 top density% 数量
 * - 链节点 + pinned 要素强制保留（不受截断）
 * - 返回截断后的要素（保持原输入顺序，便于渲染层稳定）
 */
export function applyDensity(
  features: DisplayFeature[],
  density: number,
  minScore = 0,
  xue?: { lat: number; lng: number },
): DisplayFeature[] {
  const pct = Math.max(0, Math.min(100, density));
  // 1. minScore 过滤（pinned 与链节点例外：相关性优先，不受 minScore 阻挡）
  const eligible = features.filter((f) => f.pinned || f.chainRole || (f.score ?? 0) >= minScore);
  // 2. 计算相关性（缺失时兜底估算）
  const withRel = eligible.map((f) => ({
    f,
    rel: f.relevanceScore ?? computeRelevance(f, xue),
    keep: !!(f.chainRole || f.pinned),
  }));
  // 3. 强制保留链节点/pinned
  const forced = withRel.filter((x) => x.keep).map((x) => x.f);
  const candidates = withRel.filter((x) => !x.keep);
  // 4. 候选按相关性降序，取 top N%
  const topN = Math.max(0, Math.round((candidates.length * pct) / 100));
  const sorted = [...candidates].sort((a, b) => b.rel - a.rel);
  const keptCandidates = new Set(sorted.slice(0, topN).map((x) => x.f.id));
  // 5. 保持原输入顺序输出
  return eligible.filter((f) => forced.some((k) => k.id === f.id) || keptCandidates.has(f.id));
}

/** 按 kind 分组统计（UI 显示「当前 37/60 条」用） */
export function countByKind(features: DisplayFeature[]): Record<string, number> {
  const acc: Record<string, number> = {};
  for (const f of features) acc[f.kind] = (acc[f.kind] ?? 0) + 1;
  return acc;
}
