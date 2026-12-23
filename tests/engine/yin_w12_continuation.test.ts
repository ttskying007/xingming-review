/**
 * W12 segments.continuation 渲染端消费测试：
 *  - continuationChunks 按段拆分路径（索引基于 vein.path）
 *  - 续接段切片坐标与原始路径严格对应（slice 语义）
 *  - 无续接段/无 segments 时返回 null（渲染端走原整条绘制，零回归）
 */

import { describe, it, expect } from 'vitest';
import { continuationChunks } from '../../src/components/visualizations/terrain_map/terrain_map_helpers';

describe('W12 continuationChunks（segments.continuation 渲染端消费）', () => {
  // 构造 10 点路径 [lat,lng]，lat 单调递增
  const path: [number, number][] = Array.from({ length: 10 }, (_, i) => [39.0 + i * 0.001, 116.0 + i * 0.001]);

  it('无 segments 时返回 null（渲染端零回归）', () => {
    expect(continuationChunks({ path })).toBeNull();
  });

  it('有 segments 但无续接段时返回 null', () => {
    const vein = {
      path,
      segments: [
        { start: 0, end: 4, continuation: false },
        { start: 5, end: 9, continuation: false },
      ],
    };
    expect(continuationChunks(vein)).toBeNull();
  });

  it('续接段切片坐标与原始路径严格对应（slice 语义）', () => {
    const vein = {
      path,
      segments: [
        { start: 0, end: 4, continuation: false },
        { start: 5, end: 9, continuation: true },
      ],
    };
    const chunks = continuationChunks(vein);
    expect(chunks).not.toBeNull();
    expect(chunks!.length).toBe(2);

    const normal = chunks![0];
    const cont = chunks![1];
    expect(normal.continuation).toBe(false);
    expect(cont.continuation).toBe(true);

    // 切片坐标逐一与原始路径对应
    expect(normal.coords).toEqual(path.slice(0, 5));
    expect(cont.coords).toEqual(path.slice(5, 10));
    // 段间索引严格连续（start = 前段 end + 1，W8 段间缺口修复语义）：
    // 续接段首点 = 原始路径 path[5]，与上一段末点 path[4] 在路径上相邻
    expect(cont.coords[0]).toEqual(path[5]);
    expect(normal.coords[normal.coords.length - 1]).toEqual(path[4]);
  });

  it('多续接段 + 过短切片防御（<2 点跳过）', () => {
    const vein = {
      path,
      segments: [
        { start: 0, end: 2, continuation: true },
        { start: 3, end: 3, continuation: true }, // 单点切片应被跳过
        { start: 4, end: 9, continuation: false },
      ],
    };
    const chunks = continuationChunks(vein);
    expect(chunks).not.toBeNull();
    expect(chunks!.length).toBe(2);
    expect(chunks![0].continuation).toBe(true);
    expect(chunks![1].continuation).toBe(false);
  });
});
