/**
 * B4105 — 探针"先看结构再取值"的一行工具（`scripts/lib/probe_keys.mjs`）
 *
 * 本段 **6 次**栽在"字段在哪一层/叫什么"：
 * `details.recommendations` / `input.requestedRadiusKm` / `details.xueQing` /
 * `tieban.benMingShu` 等 3 个 / `details.waterFeatures`（实际 waterFeaturesList）/
 * 以及一次反向误判（`bySource` 明明有，却去读被覆盖的 `result.water`，错判"未完成"）。
 *
 * 每次的成本不是"多看一眼"，而是**一整轮猜测 + 一次错误结论**。
 */
import { describe, it, expect } from 'vitest';
import { dumpKeys, pickPath, describeShape, printShape } from '../fixtures/probe_keys_bridge';

describe('B4105 probe_keys 工具', () => {
  it('锁1：dumpKeys 返回 keys 并带类型摘要（数组显示长度、对象显示键数）', () => {
    const logs: string[] = [];
    const orig = console.log;
    console.log = (m: string) => { logs.push(String(m)); };
    const keys = dumpKeys({ a: [1, 2, 3], b: { x: 1 }, c: 'hello', d: null }, 'demo');
    console.log = orig;
    expect(keys).toEqual(['a', 'b', 'c', 'd']);
    expect(logs[0]).toContain('a[3]');
    expect(logs[0]).toContain('b{1}');
    expect(logs[0]).toContain('c="hello"');
    expect(logs[0]).toContain('d=null');
  });

  it('锁2：dumpKeys 支持正则过滤（只看相关键）', () => {
    const logs: string[] = [];
    const orig = console.log;
    console.log = (m: string) => { logs.push(String(m)); };
    const keys = dumpKeys({ waterFeatures: [], waterFeaturesList: [1], other: 1 }, 'det', { filter: /water/i });
    console.log = orig;
    expect(keys).toEqual(['waterFeatures', 'waterFeaturesList']);
    expect(logs[0]).not.toContain('other');
  });

  it('锁3：pickPath 支持候选名列表（把"猜错名字"降级为一次 fallback）', () => {
    const det = { waterFeaturesList: [{ source: 'osm' }] };
    expect(pickPath(det, ['waterFeatures', 'waterFeaturesList'])).toBe(det.waterFeaturesList);
    expect(pickPath(det, 'nope')).toBeUndefined();
  });

  it('锁4：describeShape 能说清"这是不是我要的那份数据"（条数 + 元素键）', () => {
    const d = describeShape([{ source: 'osm', path: [] }], 'list');
    expect(d.kind).toBe('array');
    expect(d.length).toBe(1);
    expect(d.elementKeys).toContain('source');
    expect(describeShape(null, 'x').kind).toBe('null');
  });

  it('锁5：非对象输入不炸（dumpKeys(undefined) 返回空数组）', () => {
    const orig = console.log;
    console.log = () => {};
    expect(dumpKeys(undefined, 'u')).toEqual([]);
    expect(dumpKeys(null, 'n')).toEqual([]);
    console.log = orig;
    expect(typeof printShape).toBe('function');
  });
});
