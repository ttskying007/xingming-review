/**
 * 需求⑥ Task 1.3：风水前端缓存 key 生成器测试（cache_service.ts 纯函数）。
 * 覆盖：buildYinAnalysisCacheKey 稳定性（同输入同 key / 不同输入不同 key / 含 schema 版本）、
 *       buildYangAnalysisCacheKey、buildQiFlowCacheKey 同理。
 */
import { describe, it, expect, vi } from 'vitest';
import {
  buildYinAnalysisCacheKey,
  buildYangAnalysisCacheKey,
  buildQiFlowCacheKey,
  YIN_ANALYSIS_SCHEMA_VERSION,
  YANG_ANALYSIS_SCHEMA_VERSION,
  QI_FLOW_SCHEMA_VERSION,
} from '../../src/utils/cache_service';
import { buildYinClientCacheKey } from '../../src/components/panels/yin/useYinAnalysis';
import type { FengshuiPassage } from '../../src/engine/fengshui/passages/types';
import type { EnvFeature } from '../../src/engine/fengshui/sha_detection';

describe('风水前端缓存 key 生成器（需求⑥）', () => {
  it('buildYinAnalysisCacheKey：同输入同 key（参数顺序无关），不同输入不同 key，含 schema 版本', () => {
    const a = buildYinAnalysisCacheKey({ lat: 30.12345, lng: 104.56789, radiusKm: 2.5, gridSize: 'hd' });
    const b = buildYinAnalysisCacheKey({ lng: 104.56789, lat: 30.12345, gridSize: 'hd', radiusKm: 2.5 });
    expect(a).toBe(b);
    expect(a).toContain(YIN_ANALYSIS_SCHEMA_VERSION);
    expect(a).toContain('30.1234');
    // 不同坐标 → 不同 key
    expect(buildYinAnalysisCacheKey({ lat: 30.124, lng: 104.568, radiusKm: 2.5, gridSize: 'hd' })).not.toBe(a);
    // 不同半径 → 不同 key
    expect(buildYinAnalysisCacheKey({ lat: 30.12345, lng: 104.56789, radiusKm: 5, gridSize: 'hd' })).not.toBe(a);
    // 不同网格精度 → 不同 key
    expect(buildYinAnalysisCacheKey({ lat: 30.12345, lng: 104.56789, radiusKm: 2.5, gridSize: 'standard' })).not.toBe(a);
    // 显式 algorithmVersion 可覆盖默认版本（B2773 后默认为 v7，故用 v8 验证覆盖）
    expect(buildYinAnalysisCacheKey({ lat: 30.12345, lng: 104.56789, radiusKm: 2.5, gridSize: 'hd', algorithmVersion: 'v8' })).not.toBe(a);
  });

  it('buildYangAnalysisCacheKey：同输入同 key，不同坐向/楼层/年份/指纹不同 key，含 schema 版本', () => {
    const base = { sitting: '子', facing: '午', floor: 3, moveInYear: 2020, ownerBirthYear: 1990, gender: 'male' as const };
    const a = buildYangAnalysisCacheKey(base);
    expect(buildYangAnalysisCacheKey({ ...base })).toBe(a);
    expect(a).toContain(YANG_ANALYSIS_SCHEMA_VERSION);
    expect(buildYangAnalysisCacheKey({ ...base, facing: '未' })).not.toBe(a);
    expect(buildYangAnalysisCacheKey({ ...base, floor: 4 })).not.toBe(a);
    expect(buildYangAnalysisCacheKey({ ...base, moveInYear: 2021 })).not.toBe(a);
    // 流派集合不同 → 不同 key
    expect(buildYangAnalysisCacheKey({ ...base, schools: ['xuankong'] })).not.toBe(a);
    // inputFingerprint（全量入参兜底）不同 → 不同 key
    expect(buildYangAnalysisCacheKey({ ...base, inputFingerprint: '{"kinship":{"masterZodiac":"鼠"}}' })).not.toBe(a);
  });

  it('buildQiFlowCacheKey：同户型同坐向同 key（键序无关），不同户型/坐向不同 key，含 schema 版本', () => {
    const fp = { dimensions: { width: 100, height: 80 }, walls: [{ x: 0, y: 0, w: 10, h: 2 }], rooms: [{ id: 'r1' }] };
    const a = buildQiFlowCacheKey({ floorPlan: fp, sitting: '子', facing: '午' });
    const b = buildQiFlowCacheKey({
      floorPlan: { rooms: [{ id: 'r1' }], walls: [{ x: 0, y: 0, w: 10, h: 2 }], dimensions: { height: 80, width: 100 } },
      sitting: '子',
      facing: '午',
    });
    expect(a).toBe(b);
    expect(a).toContain(QI_FLOW_SCHEMA_VERSION);
    // 不同朝向 → 不同 key
    expect(buildQiFlowCacheKey({ floorPlan: fp, sitting: '子', facing: '未' })).not.toBe(a);
    // 不同户型尺寸 → 不同 key
    expect(buildQiFlowCacheKey({ floorPlan: { ...fp, dimensions: { width: 120, height: 80 } }, sitting: '子', facing: '午' })).not.toBe(a);
  });

  it('buildYinClientCacheKey（接线层）：resolution/demSource 变化产生不同 key，条文/标注快照指纹生效', () => {
    const base = { lat: 30.12345, lng: 104.56789, radiusKm: 2.5, gridSize: 'hd' as const, resolution: 30, demSource: 'highres' as const };
    const a = buildYinClientCacheKey(base);
    // 同输入同 key；基础 4 参 key（含 schema 版本）为前缀
    expect(buildYinClientCacheKey({ ...base })).toBe(a);
    expect(a).toContain(buildYinAnalysisCacheKey({ lat: 30.12345, lng: 104.56789, radiusKm: 2.5, gridSize: 'hd' }));
    expect(a).toContain(YIN_ANALYSIS_SCHEMA_VERSION);
    // 分辨率变化 → 不同 key（修复前同坐标+半径+网格会错误命中旧缓存返回旧分辨率结果）
    expect(buildYinClientCacheKey({ ...base, resolution: 90 })).not.toBe(a);
    // DEM 数据源变化 → 不同 key
    expect(buildYinClientCacheKey({ ...base, demSource: 'standard' })).not.toBe(a);
    // 自定义条文快照变化 → 不同 key
    const cp: FengshuiPassage[] = [{ id: 'custom_x', text: '癸山丁向主财丁', source: '某古籍', sourceVerification: 'modern_composition', rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['mountain'] }, effect: { scoreDelta: 3, confidence: 0.9 }, applicableTo: ['yin'] } }];
    expect(buildYinClientCacheKey({ ...base, customPassages: cp })).not.toBe(a);
    // 外环境标注快照变化 → 不同 key
    const env: EnvFeature[] = [{ id: 'env-1', type: 'mountain', points: [[30.12, 104.56]], direction: 45, height: 100, label: '山', enabled: true }];
    expect(buildYinClientCacheKey({ ...base, environFeatures: env })).not.toBe(a);
  });});

// ─── 缓存分类归纳（需求⑥ Task 1.5） ───
import { classifyCacheKey, aggregateCacheStats, estimateCategorySizes, estimateCategorySizesBulk, CACHE_CATEGORIES, cacheManager } from '../../src/utils/cache_service';

describe('浏览器缓存分类归纳（需求⑥ Task 1.5）', () => {
  it('classifyCacheKey 按前缀映射表归类（6 类；风水四模块聚合为 fengshui）', () => {
    expect(classifyCacheKey('analysis:v3:1990-01-01:00:00:male:104.0000:30.0000')).toBe('analysis');
    expect(classifyCacheKey('yin:v1:30.1234:104.5678:2.5:hd')).toBe('fengshui');
    expect(classifyCacheKey('yang:v1:zi:wu:3:2020:1990')).toBe('fengshui');
    expect(classifyCacheKey('qiflow:v1:zi:wu:fp-hash')).toBe('fengshui');
    expect(classifyCacheKey('base:v1:x')).toBe('base');
    expect(classifyCacheKey('report:v1:x')).toBe('report');
    expect(classifyCacheKey('audit:v1:x')).toBe('audit');
    expect(classifyCacheKey('other:foo')).toBe('other');
    expect(classifyCacheKey('unknown-prefix:foo')).toBe('other');
  });

  it('CACHE_CATEGORIES 恰为 6 类且不含 map-data（地图数据独立区块展示）', () => {
    const ids = CACHE_CATEGORIES.map(c => c.id);
    expect(ids).toEqual(['analysis', 'base', 'fengshui', 'report', 'audit', 'other']);
    expect(ids).not.toContain('map-data');
  });

  it('aggregateCacheStats 按分类统计条数、风水四模块聚合、sizeBytes 字段存在', () => {
    const keys = [
      'analysis:v3:a', 'analysis:v3:b',
      'yin:v1:c', 'yang:v1:d', 'yang:v1:e', 'qiflow:v1:f',
      'misc:g', 'misc:h',
      'base:v1:i', 'report:v1:j', 'audit:v1:k',
    ];
    const stats = aggregateCacheStats(keys);
    expect(stats).toHaveLength(6);
    const byId = Object.fromEntries(stats.map(s => [s.id, s]));
    expect(byId['analysis'].count).toBe(2);
    expect(byId['fengshui'].count).toBe(4); // yin 1 + yang 2 + qiflow 1
    expect(byId['base'].count).toBe(1);
    expect(byId['report'].count).toBe(1);
    expect(byId['audit'].count).toBe(1);
    expect(byId['other'].count).toBe(2);
    expect(stats.reduce((s, c) => s + c.count, 0)).toBe(keys.length);
    for (const s of stats) expect(typeof s.sizeBytes).toBe('number');
  });

  it('estimateCategorySizes 小类别（≤100 条）逐条精确求和', async () => {
    const keys = Array.from({ length: 50 }, (_, i) => `analysis:v3:${i}`);
    const sizes = await estimateCategorySizes(keys, async () => 'x'.repeat(100));
    expect(sizes.get('analysis')).toBe(50 * 100);
  });

  it('estimateCategorySizes 大类别（>100 条）采样估算且不读取全部 value', async () => {
    const keys = Array.from({ length: 150 }, (_, i) => `analysis:v3:${i}`);
    let calls = 0;
    const sizes = await estimateCategorySizes(keys, async () => { calls += 1; return 'x'.repeat(100); });
    expect(calls).toBeLessThanOrEqual(5);
    expect(sizes.get('analysis')).toBe(150 * 100);
  });

  it('getCacheOverview 在无 IndexedDB 环境安全返回结构且分类含 sizeBytes、无 map-data', async () => {
    const o = await cacheManager.getCacheOverview();
    expect(typeof o.memory.total).toBe('number');
    expect(Array.isArray(o.memory.categories)).toBe(true);
    expect(Array.isArray(o.persistent.categories)).toBe(true);
    expect(o.persistent.total).toBe(0);
    expect(o.memory.categories).toHaveLength(6);
    for (const c of o.memory.categories) {
      expect(typeof c.sizeBytes).toBe('number');
    }
    expect(o.memory.categories.map(c => c.id)).not.toContain('map-data');
  });
  it('estimateCategorySizesBulk 单次批量读完成全部分类估算（读取数不随条数线性增长）', async () => {
    const keys = Array.from({ length: 300 }, (_, i) => (i % 2 === 0 ? `analysis:v3:${i}` : `yin:v1:${i}`));
    let calls = 0;
    const values = keys.map(k => ({ key: k, value: 'x'.repeat(100) }));
    const sizes = await estimateCategorySizesBulk(keys, async () => { calls += 1; return values; });
    // 300 条也仅 1 次批量读（单事务）——修复前逐 key get 需 300 次独立事务
    expect(calls).toBe(1);
    expect(sizes.get('analysis')).toBe(150 * 100);
    expect(sizes.get('fengshui')).toBe(150 * 100);
  });

  it('estimateCategorySizesBulk 缺失 value 的 key 不计入（语义与逐条 get 一致）', async () => {
    const keys = ['analysis:v3:a', 'analysis:v3:b', 'yin:v1:c'];
    const values = [
      { key: 'analysis:v3:a', value: 'x'.repeat(10) },
      { key: 'yin:v1:c', value: 'y'.repeat(30) },
    ];
    const sizes = await estimateCategorySizesBulk(keys, async () => values);
    expect(sizes.get('analysis')).toBe(10);
    expect(sizes.get('fengshui')).toBe(30);
  });

  it('getCacheOverview 持久层大小估算走单次批量读而非逐 key 串行 get', async () => {
    const persistent = (cacheManager as unknown as {
      persistent: {
        getAllKeysForOverview: () => Promise<string[]>;
        getAllEntries: () => Promise<Array<{ key: string; value: unknown }>>;
        get: () => Promise<unknown>;
      };
    }).persistent;
    const keySpy = vi.spyOn(persistent, 'getAllKeysForOverview').mockResolvedValue(['analysis:v3:a', 'yin:v1:b']);
    const batchSpy = vi.spyOn(persistent, 'getAllEntries').mockResolvedValue([
      { key: 'analysis:v3:a', value: 'x'.repeat(10) },
      { key: 'yin:v1:b', value: 'y'.repeat(20) },
    ]);
    const getSpy = vi.spyOn(persistent, 'get');
    try {
      const o = await cacheManager.getCacheOverview();
      expect(batchSpy).toHaveBeenCalledTimes(1); // 持久层恰 1 次批量读（单事务）
      expect(getSpy).not.toHaveBeenCalled(); // 不再逐 key get
      const byId = Object.fromEntries(o.persistent.categories.map(c => [c.id, c]));
      expect(byId['analysis'].sizeBytes).toBe(10);
      expect(byId['fengshui'].sizeBytes).toBe(20);
    } finally {
      keySpy.mockRestore();
      batchSpy.mockRestore();
      getSpy.mockRestore();
    }
  });

});

