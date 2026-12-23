-- ═══════════════════════════════════════════════════════════════
-- 星命易学命盘分析系统 — PostGIS 空间分析表结构
-- 
-- 在 Supabase Dashboard → SQL Editor 中执行本文件以初始化数据库
-- 前置条件：Supabase 项目已创建，PostGIS 扩展可用
-- ═══════════════════════════════════════════════════════════════

-- 1. 启用 PostGIS 扩展
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_topology;

-- 2. 风水分析点位表 (feng_locations)
CREATE TABLE IF NOT EXISTS feng_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  altitude DOUBLE PRECISION,
  -- PostGIS 地理点（SRID 4326 = WGS84）
  geom GEOMETRY(Point, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
  ) STORED,
  location_type TEXT NOT NULL CHECK (location_type IN ('yin_house', 'yang_house', 'shop', 'terrain_point')),
  -- 风水分析元数据
  sitting TEXT,          -- 坐山方位
  facing TEXT,           -- 朝向方位
  analysis_data JSONB DEFAULT '{}',
  -- 审计字段
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id)
);

-- 空间索引
CREATE INDEX IF NOT EXISTS idx_feng_locations_geom ON feng_locations USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_feng_locations_type ON feng_locations (location_type);
CREATE INDEX IF NOT EXISTS idx_feng_locations_created ON feng_locations (created_at DESC);

-- 3. 地物识别结果表 (terrain_features)
CREATE TABLE IF NOT EXISTS terrain_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feng_location_id UUID NOT NULL REFERENCES feng_locations(id) ON DELETE CASCADE,
  feature_type TEXT NOT NULL CHECK (feature_type IN (
    'cliff', 'peak', 'river', 'road', 'lake', 'valley', 'ridge',
    'dragon_vein', 'sand_formation', 'water_mouth', 'ming_tang'
  )),
  name TEXT,
  -- PostGIS 几何：支持点/线/面
  geom GEOMETRY(Geometry, 4326),
  -- 属性（DEM高程、坡度、走向等）
  properties JSONB DEFAULT '{}',
  -- 识别置信度 0-1
  confidence DOUBLE PRECISION NOT NULL DEFAULT 0.5 CHECK (confidence >= 0 AND confidence <= 1),
  -- 来源：DEM分析/卫星图/人工标注
  source TEXT DEFAULT 'dem_analysis' CHECK (source IN ('dem_analysis', 'satellite', 'manual', 'ai_detected')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_terrain_features_location ON terrain_features (feng_location_id);
CREATE INDEX IF NOT EXISTS idx_terrain_features_geom ON terrain_features USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_terrain_features_type ON terrain_features (feature_type);

-- 4. 分析结果持久化表 (analysis_results)
CREATE TABLE IF NOT EXISTS analysis_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feng_location_id UUID NOT NULL REFERENCES feng_locations(id) ON DELETE CASCADE,
  analysis_type TEXT NOT NULL CHECK (analysis_type IN (
    'yang_house', 'yin_house', 'shop_layout', 'terrain_dragon',
    'bazi_match', 'date_selection', 'qi_flow'
  )),
  -- 分析结果 JSON（各体系格式不同）
  result_data JSONB NOT NULL DEFAULT '{}',
  -- 综合评分
  score DOUBLE PRECISION CHECK (score >= 0 AND score <= 100),
  -- 报告版本（便于追踪算法迭代）
  engine_version TEXT DEFAULT '1.0',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_analysis_results_location ON analysis_results (feng_location_id);
CREATE INDEX IF NOT EXISTS idx_analysis_results_type ON analysis_results (analysis_type);
CREATE INDEX IF NOT EXISTS idx_analysis_results_score ON analysis_results (score DESC);

-- 5. 门店选址候选表 (shop_candidates)
CREATE TABLE IF NOT EXISTS shop_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feng_location_id UUID NOT NULL REFERENCES feng_locations(id) ON DELETE CASCADE,
  business_type TEXT,
  -- 评分维度
  score_total DOUBLE PRECISION DEFAULT 0,
  score_liqi DOUBLE PRECISION DEFAULT 0,      -- 理气评分
  score_xingluan DOUBLE PRECISION DEFAULT 0,  -- 形峦评分
  score_longmen DOUBLE PRECISION DEFAULT 0,   -- 龙门八大局评分
  score_wuxing DOUBLE PRECISION DEFAULT 0,    -- 五行配色评分
  score_kongwang DOUBLE PRECISION DEFAULT 0,  -- 空亡诊断评分
  -- 详细数据
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_candidates_location ON shop_candidates (feng_location_id);
CREATE INDEX IF NOT EXISTS idx_shop_candidates_score ON shop_candidates (score_total DESC);

-- ═══════════════════════════════════════════════════════════════
-- RPC 函数：空间聚类分析
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION spatial_cluster_analysis(
  center_lng DOUBLE PRECISION,
  center_lat DOUBLE PRECISION,
  radius_km DOUBLE PRECISION
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location_type TEXT,
  distance_km DOUBLE PRECISION,
  analysis_data JSONB
)
LANGUAGE SQL STABLE
AS $$
  SELECT 
    fl.id, fl.name, fl.latitude, fl.longitude, fl.location_type,
    ST_Distance(
      fl.geom::geography,
      ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography
    ) / 1000.0 AS distance_km,
    fl.analysis_data
  FROM feng_locations fl
  WHERE ST_DWithin(
    fl.geom::geography,
    ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography,
    radius_km * 1000  -- 转换为米
  )
  ORDER BY distance_km ASC
  LIMIT 50;
$$;

-- ═══════════════════════════════════════════════════════════════
-- RPC 函数：查找附近地物
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION find_nearby_terrain_features(
  center_lng DOUBLE PRECISION,
  center_lat DOUBLE PRECISION,
  radius_m DOUBLE PRECISION,
  feature_filter TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  feng_location_id UUID,
  feature_type TEXT,
  name TEXT,
  confidence DOUBLE PRECISION,
  distance_m DOUBLE PRECISION,
  properties JSONB
)
LANGUAGE SQL STABLE
AS $$
  SELECT 
    tf.id, tf.feng_location_id, tf.feature_type, tf.name, tf.confidence,
    ST_Distance(
      tf.geom::geography,
      ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography
    ) AS distance_m,
    tf.properties
  FROM terrain_features tf
  WHERE ST_DWithin(
    tf.geom::geography,
    ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography,
    radius_m
  )
  AND (feature_filter IS NULL OR tf.feature_type = feature_filter)
  ORDER BY distance_m ASC
  LIMIT 100;
$$;

-- ═══════════════════════════════════════════════════════════════
-- RPC 函数：龙脉走向分析（返回指定区域内的线性地物）
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION analyze_dragon_veins_in_bbox(
  min_lng DOUBLE PRECISION,
  min_lat DOUBLE PRECISION,
  max_lng DOUBLE PRECISION,
  max_lat DOUBLE PRECISION
)
RETURNS TABLE (
  id UUID,
  feature_type TEXT,
  name TEXT,
  azimuth DOUBLE PRECISION,
  length_m DOUBLE PRECISION,
  properties JSONB,
  geom_geojson TEXT
)
LANGUAGE SQL STABLE
AS $$
  SELECT 
    tf.id, tf.feature_type, tf.name,
    degrees(ST_Azimuth(ST_StartPoint(tf.geom), ST_EndPoint(tf.geom))) AS azimuth,
    ST_Length(tf.geom::geography) AS length_m,
    tf.properties,
    ST_AsGeoJSON(tf.geom) AS geom_geojson
  FROM terrain_features tf
  WHERE tf.geom && ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)
  AND tf.feature_type IN ('dragon_vein', 'ridge', 'river', 'road')
  AND ST_GeometryType(tf.geom) IN ('ST_LineString', 'ST_MultiLineString')
  ORDER BY length_m DESC
  LIMIT 50;
$$;

-- ═══════════════════════════════════════════════════════════════
-- 更新触发器
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_feng_locations_updated
  BEFORE UPDATE ON feng_locations
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_column();

-- ═══════════════════════════════════════════════════════════════
-- Row Level Security (RLS)
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE feng_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE terrain_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_candidates ENABLE ROW LEVEL SECURITY;

-- 匿名读取策略（所有人可查看）
CREATE POLICY "Allow public read" ON feng_locations FOR SELECT USING (true);
CREATE POLICY "Allow public read" ON terrain_features FOR SELECT USING (true);
CREATE POLICY "Allow public read" ON analysis_results FOR SELECT USING (true);
CREATE POLICY "Allow public read" ON shop_candidates FOR SELECT USING (true);

-- 认证用户写入策略
CREATE POLICY "Allow auth insert" ON feng_locations FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Allow auth insert" ON terrain_features FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Allow auth insert" ON analysis_results FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Allow auth insert" ON shop_candidates FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- 匿名写入策略（开发环境，生产环境应移除）
CREATE POLICY "Allow anon insert dev" ON feng_locations FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow anon insert dev" ON terrain_features FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow anon insert dev" ON analysis_results FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow anon insert dev" ON shop_candidates FOR INSERT WITH CHECK (true);
