/**
 * B3815 — 水流带按流 class 合批（保住 `flowClass/velocityMs/travelMin` 拾取）
 *
 * 背景：B3814 修好"种子落在洼心、一追就停"后，水带从 8 条变 27 条 ⇒ hydrology 对象 20→39、call 270→313。
 * 27 条水带只有 **3 种材质**（按 `flowClass` 分档），拾取只用三个字段 ⇒ 段表法可合。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3815 水流带合批', () => {
  it('锁1：按 flowClass 分桶 + 段表（三段数据原样搬进去）', () => {
    expect(SRC).toContain('const ribbonBuckets = new Map<number, { verts: number[]; faces: number; segments:');
    expect(SRC).toContain('const bucket = ribbonBuckets.get(cls) ?? { verts: [], faces: 0, segments: [] };');
    // 换行符差异不能靠正则硬编码（源码 CRLF / 断言 LF ⇒ 假红；且 heredoc 会吃反斜杠）
    const L = SRC.split(String.fromCharCode(10));
    // 源码里 `data: {` 有多处（洼地/水文等）⇒ 直接找**成对**的那一处，别找第一个
    const iData = L.findIndex((l, idx) => l.trim().endsWith('data: {') && (L[idx + 1] ?? '').trim() === 'flowClass: cls,');
    expect(iData).toBeGreaterThan(0);
  });

  it('锁2：循环后每类一个 Mesh，观感参数不变（opacity 按 class 三档）', () => {
    expect(SRC).toContain("mesh.userData = { type: 'hydrology_ribbon_batch', flowClass: cls, segments: bucket.segments };");
    // B4697：B4639 给陡坡段单独成桶（cls+100）⇒ 字面量前面多了三元前缀。
    // 判据改为"三档观感仍在"，并单独锁陡坡档（防止有人把陡坡透明度改回常规档）
    expect(SRC).toContain('cls >= 5 ? 0.42 : cls >= 4 ? 0.34 : 0.26');
    expect(SRC).toContain('(cls - 100) >= 5 ? 0.21');
  });

  it('锁3：拾取按 faceIndex 还原成 `{type:hydrology_flow_ribbon, …}` 同形状；旧分支保留', () => {
    expect(SRC).toContain("if (ud?.type === 'hydrology_ribbon_batch') {");
    expect(SRC).toContain("if (seg) return { type: 'hydrology', data: { type: 'hydrology_flow_ribbon', ...seg.data } };");
    expect(SRC).toContain("if (ud?.type === 'hydrology_flow_ribbon' || ud?.type === 'hydrology_droplet') {");
  });

  it('锁4：反证——seeds 循环里不许再 group.add 水流带 Mesh', () => {
    const i = SRC.indexOf('for (const seedIdx of seeds)');
    const j = SRC.indexOf('B3815：每类流 class 一个 Mesh', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain("type: 'hydrology_flow_ribbon', flowClass: cls,");
    expect(body).toContain('ribbonBuckets.set(cls, bucket);');
  });

  it('锁5：层内计数暴露"水带数 / Mesh 数"（合批效果可核对）', () => {
    expect(SRC).toContain('this.layerCounters.hydrologyRibbonMeshes = ribbonMeshes;');
    expect(SRC).toContain('this.layerCounters.hydrologyRibbons = this.flowPaths.length;');
  });
});
