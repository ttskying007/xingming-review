/**
 * 空间数据库连接配置层（D16）
 *
 * 使 Supabase 与 PolarDB 开源版（标准 PG 协议 + PostGIS 扩展）可配置切换：
 *   - supabase → REST RPC（/rest/v1/rpc/<fn>，apikey 头）
 *   - polardb  → 自建 HTTP 网关（VITE_PG_GATEWAY_URL，POST <gateway>/rpc/<fn>）
 *     浏览器无法直连 PG wire 协议，PolarDB 需经由轻量网关（如 PostgREST /
 *     server.ts 转发），网关只需将 JSON 参数透传给同名 SQL 函数。
 *
 * ST_ClusterDBSCAN 属 PostGIS 标准函数，两种后端使用完全相同的 SQL（见
 * CLUSTER_DBSCAN_FUNCTION_SQL），保证 PolarDB 兼容性。
 *
 * 环境变量：
 *   VITE_SPATIAL_PROVIDER  'supabase' | 'polardb' | 'auto'（默认 auto）
 *   VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY   Supabase 凭据
 *   VITE_PG_GATEWAY_URL    PolarDB HTTP 网关地址
 */

export type SpatialProvider = 'supabase' | 'polardb' | 'none';

export interface SpatialPgConfig {
  provider: SpatialProvider;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  /** PolarDB HTTP 网关地址（标准 PG 协议由网关侧承接） */
  gatewayUrl?: string;
}

/** 解析空间后端配置：显式指定优先，auto 时 Supabase → PolarDB → none */
export function resolveSpatialPgConfig(): SpatialPgConfig {
  const env = (typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined) || {};
  const prefer = String(env.VITE_SPATIAL_PROVIDER || 'auto');
  const supabaseUrl = String(env.VITE_SUPABASE_URL || '');
  const supabaseAnonKey = String(env.VITE_SUPABASE_ANON_KEY || '');
  const gatewayUrl = String(env.VITE_PG_GATEWAY_URL || '');

  if (prefer === 'polardb' && gatewayUrl) return { provider: 'polardb', gatewayUrl };
  if (prefer === 'supabase' && supabaseUrl && supabaseAnonKey) {
    return { provider: 'supabase', supabaseUrl, supabaseAnonKey };
  }
  if (prefer === 'auto') {
    if (supabaseUrl && supabaseAnonKey) return { provider: 'supabase', supabaseUrl, supabaseAnonKey };
    if (gatewayUrl) return { provider: 'polardb', gatewayUrl };
  }
  return { provider: 'none' };
}

/**
 * ST_ClusterDBSCAN 聚类函数建库 SQL。
 * Supabase SQL Editor 或 PolarDB psql 中执行一次即可（仅依赖标准 PostGIS）。
 * 入参：points = [{lat,lng,kind}] JSON 数组；eps_m 邻域半径（米）；min_pts 最小成簇点数。
 * 出参：每点的 cluster_id（NULL 为噪声点）。
 */
export const CLUSTER_DBSCAN_FUNCTION_SQL = `
create or replace function cluster_terrain_points(
  points jsonb, eps_m float default 800, min_pts int default 3
) returns table (idx int, lat float, lng float, kind text, cluster_id int)
language sql stable as $$
  with pts as (
    select
      (row_number() over () - 1)::int as idx,
      (p->>'lat')::float as lat,
      (p->>'lng')::float as lng,
      coalesce(p->>'kind', 'peak') as kind,
      ST_SetSRID(ST_MakePoint((p->>'lng')::float, (p->>'lat')::float), 4326)::geography as geog
    from jsonb_array_elements(points) as p
  )
  select idx, lat, lng, kind,
    ST_ClusterDBSCAN(geog::geometry, eps => eps_m / 111320.0, minpoints => min_pts)
      over ()::int as cluster_id
  from pts;
$$;
`;

/** RPC 返回行（云端 ST_ClusterDBSCAN 结果） */
export interface ClusterRpcRow {
  idx: number;
  lat: number;
  lng: number;
  kind: string;
  cluster_id: number | null;
}

/**
 * 调用云端 ST_ClusterDBSCAN 聚类 RPC。
 * 任何失败（未配置/网络/函数缺失）返回 null，由调用方降级本地 DBSCAN。
 */
export async function callClusterRpc(
  cfg: SpatialPgConfig,
  points: Array<{ lat: number; lng: number; kind?: string }>,
  epsKm: number,
  minPts: number,
): Promise<ClusterRpcRow[] | null> {
  if (cfg.provider === 'none' || typeof fetch === 'undefined') return null;
  const body = JSON.stringify({ points, eps_m: epsKm * 1000, min_pts: minPts });
  let url: string;
  let headers: Record<string, string>;
  if (cfg.provider === 'supabase') {
    url = `${cfg.supabaseUrl}/rest/v1/rpc/cluster_terrain_points`;
    headers = {
      'Content-Type': 'application/json',
      apikey: cfg.supabaseAnonKey || '',
      Authorization: `Bearer ${cfg.supabaseAnonKey || ''}`,
    };
  } else {
    url = `${cfg.gatewayUrl!.replace(/\/$/, '')}/rpc/cluster_terrain_points`;
    headers = { 'Content-Type': 'application/json' };
  }
  try {
    const resp = await fetch(url, { method: 'POST', headers, body });
    if (!resp.ok) return null;
    const rows = await resp.json();
    return Array.isArray(rows) ? rows as ClusterRpcRow[] : null;
  } catch {
    return null;
  }
}
