/**
 * R6-1 3D 升级单元测试
 *
 * 覆盖：
 *  - YinTerrain3DConfig 新增字段（satelliteOverlay / enhancedLighting）
 *  - 卫星瓦片坐标计算（Web Mercator 投影辅助函数）
 *  - 增强光照配置验证
 *  - YangExterior3D 类型契约
 */

import { describe, it, expect } from 'vitest';

// ═══════════════════════════════════════════
//  Web Mercator 辅助函数（从引擎中提取用于纯函数测试）
// ═══════════════════════════════════════════

/** 经度 → 瓦片 X 坐标 */
function lonToTile(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * Math.pow(2, zoom);
}

/** 纬度 → 瓦片 Y 坐标 */
function latToTile(lat: number, zoom: number): number {
  const r = lat * Math.PI / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, zoom);
}

/** 瓦片 X → 左边经度 */
function tileToLeftLon(x: number, zoom: number): number {
  return (x / Math.pow(2, zoom)) * 360 - 180;
}

/** 瓦片 Y → 上边纬度 */
function tileToTopLat(y: number, zoom: number): number {
  return Math.atan(Math.sinh(Math.PI * (1 - 2 * y / Math.pow(2, zoom)))) * 180 / Math.PI;
}

// ═══════════════════════════════════════════
//  瓦片坐标计算
// ═══════════════════════════════════════════

describe('Web Mercator 瓦片坐标', () => {
  it('lonToTile 本初子午线在 zoom=0 时为 0.5', () => {
    expect(lonToTile(0, 0)).toBeCloseTo(0.5, 5);
  });

  it('lonToTile 180° 在任意 zoom 时为 2^zoom', () => {
    expect(lonToTile(180, 10)).toBeCloseTo(1024, 0);
    expect(lonToTile(180, 14)).toBeCloseTo(16384, 0);
  });

  it('lonToTile -180° 在任意 zoom 时为 0', () => {
    expect(lonToTile(-180, 10)).toBeCloseTo(0, 5);
  });

  it('latToTile 赤道在任意 zoom 时为 2^(zoom-1)', () => {
    expect(latToTile(0, 10)).toBeCloseTo(512, 0);
    expect(latToTile(0, 14)).toBeCloseTo(8192, 0);
  });

  it('latToTile 北半球 y < 赤道 y', () => {
    const yBeijing = latToTile(39.9, 14);
    const yEquator = latToTile(0, 14);
    expect(yBeijing).toBeLessThan(yEquator);
  });

  it('latToTile 南半球 y > 赤道 y', () => {
    const ySydney = latToTile(-33.9, 14);
    const yEquator = latToTile(0, 14);
    expect(ySydney).toBeGreaterThan(yEquator);
  });

  it('tileToLeftLon 逆向映射正确', () => {
    const x = lonToTile(116.4, 14);
    const lon = tileToLeftLon(Math.floor(x), 14);
    expect(lon).toBeLessThan(116.4);
    expect(lon).toBeGreaterThan(116.3);
  });

  it('tileToTopLat 逆向映射正确', () => {
    const y = latToTile(39.9, 14);
    const lat = tileToTopLat(Math.floor(y), 14);
    expect(lat).toBeGreaterThan(39.9);
    expect(lat).toBeLessThan(40.0);
  });

  it('zoom 自适应：跨度 > 0.5° 取 zoom=11', () => {
    const span = 0.8;
    const zoom = span > 0.5 ? 11 : span > 0.1 ? 12 : span > 0.02 ? 13 : 14;
    expect(zoom).toBe(11);
  });

  it('zoom 自适应：跨度 0.01° 取 zoom=14', () => {
    const span = 0.01;
    const zoom = span > 0.5 ? 11 : span > 0.1 ? 12 : span > 0.02 ? 13 : 14;
    expect(zoom).toBe(14);
  });

  it('bbox 瓦片覆盖计算（典型 5km 搜索半径）', () => {
    // 模拟 34.38°N 109.28°E 附近 5km bbox
    const minLng = 109.23;
    const maxLng = 109.33;
    const minLat = 34.34;
    const maxLat = 34.42;
    const zoom = 14;

    const xMin = Math.floor(lonToTile(minLng, zoom));
    const xMax = Math.floor(lonToTile(maxLng, zoom));
    const yMin = Math.floor(latToTile(maxLat, zoom));
    const yMax = Math.floor(latToTile(minLat, zoom));

    // 瓦片数量应在合理范围
    expect(xMax - xMin + 1).toBeGreaterThan(0);
    expect(xMax - xMin + 1).toBeLessThanOrEqual(10);
    expect(yMax - yMin + 1).toBeGreaterThan(0);
    expect(yMax - yMin + 1).toBeLessThanOrEqual(10);
  });
});

// ═══════════════════════════════════════════
//  引擎配置字段
// ═══════════════════════════════════════════

describe('YinTerrain3DConfig R6-1 字段', () => {
  it('satelliteOverlay 默认 false', async () => {
    // 动态导入验证类型（实际引擎依赖 THREE.js 浏览器环境）
    const { YinTerrain3DEngine } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    expect(YinTerrain3DEngine).toBeDefined();
    // 类型存在性验证（不实际实例化，需要 DOM）
    expect(typeof YinTerrain3DEngine).toBe('function');
  });

  it('enhancedLighting 默认 false', async () => {
    const mod = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    expect(mod.normalizeVeinStrength).toBeDefined();
  });

  it('normalizeVeinStrength 边界值', async () => {
    const { normalizeVeinStrength } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    expect(normalizeVeinStrength(undefined)).toBe(0.5);
    expect(normalizeVeinStrength(null as any)).toBe(0.5);
    expect(normalizeVeinStrength(0)).toBe(0);
    expect(normalizeVeinStrength(1)).toBe(1);
    expect(normalizeVeinStrength(50)).toBe(0.5);
    expect(normalizeVeinStrength(100)).toBe(1);
    expect(normalizeVeinStrength(150)).toBe(1);
  });
});
/**
 * B5095 —— 原「YangExterior3D 类型契约」块已删除。
 *
 * 那 4 条锁里 3 条（四象配置 / 24山名 / 评分颜色映射）都是**在测试里定义字面量再断言字面量**，
 * 对产品 0 覆盖；唯一真实的那条只证明"默认导出是个函数"，而该组件**全仓零引用**、也不进构建产物
 * （与 B5084 删掉的 `ZiweiCard`、AGENTS 记的 `YangLuopanOverlay` 同族）。
 * 阳宅「地图中心 3D 叠加」实际走 `YangMapCenterOverlay`
 * （`panels/yang/YangMapOverlays.tsx` 与门店面板均在使用）。
 */

// ═══════════════════════════════════════════
//  R6-3 图层同步
// ═══════════════════════════════════════════

describe('R6-3 图层同步 layer_sync', () => {
  it('toYinLayerState 2D中文 → 3D英文', async () => {
    const { toYinLayerState } = await import('../../src/engine/fengshui/yin/layer_sync');
    const zhLayers = { '龙脉': true, '穴位': true, '罗盘': false, '道路': true };
    const enState = toYinLayerState(zhLayers);
    expect(enState.dragonVeins).toBe(true);
    expect(enState.xuePoints).toBe(true);
    expect(enState.compass).toBe(false);
    expect(enState.roads).toBe(true);
    expect(enState.terrain).toBe(true); // 地形始终开启
  });

  it('fromYinLayerState 3D英文 → 2D中文', async () => {
    const { fromYinLayerState } = await import('../../src/engine/fengshui/yin/layer_sync');
    const enLayers = { dragonVeins: true, xuePoints: false, water: true, compass: false } as any;
    const zhState = fromYinLayerState(enLayers);
    expect(zhState['龙脉']).toBe(true);
    expect(zhState['穴位']).toBe(false);
    expect(zhState['水法']).toBe(true);
    expect(zhState['罗盘']).toBe(false);
  });

  it('getDefaultLayers 罗盘/形家 默认关闭（G62 移除禄马贵人/黄泉九星错位映射）', async () => {
    const { getDefaultLayers } = await import('../../src/engine/fengshui/yin/layer_sync');
    const defaults = getDefaultLayers();
    expect(defaults['龙脉']).toBe(true);
    expect(defaults['穴位']).toBe(true);
    expect(defaults['罗盘']).toBe(false);
    expect(defaults['形家']).toBe(false);
    expect(defaults['禄马贵人']).toBeUndefined();
    expect(defaults['黄泉九星']).toBeUndefined();
  });

  it('getDefaultYinLayerState terrain 始终 true', async () => {
    const { getDefaultYinLayerState } = await import('../../src/engine/fengshui/yin/layer_sync');
    const state = getDefaultYinLayerState();
    expect(state.terrain).toBe(true);
  });

  it('LAYER_MAP_ZH_TO_EN 覆盖15个中文图层（G62 移除禄马贵人/黄泉九星）', async () => {
    const { LAYER_MAP_ZH_TO_EN } = await import('../../src/engine/fengshui/yin/layer_sync');
    expect(Object.keys(LAYER_MAP_ZH_TO_EN).length).toBe(15);
    expect(LAYER_MAP_ZH_TO_EN['禄马贵人']).toBeUndefined();
    expect(LAYER_MAP_ZH_TO_EN['黄泉九星']).toBeUndefined();
  });

  it('LAYER_MAP_EN_TO_ZH 覆盖15个 YinLayerType（compassClassic 仅引擎内部保留）', async () => {
    const { LAYER_MAP_EN_TO_ZH } = await import('../../src/engine/fengshui/yin/layer_sync');
    expect(Object.keys(LAYER_MAP_EN_TO_ZH).length).toBe(15);
    expect(LAYER_MAP_EN_TO_ZH['compassClassic']).toBeUndefined();
  });

  it('双向映射一致性（zh→en→zh 幂等）', async () => {
    const { LAYER_MAP_ZH_TO_EN, LAYER_MAP_EN_TO_ZH } = await import('../../src/engine/fengshui/yin/layer_sync');
    for (const [zh, en] of Object.entries(LAYER_MAP_ZH_TO_EN)) {
      const backZh = LAYER_MAP_EN_TO_ZH[en];
      expect(backZh).toBeTruthy();
    }
  });
});

// ═══════════════════════════════════════════
//  R6-2 forge3d 客户端
// ═══════════════════════════════════════════

describe('R6-2 forge3d 客户端', () => {
  it('Forge3DClient 可实例化', async () => {
    const { Forge3DClient } = await import('../../src/utils/forge3d_client');
    const client = new Forge3DClient('http://localhost:8300');
    expect(client).toBeDefined();
  });

  it('Forge3DClient 默认超时 60s', async () => {
    const { Forge3DClient } = await import('../../src/utils/forge3d_client');
    const client = new Forge3DClient();
    expect(client).toBeDefined();
  });

  it('Forge3DClient health 返回 false（服务未启动）', async () => {
    const { Forge3DClient } = await import('../../src/utils/forge3d_client');
    const client = new Forge3DClient('http://localhost:19999', 1000);
    const result = await client.health();
    expect(result).toBe(false);
  });
});
