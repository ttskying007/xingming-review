/**
 * B4022 — 平洋龙法两项接线：`detectFlatlandMound` / `detectFlatlandPitfalls` 从 `@unwired` 进报告
 *
 * ① 「平中一突为穴星」（《葬书》「高一寸为山」）② 平洋忌避（水流直冲等，对**当前穴点**算）。
 * 口径：**advisory-only 不计分**（30m DEM 在平原上 1m 微起伏接近噪声）；`demResolved` 标注精度是否够。
 *
 * 本批之后 `@unwired` **归零** —— 5 个口诀级检测器全部处置完毕（接线 4 / 删除 1）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { detectFlatlandMound, detectFlatlandPitfalls } from '../../src/engine/fengshui/yin/dragon_vein';
import { FlatlandMoundNote, FlatlandPitfallsNote } from '../../src/components/panels/yin/FlatlandNotes';
import type { WaterFeature } from '../../src/engine/fengshui/types';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const DV = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf8');
const UI = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

/** 平原 DEM：整体 50m 基准，中心 ±200m 有一处高 3m 的土墩 */
function makeDem(withMound = true) {
  const W = 48, H = 48, RES = 30;
  const lat0 = 36.75, lng0 = 117.10;
  const dLat = RES / 111320;
  const dLng = RES / (111320 * Math.cos((lat0 * Math.PI) / 180));
  const data: number[] = new Array(W * H).fill(50);
  if (withMound) {
    for (let r = 18; r <= 30; r += 1) {
      for (let c = 18; c <= 30; c += 1) {
        const dr = Math.abs(r - 24), dc = Math.abs(c - 24);
        if (dr <= 5 && dc <= 5) data[r * W + c] = 50 + Math.max(0, 3.2 - (dr + dc) * 0.25);
      }
    }
  }
  const bbox: [number, number, number, number] = [
    lng0 - (W / 2) * dLng, lat0 - (H / 2) * dLat,
    lng0 + (W / 2) * dLng, lat0 + (H / 2) * dLat,
  ];
  return { width: W, height: H, resolution: RES, bbox, data } as never;
}

describe('B4022 平洋龙法两项接线', () => {
  it('锁1（行为）：平原中心有 3m 土墩 ⇒ 检出「平中一突」候选，且在中心附近', () => {
    const dem = makeDem(true);
    const out = detectFlatlandMound(dem);
    expect(out.length).toBeGreaterThanOrEqual(1);
    const top = out[0];
    expect(top.prominence).toBeGreaterThanOrEqual(1);
    // 36.75/117.10 附近（48×48、30m ⇒ 约 ±0.7km）
    expect(Math.abs(top.position[0] - 36.75)).toBeLessThan(0.01);
    expect(Math.abs(top.position[1] - 117.10)).toBeLessThan(0.02);
  });

  it('锁2（反证）：纯平 DEM（无土墩）⇒ 零候选（不凭空造穴星）', () => {
    expect(detectFlatlandMound(makeDem(false))).toEqual([]);
  });

  it('锁3（行为）：水系末段直冲穴点 ⇒ 忌避条目含 high 级', () => {
    const dem = makeDem(false);
    const lat0 = 36.75, lng0 = 117.10;
    // 从西侧 300m 处向东流到穴点附近
    const w: WaterFeature = {
      direction: '西', distance: 300, flowType: '横水', source: 'osm', kind: 'river',
      path: [[lat0, lng0 - 0.0028], [lat0, lng0 - 0.0018], [lat0, lng0 - 0.0008], [lat0, lng0 - 0.0004]],
    };
    const out = detectFlatlandPitfalls(dem, [w] as never, [lat0, lng0]);
    expect(out.length).toBeGreaterThanOrEqual(1);
    expect(out.some((p) => p.severity === 'high')).toBe(true);
  });

  it('锁4（接线）：两项写入 details，计算块在 details 之前，带 demResolved 与“不计分”口径', () => {
    expect(SRC).toContain('detectFlatlandMound');
    expect(SRC).toContain('detectFlatlandPitfalls');
    expect(SRC).toContain('flatlandMound,');
    expect(SRC).toContain('flatlandPitfalls,');
    const iCalc = SRC.indexOf('const flatlandMound:');
    const iPit = SRC.indexOf('const flatlandPitfalls:');
    const iDetails = SRC.indexOf('const details: Record<string, unknown> = {');
    expect(iCalc).toBeGreaterThan(0);
    expect(iPit).toBeGreaterThan(iCalc);
    expect(iDetails).toBeGreaterThan(iPit);
    expect(SRC).toContain('demResolved');
    expect(SRC).toContain('仅注记，不计分');
    // 诚实化：山龙地块不许写“平原检出”（B4022 实测抓到 —— 两块实测地块都是 mountain）
    expect(SRC).toContain("terrainType === 'flat'");
    expect(SRC).toContain('本穴为山龙，平洋判据仅作旁证');
  });

  it('锁5（@unwired 归零）：源码里不再有未接线标记', () => {
    expect(DV).not.toContain('@unwired');
    expect(DV).toContain('B4022：已接线');
  });

  it('锁6（真渲染）：两项注记的四种状态', () => {
    const mound = renderToStaticMarkup(React.createElement(FlatlandMoundNote, {
      fm: { count: 4, points: [{ prominence: 3.2 }], demResolved: true },
    }));
    expect(mound).toContain('平中一突');
    expect(mound).toContain('4');
    expect(mound).toContain('3.2m');
    expect(mound).toContain('仅注记不计分');

    // DEM 精度不够时文字要变灰（读者能看出可信度不同）
    const weak = renderToStaticMarkup(React.createElement(FlatlandMoundNote, { fm: { count: 2, demResolved: false } }));
    expect(weak).toContain('text-slate-500');

    const pit = renderToStaticMarkup(React.createElement(FlatlandPitfallsNote, {
      fp: { count: 2, items: [{ type: '水流直冲', severity: 'high' }, { type: '低洼', severity: 'low' }] },
    }));
    expect(pit).toContain('平洋忌避');
    expect(pit).toContain('水流直冲');
    expect(pit).toContain('⚠');
    expect(pit).toContain('宜实地核验');

    const none = renderToStaticMarkup(React.createElement(FlatlandPitfallsNote, { fp: { count: 0, note: '未见水流直冲等平洋忌避形态' } }));
    expect(none).toContain('未见');

    expect(renderToStaticMarkup(React.createElement(FlatlandMoundNote, { fm: null }))).toBe('');
    expect(renderToStaticMarkup(React.createElement(FlatlandPitfallsNote, { fp: {} }))).toBe('');
  });

  it('锁7（面板接线）', () => {
    expect(UI).toContain("import { FlatlandMoundNote, FlatlandPitfallsNote } from './FlatlandNotes'");
    expect(UI).toContain('<FlatlandMoundNote fm={(mainResult?.details as any)?.flatlandMound} />');
    expect(UI).toContain('<FlatlandPitfallsNote fp={(mainResult?.details as any)?.flatlandPitfalls} />');
  });
});
