/**
 * B4229 — 给"只写不读"的遥测事件一个读者（map / layout / geo / calc）
 *
 * ## 背景（2026-11-10 全量统计）
 * | type | n | 字段 | 读者 |
 * |---|---|---|---|
 * | `calc` | 1,681 | engine/phase/ok/ms | 只有临时脚本 |
 * | `map` | 89 | site/lat/lng | **无** |
 * | `layout` | 37 | width/depth/height | **无** |
 * | `geo` | 若干 | site/lat/lng/radius | **无** |
 * 按本仓口径：**没有读者的事件等于没采集**（B3813/B4228 同族）。
 *
 * ## 本批
 * `scripts/lib/activity_agg.mjs`（纯函数聚合）+ `scripts/activity_summary.mjs`（CLI）：
 * 按 type 计数、`calc` 按引擎给 p50/p90（**缺 ms 单列，不当 0**）、`stay` 按页面、
 * `map/geo` 按面板 + 0.01° 网格热点、`layout` 尺寸分位；探针可剔除。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  geoCell,
  isProbeRow,
  quantiles,
  summarizeActivity,
  topCounts,
} from '../../scripts/lib/activity_agg.mjs';

const SCRIPT = readFileSync(new URL('../../scripts/activity_summary.mjs', import.meta.url), 'utf8');
const PKG = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

describe('B4229 锁1：基础统计', () => {
  it('quantiles 只取有限数；空/全脏 ⇒ null', () => {
    // 下限索引（floor）：[1,2,3,4] 的 p50 落在索引 1（值 2）
    expect(quantiles([1, 2, 3, 4])).toEqual({ n: 4, p50: 2, p90: 3, max: 4 });
    expect(quantiles([5])).toEqual({ n: 1, p50: 5, p90: 5, max: 5 });
    expect(quantiles([])).toBeNull();
    expect(quantiles([NaN, Infinity, -Infinity])).toBeNull();
    expect(quantiles([0, 10])).toMatchObject({ n: 2, max: 10 });
  });

  it('topCounts 按次数降序并截断', () => {
    const c = new Map([['a', 1], ['b', 5], ['c', 3]]);
    expect(topCounts(c, 2)).toEqual([['b', 5], ['c', 3]]);
  });

  it('geoCell 小数网格；非法经纬 ⇒ null；0 度仍合法（由调用方决定是否计入）', () => {
    expect(geoCell(32.10759, 113.67481)).toBe('32.11,113.67');
    expect(geoCell(Number.NaN, 1)).toBeNull();
    expect(geoCell(0, 0)).toBe('0.00,0.00');
  });
});

describe('B4229 锁2：探针剔除（分母要干净）', () => {
  it('userId 白名单 / device 前缀命中 ⇒ 探针', () => {
    expect(isProbeRow({ userId: 'u_mv1yg78j_ip1kp9tu' }, { probeUserIds: ['u_mv1yg78j_ip1kp9tu'] })).toBe(true);
    expect(isProbeRow({ userId: 'probe-abc' }, { devicePrefixes: ['probe-'] })).toBe(true);
  });

  it('匿名/真实用户不算探针（宁可不剔，也不误伤真实用户）', () => {
    expect(isProbeRow({ userId: 'anonymous' }, { probeUserIds: ['x'], devicePrefixes: ['probe-'] })).toBe(false);
    expect(isProbeRow({ userId: 'u_13738318316' }, { probeUserIds: ['x'] })).toBe(false);
    expect(isProbeRow({}, {})).toBe(false);
  });

  it('summarizeActivity 会把探针行排除在统计之外', () => {
    const rows = [
      { type: 'map', userId: 'probe-1', payload: { site: 'yin', lat: 30, lng: 120 } },
      { type: 'map', userId: 'u_real', payload: { site: 'yin', lat: 31, lng: 121 } },
    ];
    const s = summarizeActivity(rows, { devicePrefixes: ['probe-'] });
    expect(s.rows).toBe(2);
    expect(s.probe).toBe(1);
    expect(s.map.bySite).toEqual({ yin: 1 });
  });
});

describe('B4229 锁3：calc 缺 ms 必须单列（B4228 口径）', () => {
  it('有 ms 的给分位；没 ms 的进 missingMs，不被算成 0', () => {
    const rows = [
      { type: 'calc', payload: { engine: 'fengshui-yin', ms: 4000 } },
      { type: 'calc', payload: { engine: 'fengshui-yin', ms: 6000 } },
      { type: 'calc', payload: { engine: 'yin' } },              // 缺 ms
      { type: 'calc', payload: { engine: 'store-layout' } },     // 缺 ms
    ];
    const s = summarizeActivity(rows);
    expect(s.calc.byEngine).toMatchObject({ 'fengshui-yin': 2, yin: 1, 'store-layout': 1 });
    // n=2 时 p50 也取下限索引（4000）——分位数在小样本下不可信，输出同时给 n 与 max
    expect(s.calc.ms['fengshui-yin']).toMatchObject({ n: 2, p50: 4000, max: 6000 });
    expect(s.calc.ms.yin).toBeUndefined();
    expect(s.calc.missingMs.map((x: { engine: string }) => x.engine).sort()).toEqual(['store-layout', 'yin']);
  });
});

describe('B4229 锁4：stay / map / layout 的边界', () => {
  it('stay 按 path 分位（durationMs 可达 1h，只给分位不求和）', () => {
    const s = summarizeActivity([
      { type: 'stay', path: 'page:overview', durationMs: 1000 },
      { type: 'stay', path: 'page:overview', durationMs: 3000 },
      { type: 'stay', path: 'page:bazi', durationMs: 500 },
    ]);
    expect(s.stay.byPath).toMatchObject({ 'page:overview': 2, 'page:bazi': 1 });
    expect(s.stay.msTop['page:overview']).toMatchObject({ n: 2, max: 3000 });
  });

  it('map/geo 的 (0,0) 占位不计入热点网格（但计入面板计数）', () => {
    const s = summarizeActivity([
      { type: 'geo', payload: { site: 'store', lat: 0, lng: 0, radius: 1000 } },
      { type: 'map', payload: { site: 'yin', lat: 32.10759, lng: 113.67481 } },
    ]);
    expect(s.map.bySite).toMatchObject({ store: 1, yin: 1 });
    expect(Object.keys(s.map.topCells)).toEqual(['32.11,113.67']);
  });

  it('layout 只统计正数尺寸（0/负数/缺字段不参与）', () => {
    const s = summarizeActivity([
      { type: 'layout', payload: { width: 10, depth: 15, height: 3.5 } },
      { type: 'layout', payload: { width: 0, depth: -1 } },
    ]);
    expect(s.layout.width).toMatchObject({ n: 1, p50: 10 });
    expect(s.layout.depth).toMatchObject({ n: 1, p50: 15 });
    expect(s.layout.height).toMatchObject({ n: 1, p50: 3.5 });
  });
});

describe('B4229 锁5：CLI 接线', () => {
  it('有 npm 入口（没有入口的观测等于不存在）', () => {
    expect(PKG.scripts['logs:activity']).toBe('node scripts/activity_summary.mjs');
  });

  it('用共享聚合模块，且未知参数 exit 2（不许静默当"没有数据"）', () => {
    expect(SCRIPT).toContain("import { summarizeActivity } from './lib/activity_agg.mjs';");
    expect(SCRIPT).toContain('未知参数');
    expect(SCRIPT).toContain('process.exit(2)');
  });

  it('能读 log-archive 的 .gz（保留期压缩后仍可汇总）', () => {
    expect(SCRIPT).toContain('gunzipSync');
    expect(SCRIPT).toContain('log-archive');
  });

  it('输出里明说"缺 ms = 未测量，不是 0ms"', () => {
    expect(SCRIPT).toContain('缺 = 未测量，不是 0ms');
  });
});
