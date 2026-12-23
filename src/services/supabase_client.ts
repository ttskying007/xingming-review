/**
 * Supabase 客户端配置
 *
 * 连接 Supabase 云数据库（含 PostGIS 空间分析扩展）。
 * 凭据通过环境变量注入。
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * B5040 —— 同 B5038：**动态 key 读不到**（Vite 只内联静态引用的环境变量）。
 * 实测 dist 里 `VITE_SUPABASE_URL":` **一个 chunk 都没有** ⇒ 这两行此前恒为 ''，
 * `getSupabaseClient()` 永远返回 null（Supabase 空间分析从未被启用过，而不是"没配"）。
 */
const SUPABASE_URL = (() => { try { return import.meta.env?.VITE_SUPABASE_URL ?? ''; } catch { return ''; } })();
const SUPABASE_ANON_KEY = (() => { try { return import.meta.env?.VITE_SUPABASE_ANON_KEY ?? ''; } catch { return ''; } })();

let _client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!_client) {
    _client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
      db: { schema: 'public' },
    });
  }
  return _client;
}

export async function checkSupabaseConnection(): Promise<{
  connected: boolean; hasPostGIS: boolean; error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { connected: false, hasPostGIS: false, error: '未配置凭据' };
  try {
    const { error } = await client.from('feng_locations').select('id').limit(1);
    const connected = !error || error.code === '42P01';
    let hasPostGIS = false;
    try { const { data } = await client.rpc('postgis_version'); hasPostGIS = !!data; } catch {}
    return { connected, hasPostGIS };
  } catch (err: any) {
    return { connected: false, hasPostGIS: false, error: err.message };
  }
}

// ═══ 数据库类型 ═══

export interface FengLocation {
  id?: string; name: string;
  latitude: number; longitude: number; altitude?: number;
  location_type: 'yin_house' | 'yang_house' | 'shop' | 'terrain_point';
  analysis_data?: Record<string, any>; created_at?: string;
}

export interface TerrainFeature {
  id?: string; feng_location_id: string;
  feature_type: 'cliff' | 'peak' | 'river' | 'road' | 'lake' | 'valley' | 'ridge';
  name?: string; properties?: Record<string, any>;
  confidence: number; created_at?: string;
}

export interface AnalysisResult {
  id?: string; feng_location_id: string;
  analysis_type: 'yang_house' | 'yin_house' | 'shop_layout' | 'terrain_dragon';
  result_data: Record<string, any>; score?: number; created_at?: string;
}

// ═══ 数据操作 ═══

export async function saveFengLocation(loc: FengLocation) {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.from('feng_locations').insert(loc).select().single();
  if (error) { console.error('[Supabase]', error.message); return null; }
  return data as FengLocation;
}

export async function queryLocationsInBBox(
  minLng: number, minLat: number, maxLng: number, maxLat: number,
  type?: FengLocation['location_type']
): Promise<FengLocation[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  let q = client.from('feng_locations').select('*')
    .gte('longitude', minLng).lte('longitude', maxLng)
    .gte('latitude', minLat).lte('latitude', maxLat);
  if (type) q = q.eq('location_type', type);
  const { data } = await q.limit(100);
  return (data || []) as FengLocation[];
}

export async function saveAnalysisResult(result: AnalysisResult) {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.from('analysis_results').insert(result).select().single();
  if (error) { console.error('[Supabase]', error.message); return null; }
  return data as AnalysisResult;
}

export async function spatialClusterAnalysis(
  centerLng: number, centerLat: number, radiusKm: number
) {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const { data } = await client.rpc('spatial_cluster_analysis', {
      center_lng: centerLng, center_lat: centerLat, radius_km: radiusKm,
    });
    return data || [];
  } catch { return []; }
}
