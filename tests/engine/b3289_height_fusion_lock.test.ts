/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3289 锁：构筑物高度多源解析（用户需求③「不局限于 DEM 的高低数据方案」）
 *
 * 问题：高低此前主要靠 DEM（GLO-30 30m / ±4m 级），建筑、风塔、高塔这类小尺度人工地物在
 *   DEM 上仅一格，无法反映真实高度——「高低数据仅靠 DEM 不够精准」。
 * 方案：`height_fusion.resolveStructureHeight` 多源解析 + 来源诚实分级：
 *   height（实测高）→ generator:height/tower:height（实测高）→ estheight/ref:height（第三方，中）
 *   → building:levels×3（**推算**，中）→ 类型基准（风机 100/输电塔 30/烟囱 40…，**估值**，低）。
 *   建筑与塔共用同一解析器；下游（现代地物煞判据 / UI）据 heightSource 分级置信与标注。
 * 红线：推算/估值不得与实测同读；地形高低仍以 DEM 为准（自然山体与人工构筑物分列）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolveStructureHeight, HEIGHT_SOURCE_LABEL } from '../../src/engine/fengshui/height_fusion.ts';

describe('B3289 高度多源解析', () => {
  it('锁1：height 实测优先（高置信）', () => {
    const r = resolveStructureHeight({ height: '58 m', 'building:levels': '10' }, 'building');
    expect(r.height).toBe(58);
    expect(r.source).toBe('osm_height');
    expect(r.confidence).toBe('high');
    expect(r.note).toContain('实测');
  });

  it('锁2：generator:height / tower:height 专用标签（实测高）', () => {
    const a = resolveStructureHeight({ 'generator:height': '120' }, 'wind_generator');
    expect(a.height).toBe(120);
    expect(a.source).toBe('osm_generator_height');
    expect(a.confidence).toBe('high');
    const b = resolveStructureHeight({ 'tower:height': '45' }, 'mast');
    expect(b.height).toBe(45);
    expect(b.source).toBe('osm_generator_height');
  });

  it('锁3：别名标签 estheight/ref:height → 中置信（第三方测绘）', () => {
    const r = resolveStructureHeight({ estheight: '22' }, 'building');
    expect(r.height).toBe(22);
    expect(r.source).toBe('osm_height');
    expect(r.confidence).toBe('medium');
    expect(r.note).toContain('第三方');
  });

  it('锁4：building:levels × 3m → 推算（中置信，文案明示推算）', () => {
    const r = resolveStructureHeight({ 'building:levels': '8' }, 'building');
    expect(r.height).toBe(24);
    expect(r.source).toBe('osm_levels_estimate');
    expect(r.confidence).toBe('medium');
    expect(r.note).toContain('推算');
    expect(r.note).toContain('非实测');
  });

  it('锁5：无高度标签 → 类型基准估值（低置信，明确标注估值）', () => {
    expect(resolveStructureHeight({}, 'wind_generator').height).toBe(100);
    expect(resolveStructureHeight({}, 'pylon').height).toBe(30);
    expect(resolveStructureHeight({}, 'chimney').height).toBe(40);
    const r = resolveStructureHeight({}, 'wind_generator');
    expect(r.source).toBe('type_baseline_estimate');
    expect(r.confidence).toBe('low');
    expect(r.note).toContain('估值');
    // 无基准的类型 → unknown
    const u = resolveStructureHeight({}, 'unknown_kind');
    expect(u.height).toBeNull();
    expect(u.source).toBe('unknown');
  });

  it('锁6：标签缺失/非法值不臆造（0、负数、非数字 → 视为缺失）', () => {
    expect(resolveStructureHeight({ height: '0' }, 'building').source).not.toBe('osm_height');
    expect(resolveStructureHeight({ height: '-5' }, 'building').source).not.toBe('osm_height');
    expect(resolveStructureHeight({ height: 'n/a' }, 'building').source).not.toBe('osm_height');
  });

  it('锁7：来源标签表完整（UI 分级展示单源）', () => {
    for (const k of ['osm_height', 'osm_generator_height', 'osm_levels_estimate', 'type_baseline_estimate', 'unknown'] as const) {
      expect(HEIGHT_SOURCE_LABEL[k]).toBeTruthy();
    }
    expect(HEIGHT_SOURCE_LABEL.osm_levels_estimate).toContain('推算');
    expect(HEIGHT_SOURCE_LABEL.type_baseline_estimate).toContain('估值');
  });

  it('锁8：接线锚——建筑与塔共用解析器 + 下游置信分级 + UI 来源标注', () => {
    const dc = readFileSync(join(__dirname, '../../src/engine/fengshui/dem_client.ts'), 'utf-8');
    expect(dc).toContain('B3289：高度多源解析');
    expect(dc).toContain("resolveStructureHeight(tags as Record<string, unknown>, 'building')");
    expect(dc).toContain('resolveStructureHeight(tags as Record<string, unknown>, towerType)');
    expect(dc).toContain('heightSource?:');
    const ms = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/modern_sha.ts'), 'utf-8');
    expect(ms).toContain('B3289：置信随高度来源分级');
    expect(ms).toContain("hSrcLabel");
    expect(ms).toContain("tH = tw.height != null");
    const ui = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(ui).toContain("'实测' : x.heightSource === 'osm_levels_estimate' ? '推算' : '估值'");
  });
});
