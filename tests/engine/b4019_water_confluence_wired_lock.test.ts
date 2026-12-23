/**
 * B4019 — 「水交则龙止」接线：`detectWaterConfluenceXue` 从 `@unwired` 变成**进报告**
 *
 * 背景（B4018）：该检测器是《撼龙经》「分枝劈脉纵横去，气血钩连逢水住」的口诀级实现，
 * 但零引用、零测试、零 barrel —— **算得出但报告里看不到**。
 *
 * 本批处置（**只注记、不计分**）：
 * - 在 `yin/index.ts` 里、`details` 构造之前，用**已合并 OSM 真实水体**的 `waterFeatures` 调用它；
 * - 结果写入 `results[0].details.waterConfluenceXue = { count, points, note, sampledWaterCount }`；
 *   （注意：`details` 挂在 **`report.results[0].details`**，不是 report 顶层 —— 实测踩过）
 * - **不参与评分**：该判据依赖 OSM 水系完整性，缺 OSM 时退化为 DEM 推演水（低精度），
 *   直接加分会把“数据缺失”变成“结论变好”（B3863/B3875 同族）。
 * - 性能护栏：每条路径等距采样 ≤24 点、参与比较的水系 ≤8 条（交汇检测是 O(点数²)）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectWaterConfluenceXue } from '../../src/engine/fengshui/yin/dragon_vein';
import type { WaterFeature } from '../../src/engine/fengshui/types';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const DV = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf8');

/** 20m 网格 / 中心低洼的合成 DEM，用于检测器行为验证 */
function makeDem() {
  const W = 40, H = 40, RES = 20;
  const lat0 = 34.38, lng0 = 109.25;
  const dLat = RES / 111320;
  const dLng = RES / (111320 * Math.cos((lat0 * Math.PI) / 180));
  const data: number[] = new Array(W * H).fill(200);
  for (let r = 0; r < H; r += 1) {
    for (let c = 0; c < W; c += 1) {
      const dr = Math.abs(r - H / 2), dc = Math.abs(c - W / 2);
      data[r * W + c] = 200 - Math.max(0, 6 - dr * 0.6) - Math.max(0, 6 - dc * 0.6);
    }
  }
  const bbox: [number, number, number, number] = [
    lng0 - (W / 2) * dLng, lat0 - (H / 2) * dLat,
    lng0 + (W / 2) * dLng, lat0 + (H / 2) * dLat,
  ];
  return { width: W, height: H, resolution: RES, bbox, data } as never;
}

describe('B4019 水交则龙止接线', () => {
  it('锁1（行为）：两条相交水系 ⇒ 检出交汇结穴候选（检测器真的工作）', () => {
    const dem = makeDem();
    const lat0 = 34.38, lng0 = 109.25;
    const ew: WaterFeature = {
      direction: '西', distance: 300, flowType: '横水', source: 'osm',
      path: [[lat0, lng0 - 0.002], [lat0, lng0], [lat0, lng0 + 0.002]],
    };
    const ns: WaterFeature = {
      direction: '南', distance: 300, flowType: '逆水', source: 'osm',
      path: [[lat0 - 0.002, lng0], [lat0, lng0], [lat0 + 0.002, lng0]],
    };
    const out = detectWaterConfluenceXue(dem, [ew, ns] as never);
    expect(Array.isArray(out)).toBe(true);
    // 交汇点在 (lat0, lng0) 附近 ⇒ 至少一个候选，且 score 有限
    expect(out.length).toBeGreaterThanOrEqual(1);
    for (const p of out.slice(0, 3)) {
      expect(Number.isFinite(p.elevation)).toBe(true);
      expect(Number.isFinite(p.score)).toBe(true);
    }
  });

  it('锁2（行为）：单条水系（无交汇）⇒ 零候选（不凭空造穴）', () => {
    const dem = makeDem();
    const one: WaterFeature = {
      direction: '西', distance: 300, flowType: '横水', source: 'osm',
      path: [[34.38, 109.248], [34.38, 109.252]],
    };
    expect(detectWaterConfluenceXue(dem, [one] as never)).toEqual([]);
  });

  it('锁3（接线）：results 写入 details.waterConfluenceXue，且有采样/条数护栏与“不计分”文案', () => {
    expect(SRC).toContain('detectWaterConfluenceXue');
    expect(SRC).toContain('waterConfluenceXue,');
    // 计算块必须在 details 构造之前（否则拿不到变量）
    const iCalc = SRC.indexOf('let waterConfluenceXue');
    const iDetails = SRC.indexOf('const details: Record<string, unknown> = {');
    expect(iCalc).toBeGreaterThan(0);
    expect(iDetails).toBeGreaterThan(iCalc);
    // 护栏与口径
    expect(SRC).toContain('.slice(0, 8)');
    expect(SRC).toContain('/ 24)');
    expect(SRC).toContain('仅注记，不计分');
  });

  it('锁4：@unwired 标记已摘除（否则审计会把它继续算“未接线”）', () => {
    expect(DV).not.toContain('@unwired 已知未接线（B4018）：水交则龙止');
    expect(DV).toContain('B4019：已接线');
  });

  it('锁5（可见性·真渲染）：WaterConfluenceNote 三种状态各自渲染正确文案（B3856 教训）', async () => {
    const React = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const Note = (await import('../../src/components/panels/yin/WaterConfluenceNote')).default;

    const hit = renderToStaticMarkup(
      React.createElement(Note, { wcx: { count: 11, points: [{ position: [34.38, 109.26], score: 68.99 }, { position: [34.38, 109.26], score: 64.52 }] } }),
    );
    expect(hit).toContain('水交则龙止');
    expect(hit).toContain('11');
    expect(hit).toContain('69分');
    expect(hit).toContain('65分');
    expect(hit).toContain('仅注记不计分');

    // 「扫描过但没检出」也要显示 —— 不显示会被读成“没算”
    const zero = renderToStaticMarkup(React.createElement(Note, { wcx: { count: 0, note: '已扫描两两交汇，未见「交汇后方微隆」形态' } }));
    expect(zero).toContain('水交则龙止');
    expect(zero).toContain('未见');

    // 字段缺失（老报告/降级路径）不渲染，不编造
    expect(renderToStaticMarkup(React.createElement(Note, { wcx: null }))).toBe('');
    expect(renderToStaticMarkup(React.createElement(Note, { wcx: {} }))).toBe('');
  });

  it('锁6（接线）：面板真的用该组件（不是又写一份内联 JSX）', () => {
    const UI = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(UI).toContain("import WaterConfluenceNote from './WaterConfluenceNote'");
    expect(UI).toContain('<WaterConfluenceNote wcx={(mainResult?.details as any)?.waterConfluenceXue} />');
  });

  it('锁7（结构）：面板 mainResult 取自 results[0] —— 字段路径可达（改结构会立刻红）', () => {
    const derived = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(derived).toContain('const mainResult = effectiveReport?.results[0];');
  });

  it('锁8（B4029·聚类去重）：同一交汇处被多点重复命中 ⇒ 只计 1 处，并记 mergedCount', () => {
    const dem = makeDem();
    const lat0 = 34.38, lng0 = 109.25;
    // 两条水系在 (lat0,lng0) 附近**各有多点**重叠 ⇒ 无去重时会 push 9 次（3×3）
    const ew: WaterFeature = {
      direction: '西', distance: 300, flowType: '横水', source: 'osm',
      // 点距 ≈22m（< 50m 交汇判据）⇒ 两条路径各自多点都会与对方多点互判命中（3×3=9）
      path: [lng0 - 0.0004, lng0 - 0.0002, lng0, lng0 + 0.0002, lng0 + 0.0004].map((lg) => [lat0, lg] as [number, number]),
    };
    const ns: WaterFeature = {
      direction: '南', distance: 300, flowType: '逆水', source: 'osm',
      path: [lat0 - 0.0004, lat0 - 0.0002, lat0, lat0 + 0.0002, lat0 + 0.0004].map((la) => [la, lng0] as [number, number]),
    };
    const out = detectWaterConfluenceXue(dem, [ew, ns] as never);
    // 所有原始命中应聚成 **1 簇**（同一处交汇）
    expect(out.length).toBe(1);
    expect(out[0].mergedCount).toBeGreaterThanOrEqual(9); // 3×3=9 次原始命中被合并
  });

  it('锁9（B4029·不误合）：两处相距 >1km 的交汇 ⇒ 仍是 2 处', () => {
    const dem = makeDem();
    const lat0 = 34.38, lng0 = 109.25;
    const mkH = (lat: number): WaterFeature => ({
      direction: '西', distance: 300, flowType: '横水', source: 'osm',
      path: [lng0 - 0.002, lng0, lng0 + 0.002].map((lg) => [lat, lg] as [number, number]),
    });
    const mkV = (lat: number): WaterFeature => ({
      direction: '南', distance: 300, flowType: '逆水', source: 'osm',
      path: [lat - 0.002, lat, lat + 0.002].map((la) => [la, lng0] as [number, number]),
    });
    // 两处交汇分别在 lat0 与 lat0+0.03（约 3.3km）
    const out = detectWaterConfluenceXue(dem, [mkH(lat0), mkV(lat0), mkH(lat0 + 0.03), mkV(lat0 + 0.03)] as never);
    expect(out.length).toBeGreaterThanOrEqual(2);
  });
});
