/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B1227 锁：OSM 真实水体→来去水主干/水法形态 token 接线
 *
 * 根因（用户 2026-09-28 反馈）：玉带水/割脚水/明堂水/水缠玄武/直水冲克等
 * 「识别不到」——来去水主干只吃 DEM 汇水推演虚拟水，OSM 真实水体未注入。
 * 实证（服务端 Overpass 代理，明长陵 3km）：12 条真实水系 + 30 条道路可用，
 * 数据层无恙，断链在接线层。
 *
 * 红线：来/去判定只用水往低处流的 DEM 高程口径（可辩护），不臆造流向。
 */
import { describe, it, expect } from 'vitest';
import { convertOsmWaterToFeatures, mergeWaterFeatures, mountainOf } from '../../src/engine/fengshui/yin/osm_water_features.ts';
import { TWENTY_FOUR_MOUNTAINS } from '../../src/engine/constants.ts';

const XUE: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos(40 * Math.PI / 180);
/** 穴位偏移（米→经纬度） */
const off = (n: number, e: number): [number, number] => [40.0 + n / 110540, 116.0 + e / kLng];

/** 合成 DEM：西高东低（东西向河道自西向东流，10m/格） */
function makeDem(): import('../../src/engine/fengshui/yin/terrain.ts').DEMGrid {
  const W = 120, H = 120, RES = 10;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      data[r * W + c] = 100 + (W / 2 - c) * 0.5; // 西（c 小）高东低 → 流向东
    }
  }
  return { width: W, height: H, data, bbox, resolution: RES };
}

describe('B1227 OSM 真实水体接线', () => {
  it('24 山映射单源（对齐 terrain.degreeToMountain）：0°=子、90°=卯、180°=午、270°=酉', () => {
    expect(mountainOf(0)).toBe('子');
    expect(mountainOf(90)).toBe('卯');
    expect(mountainOf(180)).toBe('午');
    expect(mountainOf(270)).toBe('酉');
    expect(mountainOf(340)).toBe('壬'); // 壬山起点 337.5°
  });

  it('来去水高程口径：河道自高向低流，上游端近穴=来水', () => {
    const dem = makeDem();
    // 东西向河道，穴在河北岸；河道西端（上游）离穴更近 → 来水
    const path: [number, number][] = [];
    for (let e = -1500; e <= 2500; e += 50) path.push(off(-300, e)); // 穴南 300m 东西向，西端（上游）更近穴
    const res = convertOsmWaterToFeatures(
      [{ name: '测河', type: 'river', distance: 300, coordinates: path }],
      XUE, 180, dem,
    );
    expect(res.features.length, '应产出 WaterFeature').toBe(1);
    const f = res.features[0];
    expect(f.flowType, `上游端（西）近穴应为来水，实际${f.flowType}`).toBe('来水');
    expect(f.distance).toBeGreaterThan(250);
    expect(f.distance).toBeLessThan(350);
    expect(f.direction).toBe('午'); // 正南
  });

  it('环抱（玉带）→ water_embrace + water_curved_incoming；反弓 → reverse_bow_water', () => {
    const dem = makeDem();
    // 穴南半圆环抱（中段距穴 300m，端点距穴 1000m）
    const embrace: [number, number][] = [];
    for (let a = -60; a <= 60; a += 5) {
      const rad = (a * Math.PI) / 180;
      embrace.push(off(1000 - 700 * Math.cos(rad), -600 + Math.abs(a) * 18 * Math.sign(a || 1) * 0 + 0));
    }
    // 简化构造：东西向直线端点 1000m，中段弯向穴至 300m（圆弧）
    const arc: [number, number][] = [];
    for (let a = -70; a <= 70; a += 5) {
      const rad = (a * Math.PI) / 180;
      // 端点在穴南约 1000m，中段（a=0）在穴南 300m
      arc.push([40.0 - (1000 - 700 * Math.cos(rad)) / 110540, 116.0 + (600 * Math.sin(rad) / 1.4) / kLng]);
    }
    const r1 = convertOsmWaterToFeatures([{ name: '玉带', type: 'river', distance: 300, coordinates: arc }], XUE, 180, dem);
    expect(r1.tokens, `环抱应产出玉带组合 token，实际 ${r1.tokens.join(',')}`).toContain('water_embrace');
    expect(r1.tokens).toContain('water_curved_incoming');

    // 反弓：中段远离穴位
    const backbow: [number, number][] = [];
    for (let a = -70; a <= 70; a += 5) {
      const rad = (a * Math.PI) / 180;
      backbow.push([40.0 - (300 + 700 * Math.cos(rad) ** 2 / 1) / 110540, 116.0 + (600 * Math.sin(rad) / 1.4) / kLng]);
    }
    const r2 = convertOsmWaterToFeatures([{ name: '反弓', type: 'river', distance: 300, coordinates: backbow }], XUE, 180, dem);
    expect(r2.tokens, `反弓应产出 reverse_bow_water，实际 ${r2.tokens.join(',')}`).toContain('reverse_bow_water');
    void embrace;
  });

  it('割脚水：水缘<50m 且水面高于穴场≥3m → foot_cutting_water；明堂水 → mingtang_water', () => {
    const dem = makeDem();
    // 穴区（row 58-61 含穴 row60）压低至 95m；水线带（row 62-65，水缘 row≈63）抬升至 105m
    // → 水面高于穴场 10m ≥3m 满足割脚高程口径
    for (let r = 58; r <= 61; r++) for (let c = 54; c <= 66; c++) dem.data[r * dem.width + c] = 95;
    for (let r = 62; r <= 65; r++) for (let c = 40; c <= 80; c++) dem.data[r * dem.width + c] = 105;
    // 水缘距穴 30m（穴南 30m 东西向直线水）
    const cutting: [number, number][] = [off(-30, -500), off(-30, 500)];
    const r1 = convertOsmWaterToFeatures([{ name: '割脚', type: 'ditch', distance: 30, coordinates: cutting }], XUE, 180, dem);
    expect(r1.tokens, `割脚应产出 foot_cutting_water，实际 ${r1.tokens.join(',')}`).toContain('foot_cutting_water');

    // 明堂水：穴前（南）800m 横水（<5 点折线不判 shape，走 mingtang 兜底分支）
    const hall: [number, number][] = [off(-800, -400), off(-800, 400)];
    const r2 = convertOsmWaterToFeatures([{ name: '朝水', type: 'river', distance: 800, coordinates: hall }], XUE, 180, dem);
    expect(r2.tokens, `明堂水应产出 mingtang_water，实际 ${r2.tokens.join(',')}`).toContain('mingtang_water');
  });

  it('水缠玄武：近水位于坐山侧（朝南 180 时坐山 0=北）→ water_wrapping', () => {
    const dem = makeDem();
    // 穴北 300m 东西向水（朝南时坐山在北 → 玄武侧）
    const wrap: [number, number][] = [off(300, -500), off(300, 500)];
    const r = convertOsmWaterToFeatures([{ name: '缠水', type: 'river', distance: 300, coordinates: wrap }], XUE, 180, dem);
    expect(r.tokens, `水缠玄武应产出 water_wrapping，实际 ${r.tokens.join(',')}`).toContain('water_wrapping');
  });

  it('mergeWaterFeatures：OSM 优先，同山近距 DEM 水去重，异山 DEM 水保留', () => {
    const osm: import('../../src/engine/fengshui/types.ts').WaterFeature[] = [
      { direction: '午', distance: 300, flowType: '来水', path: [off(-300, 0), off(-300, 100)] },
    ];
    const demDup: import('../../src/engine/fengshui/types.ts').WaterFeature[] = [
      { direction: '午', distance: 320, flowType: '来水', path: [off(-320, 0), off(-320, 100)] },
      { direction: '卯', distance: 500, flowType: '去水', path: [off(0, 500), off(0, 600)] },
    ];
    const merged = mergeWaterFeatures(osm, demDup, XUE);
    expect(merged.length, `同山近距应去重保留异山，实际 ${merged.length}`).toBe(2);
    expect(merged.some(m => m.direction === '卯')).toBe(true);
  });
});
