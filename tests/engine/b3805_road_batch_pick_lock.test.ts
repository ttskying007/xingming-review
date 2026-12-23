/**
 * B3805 — 车行道路「合批但保住按 name 出详情」
 *
 * roads 图层 61 个对象里车行缎带 ≤30 条，每条一个 Mesh 却共用同一份 `mat`；
 * 拾取只用 `name`（面板「道路详情」）。用 B3796 的段表法：顶点顺序累加 + 每段
 * `[faceStart, faceEnd]` + 原始 `{name, highway}`，命中后二分回填**同形状** data。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3805 车行道路合批', () => {
  it('锁1：顶点累加 + 段表（name/highway 保留），循环里不再挂单个 Mesh', () => {
    expect(SRC).toContain('const roadPos: number[] = [];');
    expect(SRC).toContain('data: { name: road.name, highway: road.type },');
    expect(SRC).toContain("batch.userData = { type: 'road_batch', segments: roadSegments, count: roadKept };");
    const i = SRC.indexOf('for (const road of vehicleRoads.slice(0, ROAD_VEHICLE_MAX))');
    const j = SRC.indexOf('if (roadPos.length >= 9)', i);
    // 缎带不许再逐个挂（名称标签 sprite 仍逐条挂 —— 那是另一类对象，不参与本批合批）
    expect(SRC.slice(i, j)).not.toContain('group.add(mesh)');
  });

  it('锁2：拾取按 faceIndex 还原成 `{type:\'road\', name}` 同形状（面板不变）', () => {
    expect(SRC).toContain("if (ud?.type === 'road_batch') {");
    expect(SRC).toContain('if (seg) return { type: \'road\', data: { type: \'road\', ...seg.data } };');
    // 旧形状仍保留（历史数据/其它路径）
    expect(SRC).toContain("if (ud?.type === 'road') return { type: 'road', data: ud };");
  });

  it('锁3（行为·纯函数）：通用二分 `findBatchSegment` 边界正确，且洼地复用同一实现', async () => {
    const { findBatchSegment, findDepressionSegment } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    const segs = [
      { faceStart: 0, faceEnd: 0, data: { name: 'A' } },
      { faceStart: 1, faceEnd: 5, data: { name: 'B' } },
      { faceStart: 9, faceEnd: 9, data: { name: 'C' } },
    ];
    expect(findBatchSegment(segs, 0)?.data.name).toBe('A');
    expect(findBatchSegment(segs, 5)?.data.name).toBe('B');
    expect(findBatchSegment(segs, 6)).toBeNull();   // 空洞
    expect(findBatchSegment(segs, 9)?.data.name).toBe('C');
    expect(findBatchSegment(segs, 10)).toBeNull();
    expect(findBatchSegment(segs, -1)).toBeNull();
    expect(findBatchSegment([], 0)).toBeNull();
    expect(findDepressionSegment(segs as never, 1)?.data.name).toBe('B'); // 同一套二分
  });

  it('锁4：层内计数（输入/画出/Mesh 数）落到 counters（B3803 口径）', () => {
    // B4589：输入数仍落 counters，且新增丢弃数（B4503 口径）
    expect(SRC).toContain('this.layerCounters.roadsVehicleIn = roadsKeptCap;');
    expect(SRC).toContain('this.layerCounters.roadsVehicleDropped');
    expect(SRC).toContain('this.layerCounters.roadsVehicleKept = roadKept;');
    expect(SRC).toContain('this.layerCounters.roadsVehicleMeshes = roadPos.length >= 9 ? 1 : 0;');
  });
});
