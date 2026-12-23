/**
 * B4276 —— `generateLifeCandles` 把 LLM JSON **原样映射**进图表（零校验）
 *
 * 现场（`批命/services/geminiService.ts`）：`rawData.forEach(...)` 里
 *   `open/close/high/low` 直接取自 `item`，`volatility = |high − low|`。
 * `responseSchema` 只是"请求约束"——模型仍可能给出缺字段/`NaN`/字符串/`high < close`/越界分数，
 * 这些会直接进 candles：图表拿到 `undefined`、影线画反、纵轴被 100 以上的值拉爆。
 *
 * 处置：新增纯函数 `批命/utils/candle_normalize.ts`（类型转换 → clamp 0–100 → 几何自洽），
 * 并回报 `dropped / clamped / geometryFixed` 三个计数（`console.warn` 打点，不静默）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { normalizeCandles } from '../../批命/utils/candle_normalize.ts';

const SERVICE = fs.readFileSync('批命/services/geminiService.ts', 'utf8');

describe('B4276 蜡烛数据归一化', () => {
  it('① 合法输入原样通过（不改值、不记修正）', () => {
    const r = normalizeCandles([{ age: '30', open: 40, close: 60, high: 65, low: 35, title: 't', description: 'd' }]);
    expect(r.candles).toHaveLength(1);
    expect(r.candles[0]).toMatchObject({ age: '30', open: 40, close: 60, high: 65, low: 35 });
    expect([r.dropped, r.clamped, r.geometryFixed]).toEqual([0, 0, 0]);
  });

  it('② 缺字段 / NaN / 空字符串 ⇒ 丢弃并计数', () => {
    const r = normalizeCandles([
      { age: '30', open: 40, close: 60, high: 65 },                       // 缺 low
      { age: '31', open: NaN, close: 60, high: 65, low: 35 },              // NaN
      { age: '', open: 1, close: 2, high: 3, low: 1 },                     // 空 age
      { age: '32', open: '40', close: '60', high: '65', low: '35' },       // 字符串数字 ⇒ 应通过
    ]);
    expect(r.dropped).toBe(3);
    expect(r.candles).toHaveLength(1);
    expect(r.candles[0].open).toBe(40);
  });

  it('③ 越界数值 ⇒ clamp 到 0–100 并计数', () => {
    const r = normalizeCandles([{ age: '30', open: -5, close: 150, high: 160, low: -20 }]);
    expect(r.candles[0]).toMatchObject({ open: 0, close: 100, high: 100, low: 0 });
    expect(r.clamped).toBe(4);
  });

  it('④ 几何倒挂 ⇒ high/low 被修正到包住 open/close 并计数', () => {
    const r = normalizeCandles([{ age: '30', open: 80, close: 20, high: 50, low: 40 }]);
    const c = r.candles[0];
    expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
    expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
    expect(c.geometryFixed).toBe(true);
    expect(r.geometryFixed).toBe(1);
  });

  it('⑤ 非数组输入 ⇒ 空结果（不抛错）', () => {
    for (const bad of [null, undefined, {}, 'x', 42]) {
      const r = normalizeCandles(bad as unknown);
      expect(r.candles).toEqual([]);
    }
  });

  it('⑥ 服务端已接线：使用 normalizeCandles 且修正计数会打点', () => {
    expect(SERVICE).toContain('normalizeCandles(rawData)');
    expect(SERVICE).toContain("console.warn('[life-candles] 归一化修正'");
    expect(SERVICE).toContain('normalized.candles.forEach');
  });
});
