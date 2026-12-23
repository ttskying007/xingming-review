/**
 * R7 预置皇陵 + 阴宅分析缓存 单元测试
 *
 * 覆盖：
 *  - tomb_presets.ts 数据完整性（≥20 名墓、坐标合法、唯一 id）
 *  - cache_service.ts buildYinAnalysisCacheKey（key 格式、版本失效）
 *  - getTombsByDynasty / getTombById 辅助函数
 */

import { describe, it, expect } from 'vitest';
import {
  TOMB_PRESETS,
  getTombsByDynasty,
  getTombById,
} from '../../src/data/tomb_presets';
import {
  buildYinAnalysisCacheKey,
  YIN_ANALYSIS_SCHEMA_VERSION,
} from '../../src/utils/cache_service';

// ═══════════════════════════════════════════
//  tomb_presets 数据完整性
// ═══════════════════════════════════════════

describe('TOMB_PRESETS 数据完整性', () => {
  it('≥20 个历史名墓', () => {
    expect(TOMB_PRESETS.length).toBeGreaterThanOrEqual(20);
  });

  it('id 全局唯一', () => {
    const ids = TOMB_PRESETS.map(t => t.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('每个名墓必填字段非空', () => {
    for (const t of TOMB_PRESETS) {
      expect(t.id).toBeTruthy();
      expect(t.name).toBeTruthy();
      expect(t.dynasty).toBeTruthy();
      expect(t.occupant).toBeTruthy();
      expect(t.description).toBeTruthy();
      expect(t.historicalTags.length).toBeGreaterThan(0);
    }
  });

  it('坐标合法（lat: -90~90, lng: -180~180）', () => {
    for (const t of TOMB_PRESETS) {
      const [lat, lng] = t.coord;
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
      expect(lng).toBeGreaterThanOrEqual(-180);
      expect(lng).toBeLessThanOrEqual(180);
    }
  });

  it('中国名墓坐标在合理范围内（lat 18-54, lng 73-135）', () => {
    for (const t of TOMB_PRESETS) {
      const [lat, lng] = t.coord;
      expect(lat).toBeGreaterThan(18);
      expect(lat).toBeLessThan(54);
      expect(lng).toBeGreaterThan(73);
      expect(lng).toBeLessThan(135);
    }
  });

  it('秦始皇陵坐标接近西安临潼', () => {
    const qin = getTombById('qinshihuang');
    expect(qin).toBeDefined();
    expect(qin!.coord[0]).toBeCloseTo(34.38, 0);
    expect(qin!.coord[1]).toBeCloseTo(109.28, 0);
  });

  it('明孝陵坐标接近南京紫金山', () => {
    const ming = getTombById('mingxiaoling');
    expect(ming).toBeDefined();
    expect(ming!.coord[0]).toBeCloseTo(32.06, 0);
    expect(ming!.coord[1]).toBeCloseTo(118.85, 0);
  });

  it('清东陵孝陵坐标在遵化马兰峪附近', () => {
    const qing = getTombById('qingxiaoling');
    expect(qing).toBeDefined();
    expect(qing!.coord[0]).toBeCloseTo(40.18, 0);
    expect(qing!.coord[1]).toBeCloseTo(117.65, 0);
  });
});

// ═══════════════════════════════════════════
//  辅助函数
// ═══════════════════════════════════════════

describe('getTombsByDynasty', () => {
  it('按朝代分组', () => {
    const grouped = getTombsByDynasty();
    expect(Object.keys(grouped).length).toBeGreaterThan(0);
    // 唐代至少有乾陵和昭陵
    expect(grouped['唐']?.length).toBeGreaterThanOrEqual(2);
    // 明代至少有3个
    expect(grouped['明']?.length).toBeGreaterThanOrEqual(3);
  });

  it('所有名墓都被分组', () => {
    const grouped = getTombsByDynasty();
    const totalCount = Object.values(grouped).reduce((sum, arr) => sum + arr.length, 0);
    expect(totalCount).toBe(TOMB_PRESETS.length);
  });
});

describe('getTombById', () => {
  it('存在 id 返回对象', () => {
    const tomb = getTombById('tangqianling');
    expect(tomb).toBeDefined();
    expect(tomb!.name).toBe('唐乾陵');
  });

  it('不存在 id 返回 undefined', () => {
    expect(getTombById('nonexistent_tomb')).toBeUndefined();
  });
});

// ═══════════════════════════════════════════
//  buildYinAnalysisCacheKey
// ═══════════════════════════════════════════

describe('buildYinAnalysisCacheKey', () => {
  it('key 格式正确（yin:版本:lat:lng:radius:gridSize）', () => {
    const key = buildYinAnalysisCacheKey({
      lat: 34.3817, lng: 109.2785, radiusKm: 5,
    });
    expect(key).toContain('yin:');
    expect(key).toContain(YIN_ANALYSIS_SCHEMA_VERSION);
    expect(key).toContain('34.3817');
    expect(key).toContain('109.2785');
    expect(key).toContain('5.0');
    expect(key).toContain('standard');
  });

  it('不同坐标产生不同 key', () => {
    const key1 = buildYinAnalysisCacheKey({ lat: 34.38, lng: 109.28, radiusKm: 5 });
    const key2 = buildYinAnalysisCacheKey({ lat: 32.06, lng: 118.85, radiusKm: 5 });
    expect(key1).not.toBe(key2);
  });

  it('不同半径产生不同 key', () => {
    const key1 = buildYinAnalysisCacheKey({ lat: 34.38, lng: 109.28, radiusKm: 2.5 });
    const key2 = buildYinAnalysisCacheKey({ lat: 34.38, lng: 109.28, radiusKm: 10 });
    expect(key1).not.toBe(key2);
  });

  it('不同网格精度产生不同 key', () => {
    const key1 = buildYinAnalysisCacheKey({ lat: 34.38, lng: 109.28, radiusKm: 5, gridSize: 'standard' });
    const key2 = buildYinAnalysisCacheKey({ lat: 34.38, lng: 109.28, radiusKm: 5, gridSize: 'hd' });
    expect(key1).not.toBe(key2);
  });

  it('不同算法版本产生不同 key（支持版本升级失效）', () => {
    const key1 = buildYinAnalysisCacheKey({ lat: 34.38, lng: 109.28, radiusKm: 5, algorithmVersion: 'v1' });
    const key2 = buildYinAnalysisCacheKey({ lat: 34.38, lng: 109.28, radiusKm: 5, algorithmVersion: 'v2' });
    expect(key1).not.toBe(key2);
  });

  it('schema 版本号非空', () => {
    expect(YIN_ANALYSIS_SCHEMA_VERSION).toBeTruthy();
    expect(YIN_ANALYSIS_SCHEMA_VERSION.length).toBeGreaterThan(0);
  });
});
