/**
 * map_source_config 客户端地图源配置读取测试
 * 覆盖：默认回退 / 合法解析 / 非法忽略 / 缓存 TTL / 注入覆盖
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  getMapSourceConfig,
  getMapSourceConfigSync,
  invalidateMapSourceConfig,
  setMapSourceConfigForTest,
  MAP_SOURCE_DEFAULTS,
} from '../../src/utils/map_source_config';

describe('map_source_config 客户端地图源配置', () => {
  afterEach(() => {
    setMapSourceConfigForTest(null);
    invalidateMapSourceConfig();
    vi.restoreAllMocks();
  });

  it('默认值：auto + routeMode=proxy（发布架构恒代理）', () => {
    expect(MAP_SOURCE_DEFAULTS).toEqual({ tileSource: 'auto', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'proxy' });
  });

  it('fetch 失败回退默认值（不阻塞地图渲染）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const cfg = await getMapSourceConfig();
    expect(cfg).toEqual(MAP_SOURCE_DEFAULTS);
  });

  it('服务端返回非法枚举 → 回退默认', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ map: { tileSource: 'japan' } }) }));
    const cfg = await getMapSourceConfig();
    expect(cfg.tileSource).toBe('auto');
  });

  it('合法配置解析（管理员切强制国内 + 恒直连）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ map: { tileSource: 'china', satelliteSource: 'china', demSource: 'auto', geocodeSource: 'china', routeMode: 'direct' } }),
    }));
    const cfg = await getMapSourceConfig();
    expect(cfg.tileSource).toBe('china');
    expect(cfg.routeMode).toBe('direct');
  });

  it('setMapSourceConfigForTest 注入 + sync 读取', () => {
    setMapSourceConfigForTest({ tileSource: 'global', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'proxy' });
    expect(getMapSourceConfigSync().tileSource).toBe('global');
  });

  it('F7 惰性预热：sync 首次调用触发后台拉取（异步填充缓存）', async () => {
    // 未注入配置：sync 返回 null 并触发一次 fetch
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ map: { tileSource: 'china', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'direct' } }),
    });
    vi.stubGlobal('fetch', fetcher);
    expect(getMapSourceConfigSync()).toBeNull(); // 首次：未缓存 → null + 触发预热
    expect(fetcher).toHaveBeenCalledTimes(1);
    // 等待预热完成，sync 应读到管理员配置
    await vi.waitFor(() => {
      const cfg = getMapSourceConfigSync();
      expect(cfg).not.toBeNull();
      expect(cfg.routeMode).toBe('direct');
    }, { timeout: 3000 });
    // 预热成功后不再重复 fetch（缓存命中）
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('F7 失败不缓存：sync 保持 null（构建期直连开关不被默认值覆盖）', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetcher);
    expect(getMapSourceConfigSync()).toBeNull();
    await new Promise(r => setTimeout(r, 50)); // 等预热失败返回
    expect(getMapSourceConfigSync()).toBeNull(); // 失败后仍 null（不缓存默认值）
    // 冷却期内不重复打端点
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
