/**
 * B4406 —— 「明堂水」识别准确性：**缺水形不算明堂水**，但短折线要能用方向补判横水
 *
 * 用户反馈：寻龙点穴/各元素识别准确性。本批盯的是"识别层把缺数据当结论"。
 *
 * 原写法：`shapeRes == null || shape === '横水' || shape === '环抱'`
 *   —— `detectWaterShape()` 要求 **≥5 点**，2 点直水返回 null，于是
 *   **"判不了形"被当成"明堂水"**；而 `mingtang_water` 会点亮 **5 条古籍条文**（各 +3，横跨 xue/water 两维），
 *   文案还写成「**近**水朝堂」（读起来像结论）。
 *
 * 现：①只有真的「横水/环抱」才产 token；②2–4 点短折线用 **线段方向** 补判横水（走向与朝向 60–120° 垂直、跨度 ≥100m）；
 * ③判不出来时**不产 token**，只留一条诚实说明（"水形未能判定"）。
 *
 * 判据：
 *  ① `classifyShortWaterPath`：东西向水 + 朝南 ⇒ 横水；南北向水 + 朝南 ⇒ null；跨度 <100m ⇒ null；≥5 点 ⇒ null（交给 detectWaterShape）；
 *  ② 明堂水：横水/环抱产 token；**对角短水（判不出形）不产 token 且留说明**（这是本次准确性修复的核心）；
 *  ③ 反证：真·环抱水仍产 token（不许把识别一起关掉）。
 */
import { describe, it, expect } from 'vitest';
import {
  convertOsmWaterToFeatures, classifyShortWaterPath,
} from '../../src/engine/fengshui/yin/osm_water_features.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const XUE: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos((40 * Math.PI) / 180);
const off = (n: number, e: number): [number, number] => [40.0 + n / 110540, 116.0 + e / kLng];

function makeDem(): DEMGrid {
  const W = 120, H = 120, RES = 10;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) data[r * W + c] = 100 + (W / 2 - c) * 0.5;
  return { width: W, height: H, data, bbox, resolution: RES };
}

describe('B4406 明堂水识别准确性', () => {
  it('① 短折线补判：横向=横水，纵向/过短/长折线=null', () => {
    const ew: [number, number][] = [off(-800, -400), off(-800, 400)];      // 穴前 800m 东西向
    const ns: [number, number][] = [off(-400, 0), off(-1200, 0)];          // 穴前南北向（顺朝向）
    const short: [number, number][] = [off(-800, -20), off(-800, 20)];     // 跨度 40m
    const long5: [number, number][] = [off(-800, -400), off(-800, -200), off(-800, 0), off(-800, 200), off(-800, 400)];
    expect(classifyShortWaterPath(ew, 180)).toBe('横水');
    expect(classifyShortWaterPath(ns, 180)).toBeNull();
    expect(classifyShortWaterPath(short, 180)).toBeNull();
    expect(classifyShortWaterPath(long5, 180)).toBeNull();   // ≥5 点交给 detectWaterShape
  });

  it('② 对角短水（判不出形）⇒ **不产** mingtang_water，但留"水形未能判定"说明', () => {
    const dem = makeDem();
    // 斜向 45°（Δn=-600m、Δe=+600m ⇒ 走向 135°，与朝向 180° 差 45° ⇒ 既非横水也非直冲）
    const diag: [number, number][] = [off(-700, -300), off(-1300, 300)];
    const r = convertOsmWaterToFeatures(
      [{ name: '斜水', type: 'stream', distance: 760, coordinates: diag }],
      XUE, 180, dem,
    );
    expect(r.tokens, `判不出形不应产 mingtang_water，实际 ${r.tokens.join(',')}`).not.toContain('mingtang_water');
    expect(r.notes.join('｜')).toContain('水形未能判定');
  });

  it('③ 横向短水 ⇒ 产 mingtang_water（准确性修复不许把识别关掉）', () => {
    const dem = makeDem();
    const ew: [number, number][] = [off(-800, -400), off(-800, 400)];
    const r = convertOsmWaterToFeatures(
      [{ name: '朝水', type: 'river', distance: 800, coordinates: ew }],
      XUE, 180, dem,
    );
    expect(r.tokens, `横向水应为横水→mingtang_water，实际 ${r.tokens.join(',')}`).toContain('mingtang_water');
    expect(r.notes.join('｜')).toContain('横水朝堂');
  });
  it('④ 可见性：「水形未能判定」与「明堂水」必须随 recommendations 出（原 notes 无消费者）', () => {
    const src = require('node:fs').readFileSync('src/engine/fengshui/yin/index.ts', 'utf8') as string;
    // 收集器 + 过滤条件 + 进 recommendations 三处都要在
    expect(src).toContain('const osmWaterShapeNotes: string[] = [];');
    expect(src).toMatch(/水形未能判定\|明堂水/);
    expect(src).toContain('for (const n of osmWaterShapeNotes.slice(0, 4)) recommendations.push(n);');
    // 反证：不许只收集不输出（只为"看起来修了"）
    expect(src.indexOf('osmWaterShapeNotes.slice(0, 4)')).toBeGreaterThan(src.indexOf('const osmWaterShapeNotes'));
  });
});
