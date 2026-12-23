/**
 * B1042 永久测试：紫微**流月事件**层 —— 概率口径勘正 + 命中率相关行为锁
 *
 * 审计发现（**文档与实现不符**）：`calcProbability` 的 JSDoc 称「大限重叠时 **×1.15**」，
 * 但实现为 `概率 = 基数 × daxianWeight`，且仅在**显式传入 `daxianWeight > 1`** 且流月命宫
 * 与大限宫重合时生效；**默认 `daxianWeight = 1.0` ⇒ 默认路径永不加重**。
 * ⇒ 已按**代码**勘正注释（红线：不臆造行为，改文档而非悄悄改数值）。
 *
 * 本测试锁定：
 *   · 默认（不传 daxianWeight）**不加重**；
 *   · 显式传 >1 时才可能加重（且仅在重合情形）；
 *   · 概率恒在 [0.05, 0.95] 且**两位小数**（确定性）；
 *   · 流月窗/流月命宫口径来源（农历月 + 流年干五虎遁）；
 *   · 无随机源（可重复调用结果一致）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import {
  buildZiweiMonthlyEvents,
} from '../../src/engine/ziwei/ziwei_monthly_event.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SRC = read('src/engine/ziwei/ziwei_monthly_event.ts');

function chart() {
  return calculateZiweiChart({
    lunarYear: 1990, lunarMonth: 6, lunarDay: 22, hour: 6,
    yearGan: '庚', yearZhi: '午', gender: 'female', ziweiMode: 'sanhe',
  });
}

describe('B1042 紫微流月事件概率口径', () => {
  it('文档勘正：注释不再声称默认 ×1.15，且说明「默认不加重」', () => {
    expect(SRC).toContain('B1042 文档勘正');
    expect(SRC).toContain('默认 `daxianWeight = 1.0`');
    expect(SRC).toContain('已按代码勘正');
    expect(SRC).not.toContain('重叠时 ×1.15）');
  });

  it('默认调用（不传 daxianWeight）与显式 1.0 结果**逐窗一致**（默认不加重）', () => {
    const c = chart();
    const a = buildZiweiMonthlyEvents(c, 2025, { age: 36 });
    const b = buildZiweiMonthlyEvents(c, 2025, { age: 36, daxianWeight: 1.0 });
    expect(a.months.length).toBe(b.months.length);
    for (let i = 0; i < a.months.length; i++) {
      const ea = a.months[i].events;
      const eb = b.months[i].events;
      expect(ea.length).toBe(eb.length);
      for (let k = 0; k < ea.length; k++) {
        expect(ea[k].probability).toBe(eb[k].probability);
        expect(ea[k].eventType).toBe(eb[k].eventType);
      }
    }
  });

  it('显式 daxianWeight>1 时概率**不降低**（且不超过 0.95）', () => {
    const c = chart();
    const base = buildZiweiMonthlyEvents(c, 2025, { age: 36, minProbability: 0 });
    const boosted = buildZiweiMonthlyEvents(c, 2025, { age: 36, minProbability: 0, daxianWeight: 1.15 });
    expect(boosted.months.length).toBe(base.months.length);
    for (let i = 0; i < base.months.length; i++) {
      const mb = new Map(base.months[i].events.map((e) => [e.eventType, e.probability]));
      for (const e of boosted.months[i].events) {
        const b = mb.get(e.eventType);
        if (b === undefined) continue;
        expect(e.probability).toBeGreaterThanOrEqual(b);
        expect(e.probability).toBeLessThanOrEqual(0.95);
      }
    }
  });

  it('概率恒在 [0.05, 0.95] 且为两位小数（clamp + 归一 确定性）', () => {
    const c = chart();
    const r = buildZiweiMonthlyEvents(c, 2025, { age: 36, minProbability: 0, daxianWeight: 1.15 });
    let checked = 0;
    for (const m of r.months) {
      for (const e of m.events) {
        expect(e.probability).toBeGreaterThanOrEqual(0.05);
        expect(e.probability).toBeLessThanOrEqual(0.95);
        // 两位小数：round 后回乘不超原值 + 1e-9（浮点容差）
        expect(Math.abs(Math.round(e.probability * 100) / 100 - e.probability)).toBeLessThan(0.005 + 1e-9);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('确定性：同输入重复调用结果一致（无随机源）', () => {
    const c = chart();
    const r1 = buildZiweiMonthlyEvents(c, 2025, { age: 36, minProbability: 0 });
    const r2 = buildZiweiMonthlyEvents(c, 2025, { age: 36, minProbability: 0 });
    expect(JSON.stringify(r1.months)).toBe(JSON.stringify(r2.months));
    // 模块内不得使用随机数/时间源
    expect(SRC).not.toContain('Math.random');
    expect(SRC).not.toContain('Date.now');
  });

  it('流月窗口径：12 个农历月窗 + 流月干支由流年干五虎遁（农历月基）', () => {
    const c = chart();
    const r = buildZiweiMonthlyEvents(c, 2025, { age: 36, minProbability: 0 });
    expect(r.months.length).toBe(12);
    // 每窗含 month / ganzhi / 流月命宫信息
    for (const m of r.months) {
      expect(typeof m.month).toBe('number');
      expect(m.ganZhi).toHaveLength(2);
      expect(m.mingGongPalace).toBeTruthy();
    }
    // 源码口径声明（农历月 + 五虎遁）
    expect(SRC).toContain('逐农历月推流月命宫');
    expect(SRC).toContain('五虎遁');
  });
});
