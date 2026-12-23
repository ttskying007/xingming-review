/**
 * B4425 —— 硬否决只有结论、**没有量**，无法判断判据是否过严
 *
 * 现场（武夷山，2km）：`明堂 area 900㎡ / openness 0 / outer 0` ⇒ 四面受阻，判「明堂不纳气」**成立**；
 * 但报告与面板里只有 `reasons: ["明堂不纳气"]` 四个字 —— 用户与专家都看不出"逼仄到什么程度"，
 * 也就无法裁定 AGENTS 长期挂账的"明堂不纳气是否过严"。
 *
 * 处置：`collectVetoHits()` 给每条否决附 `detail`（**实测值 + 判据阈值**），
 * 随 `veto.details` 透出、写进 `recommendations`、面板在结论下渲染。
 * **判据本身不动**（阈值仍待语料/专家裁定）。
 *
 * 判据：
 *  ① 五类否决各造样本 ⇒ `details` 每条都有 `reason` 与含数字的 `detail`；
 *  ② **反证**：不否决的点 ⇒ 没有 `veto`（不许凭空产生 details）；
 *  ③ 结论与细节一一对应（`reasons` 与 `details[].reason` 同序同集）；
 *  ④ 展示链齐：`recommendations` 拼接 details、面板有 `yin_veto_detail` 渲染位。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { selectBestXuePoints } from '../../src/engine/fengshui/yin/point_selection';

const mk = (features: Record<string, unknown>, atPoint: Record<string, unknown> = {}) => ({
  coordinates: [34.38, 109.25] as [number, number],
  score: 70,
  scores: { dragon: 80, sand: 50, water: 50, xue: 50, facing: 50 },
  features,
  pitfalls: [],
  notes: '',
  ...atPoint,
} as never);

/** 五类否决样本（按真实判据构造；`waterShapes`/`shaDetected` 在**点级**） */
const CASES: Array<[string, Record<string, unknown>, Record<string, unknown>?]> = [
  ['水反弓', {}, { waterShapes: [{ shape: '反弓', scoreAdjustment: -35, details: { avgDist: 220 } }] }],
  ['路反弓', {}, { shaDetected: [{ type: 'fanbo', distance: 60 }] }],
  ['白虎开口', { fourSymbols: { baihu: { score: 10, height: 0, distance: 0, sectorMaxRiseM: 12 } } }],
  ['玄武低陷', { fourSymbols: { xuanwu: { score: 12, height: -8 } } }],
  ['明堂不纳气', { mingTang: { area: 900, openness: 0, innerArea: 900, outerArea: 0 } }],
];

describe('B4425 硬否决带实测依据', () => {
  it('① 五类否决都带 detail，且 detail 含数字与阈值说明', () => {
    for (const [reason, features, atPoint] of CASES) {
      const out = selectBestXuePoints([mk(features, atPoint)], 5, 'hard') as any[];
      const veto = out[0]?.veto;
      expect(veto?.vetoed, reason).toBe(true);
      expect(veto.reasons, reason).toContain(reason);
      const detail = (veto.details ?? []).find((d: any) => d.reason === reason);
      expect(detail, `${reason} 缺 detail`).toBeTruthy();
      expect(detail.detail, `${reason} detail 无数字`).toMatch(/\d/);
      expect(detail.detail).toMatch(/阈值|需 ≥|阈值 </);
    }
  });

  it('② 反证：不否决的点没有 veto（不许凭空产生 details）', () => {
    const out = selectBestXuePoints([mk({}, { waterShapes: [{ shape: '横水', scoreAdjustment: 5, details: { avgDist: 220 } }] })], 5, 'hard') as any[];
    expect(out[0].veto).toBeUndefined();
  });

  it('③ reasons 与 details[].reason 同序同集', () => {
    const two = mk({}, {
      waterShapes: [{ shape: '反弓', scoreAdjustment: -35, details: { avgDist: 220 } }],
      shaDetected: [{ type: 'fanbo', distance: 60 }],
    });
    const out = selectBestXuePoints([two], 5, 'hard') as any[];
    const veto = out[0].veto;
    expect(veto.details.map((d: any) => d.reason)).toEqual(veto.reasons);
  });

  it('④ 展示链齐：recommendations 拼接 details，面板渲染 yin_veto_detail', () => {
    const idx = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(idx).toContain('topPoint.veto.details');
    expect(idx).toContain('实测：');
    const panel = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(panel).toContain('yin_veto_detail');
    expect(panel).toContain('veto.details');
  });
});
