/**
 * B4020 — 「两水夹一脊」接线：`detectTwoWatersEmbrace` 从 `@unwired` 变成**进报告**
 *
 * 《撼龙经》「两水夹处是真龙」：两条平行水系（间距 100m–1km）之间的微隆土脊 = 龙脉候选。
 * 与 B4019 同口径：**advisory-only 不计分**（水系完整性决定判据可用性），采样护栏（≤24 点/≤8 条）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { detectTwoWatersEmbrace } from '../../src/engine/fengshui/yin/dragon_vein';
import TwoWatersEmbraceNote from '../../src/components/panels/yin/TwoWatersEmbraceNote';
import type { WaterFeature } from '../../src/engine/fengshui/types';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const DV = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf8');
const UI = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

function makeDem() {
  const W = 48, H = 48, RES = 20;
  const lat0 = 34.38, lng0 = 109.25;
  const dLat = RES / 111320;
  const dLng = RES / (111320 * Math.cos((lat0 * Math.PI) / 180));
  const data: number[] = new Array(W * H).fill(100);
  // 中央一条南北向土脊（两水之间）
  for (let r = 0; r < H; r += 1) {
    for (let c = 0; c < W; c += 1) {
      const distToAxis = Math.abs(c - W / 2);
      data[r * W + c] = 100 + Math.max(0, 12 - distToAxis * 0.8) - (r < 3 || r > H - 4 ? 6 : 0);
    }
  }
  const bbox: [number, number, number, number] = [
    lng0 - (W / 2) * dLng, lat0 - (H / 2) * dLat,
    lng0 + (W / 2) * dLng, lat0 + (H / 2) * dLat,
  ];
  return { width: W, height: H, resolution: RES, bbox, data } as never;
}

const lonOff = (m: number) => m / (111320 * Math.cos((34.38 * Math.PI) / 180));

describe('B4020 两水夹一脊接线', () => {
  it('锁1（行为）：两条平行水系（间距 ~400m）⇒ 检出夹脊龙脉候选', () => {
    const dem = makeDem();
    const lat0 = 34.38, lng0 = 109.25;
    const mk = (dlng: number, name: string): WaterFeature => ({
      direction: '南', distance: 400, flowType: '横水', source: 'osm', kind: 'river',
      path: [lat0 - 0.003, lat0 - 0.001, lat0 + 0.001, lat0 + 0.003].map((la) => [la, lng0 + dlng] as [number, number]),
    });
    const out = detectTwoWatersEmbrace(dem, [mk(-lonOff(200), '西河'), mk(lonOff(200), '东河')] as never);
    expect(Array.isArray(out)).toBe(true);
    expect(out.length).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(out[0].confidence)).toBe(true);
    expect(out[0].ridgePath.length).toBeGreaterThan(0);
  });

  it('锁2（行为）：单条水系 ⇒ 零候选（无法“夹”）', () => {
    const dem = makeDem();
    const one: WaterFeature = {
      direction: '南', distance: 400, flowType: '横水', source: 'osm',
      path: [[34.377, 109.25], [34.379, 109.25], [34.381, 109.25]],
    };
    expect(detectTwoWatersEmbrace(dem, [one] as never)).toEqual([]);
  });

  it('锁3（接线）：写入 details.twoWatersEmbrace，计算块在 details 之前，护栏与“不计分”在位', () => {
    expect(SRC).toContain('detectTwoWatersEmbrace');
    expect(SRC).toContain('twoWatersEmbrace,');
    const iCalc = SRC.indexOf('let twoWatersEmbrace');
    const iDetails = SRC.indexOf('const details: Record<string, unknown> = {');
    expect(iCalc).toBeGreaterThan(0);
    expect(iDetails).toBeGreaterThan(iCalc);
    expect(SRC).toContain('仅注记，不计分');
    // 脊线裁剪（报告体积）
    expect(SRC).toContain('ridgePath: f.ridgePath.slice(0, 40)');
  });

  it('锁4（@unwired 已摘除）', () => {
    expect(DV).not.toContain('@unwired 已知未接线（B4018）：两水夹一脊');
    expect(DV).toContain('B4020：已接线');
  });

  it('锁5（真渲染）：组件三态', () => {
    const hit = renderToStaticMarkup(React.createElement(TwoWatersEmbraceNote, {
      tw: { count: 3, items: [{ confidence: 0.72 }, { confidence: 0.61 }] },
    }));
    expect(hit).toContain('两水夹一脊');
    expect(hit).toContain('3');
    expect(hit).toContain('72%');
    expect(hit).toContain('仅注记不计分');

    const zero = renderToStaticMarkup(React.createElement(TwoWatersEmbraceNote, { tw: { count: 0, note: '已扫描两两水系，未见平行夹脊形态' } }));
    expect(zero).toContain('两水夹一脊');
    expect(zero).toContain('未见');

    expect(renderToStaticMarkup(React.createElement(TwoWatersEmbraceNote, { tw: null }))).toBe('');
    expect(renderToStaticMarkup(React.createElement(TwoWatersEmbraceNote, { tw: {} }))).toBe('');
  });

  it('锁6（面板接线）', () => {
    expect(UI).toContain("import TwoWatersEmbraceNote from './TwoWatersEmbraceNote'");
    expect(UI).toContain('<TwoWatersEmbraceNote tw={(mainResult?.details as any)?.twoWatersEmbrace} />');
  });

  it('锁7（B4031·排除跨对假脊线）：3 条平行水系 ⇒ 只有 2 条真间隙（不含压在中间河道上的那条）', () => {
    const dem = makeDem();
    const lat0 = 34.38, lng0 = 109.25;
    const lonOff2 = (m: number) => m / (111320 * Math.cos((lat0 * Math.PI) / 180));
    const mk = (d: number): WaterFeature => ({
      direction: '南', distance: 400, flowType: '横水', source: 'osm', kind: 'river',
      path: [lat0 - 0.003, lat0 - 0.001, lat0 + 0.001, lat0 + 0.003].map((la) => [la, lng0 + d] as [number, number]),
    });
    const three = [mk(-lonOff2(400)), mk(0), mk(lonOff2(400))];
    const out = detectTwoWatersEmbrace(dem, three as never);
    // 3 条平行水 ⇒ 真间隙 2 条；(0,2) 跨对那条中点压在 1 号河道上，必须被剔除
    expect(out.length).toBe(2);
    // 不接受"中点落在中间河道 50m 内"的脊线
    const mid = out.map((o) => o.ridgePath[Math.floor(o.ridgePath.length / 2)]);
    for (const m of mid) {
      expect(Math.abs(m[1] - lng0)).toBeGreaterThan(0.001); // 不是中间那条水的位置
    }
  });

  it('锁8（B4031·不误杀）：两条水系（无第三水）⇒ 仍产出 1 条（反证判据没有一刀切）', () => {
    const dem = makeDem();
    const lat0 = 34.38, lng0 = 109.25;
    const lonOff2 = (m: number) => m / (111320 * Math.cos((lat0 * Math.PI) / 180));
    const mk = (d: number): WaterFeature => ({
      direction: '南', distance: 400, flowType: '横水', source: 'osm', kind: 'river',
      path: [lat0 - 0.003, lat0 - 0.001, lat0 + 0.001, lat0 + 0.003].map((la) => [la, lng0 + d] as [number, number]),
    });
    expect(detectTwoWatersEmbrace(dem, [mk(-lonOff2(200)), mk(lonOff2(200))] as never).length).toBe(1);
  });

  it('锁9（B4031b·同一间隙去重）：同一脊线被多个水系对重复表达 ⇒ 只留 1 条并记 mergedRidges', () => {
    const dem = makeDem();
    const lat0 = 34.38, lng0 = 109.25;
    const mk = (d: number): WaterFeature => ({
      direction: '南', distance: 400, flowType: '横水', source: 'osm', kind: 'river',
      path: [lat0 - 0.003, lat0 - 0.001, lat0 + 0.001, lat0 + 0.003].map((la) => [la, lng0 + d] as [number, number]),
    });
    // 两条几乎重合的水系 + 一条远离的：以 (0,1) 与 (0,2) 表达的是同一间隙
    const out: Array<{ ridgePath: [number, number][]; mergedRidges?: number }> =
      detectTwoWatersEmbrace(dem, [mk(0), mk(0.0002), mk(0.004)] as never) as never;
    // 同一间隙不应被计成 2 条
    const mids = out.map((o) => o.ridgePath[Math.floor(o.ridgePath.length / 2)][1]);
    expect(new Set(mids.map((x) => x.toFixed(4))).size).toBe(out.length); // 中点不重复
    // 若确实合并过，mergedRidges 要透出（可诊断）
    if (out.length > 0 && out[0].mergedRidges !== undefined) expect(out[0].mergedRidges).toBeGreaterThan(0);
  });
});
