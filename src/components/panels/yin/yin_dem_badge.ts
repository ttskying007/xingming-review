/**
 * B4765 —— 地形来源徽标（纯函数，便于穷举测试）
 *
 * 由来：合成地形（高斯山包）在 3D 里看起来就是真山，用户会当测绘数据读。
 * 此前只有结果面板一行小字（`yin_dem_warning`），图面上没有任何提示。
 *
 * 判据：
 * - `synthetic` ⇒ 必须写"仅供演示、不可替代真实测绘"（不能只说"合成"）；
 * - `degraded`（非合成）⇒ 写原因（截断 48 字）+ 有效分辨率；
 * - 正常 DEM ⇒ `null`（**不能天天挂着警告**，否则用户学会忽略它）。
 */
export interface DemBadge {
  tone: 'warn' | 'info';
  text: string;
}

interface DemLike {
  effectiveResolutionM?: number;
  metadata?: {
    synthetic?: boolean;
    degraded?: boolean;
    source?: string;
    degradationReason?: string;
    warning?: string;
  };
}

export function buildDemBadge(dem: DemLike | null | undefined): DemBadge | null {
  const meta = dem?.metadata;
  if (!meta) return null;
  if (meta.synthetic) {
    return { tone: 'warn', text: '⚠ 合成地形（高斯山包，仅供演示，不可替代真实测绘）' };
  }
  if (meta.degraded) {
    const why = meta.degradationReason || meta.warning || '低精度';
    const res = dem?.effectiveResolutionM ? `，有效 ${Math.round(Number(dem.effectiveResolutionM))}m` : '';
    return { tone: 'warn', text: `⚠ DEM 降级：${String(why).slice(0, 48)}${res}` };
  }
  return null;
}
