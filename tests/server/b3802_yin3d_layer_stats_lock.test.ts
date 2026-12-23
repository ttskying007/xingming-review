/**
 * B3802 — 3D 图层自证面：每层画出来多少对象 + 「有数据却空着」的层
 *
 * 起因：B3799 发现「洼地积水面」上线以来 `waterQuadsKept 0`。
 * 而现有证据面（draw call 数、fps、`pageError`）**全都看不见**这类缺陷：
 * 洼地层有 24 个柱子对象 ⇒ 对象数"看起来正常"，fps 正常，页面不报错。
 *
 * 本锁固定三件事：
 *  ① 引擎提供 `getLayerStats()`（逐层对象数 + 关键计数 + `emptyIntended`）；
 *  ② `emptyIntended` 的判据是**纯函数**且行为正确（有数据 + 0 对象 ⇒ 报；有对象 ⇒ 不报）；
 *  ③ 探针跑过并且证据文件里 `emptyIntended` 为空、关键计数 > 0（claims ↔ evidence，B3748 同款）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENGINE = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');
const PROBE = fs.readFileSync(path.join(ROOT, 'scripts/probe_yin3d_layer_stats.mjs'), 'utf8');

describe('B3802 图层自证面', () => {
  it('锁1：引擎暴露 getLayerStats（逐层对象数 + 计数 + emptyIntended）', () => {
    expect(ENGINE).toContain('getLayerStats(): {');
    expect(ENGINE).toContain('emptyIntended: computeEmptyIntended(this.config, layerObjects)');
    expect(ENGINE).toContain('depressionWaterQuads: this.depressionStats?.waterQuadsKept ?? 0,');
  });

  it('锁2（行为·纯函数）：有数据 + 0 对象 ⇒ 报；有对象 ⇒ 不报；无数据 ⇒ 不报', async () => {
    const { computeEmptyIntended } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    const withData = {
      depressions: { basins: [{}, {}] },
      waterFeatures: [{}],
      osmRoads: [{}],
      ridgeValleyLines: { ridges: [{}], valleys: [] },
      hydrologyFlow: { peakFlowM3s: [1] },
    };
    // 全空 ⇒ 全报（顺序固定）
    expect(computeEmptyIntended(withData, {})).toEqual(['depressions', 'water', 'roads', 'ridgeValley', 'hydrology']);
    // 都有对象 ⇒ 不报
    expect(computeEmptyIntended(withData, { depressions: 3, water: 1, roads: 2, ridgeValley: 1, hydrology: 4 })).toEqual([]);
    // 部分空 ⇒ 只报空的那层
    expect(computeEmptyIntended(withData, { depressions: 24, water: 6, roads: 61, ridgeValley: 19 })).toEqual(['hydrology']);
    // 没数据（配置为空）⇒ 不报（空着是正常的）
    expect(computeEmptyIntended({}, {})).toEqual([]);
    expect(computeEmptyIntended({ ridgeValleyLines: null, depressions: { basins: [] } }, {})).toEqual([]);
  });

  it('锁3：探针用 DOM 口径的自证接口并据 emptyIntended 决定退出码', () => {
    expect(PROBE).toContain('window.__yin3dDebug?.getLayerStats?.()');
    // B3803：退出码判据扩为 `emptyIntended + subEmpty`（整层为空 + 层内为零）
    expect(PROBE).toContain('const bad = (stats.emptyIntended?.length ?? 0) + ((stats.subEmpty?.length ?? 0));');
    expect(PROBE).toContain('process.exit(bad > 0 ? 1 : 0);');
    expect(PROBE).toContain('pageErrors');
  });

  it('锁4：证据文件里 emptyIntended 为空且关键计数 > 0（防"探针跑绿了但什么都没画"）', () => {
    const p = path.join(ROOT, 'docs/evidence/_tmp_b3802_layer_stats.json');
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      pageErrors: string[];
      stats: { layers: Record<string, { objects: number }>; counters: Record<string, number>; emptyIntended: string[] } | null;
    };
    expect(ev.stats).not.toBeNull();
    expect(ev.stats!.emptyIntended).toEqual([]);
    const counters = ev.stats!.counters;
    expect(counters.totalObjects).toBeGreaterThan(100);
    expect(counters.depressionWaterQuads).toBeGreaterThan(0); // B3799 之前这里是 0
    expect(counters.depressionWaterMeshes).toBeGreaterThan(0);
    expect(counters.depressionBasinsIn).toBeGreaterThan(0); // B3811：与水面 Mesh 配对
    expect(Object.keys(ev.stats!.layers).length).toBeGreaterThanOrEqual(20);
    expect(ev.pageErrors.length).toBe(0);
  });
});
