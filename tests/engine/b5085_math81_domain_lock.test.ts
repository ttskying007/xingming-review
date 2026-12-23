/**
 * B5085 —— 81 数理表：**越界 / 非整数输入反而拿到最好的数理**
 *
 * 现场（2026-11-25 读 `src/engine/name/math81.ts`）：
 * ```ts
 * export function getMath81Entry(num: number): Math81Entry {
 *   if (num <= 0) return MATH_81[0];      // ← MATH_81[0] = 「1 · 太极之数 · 大吉」
 *   const idx = num > 81 ? (num % 81) || 81 : num;
 *   return MATH_81[idx - 1];              // ← 非整数/NaN ⇒ undefined（类型在撒谎）
 * }
 * ```
 * 两个问题：
 * 1. **越界输入给「大吉」** —— `0`/`-5` 拿到整张表里最好的数理（B3921「越界输入反而占便宜」同族）；
 * 2. **非整数 / `NaN` 返回 `undefined`**，而签名写的是 `Math81Entry` —— 调用方读 `entry.luck` 会崩。
 *
 * 处置：**输入非法 ⇒ 响亮失败**（`throw` 带可读消息），不降级成任何吉凶结论。
 * 本支**当前不可达** —— 唯一生产者 `toMathNumber()` 已归一化到 1–81 整数（本锁锁4 证明）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';
import { getMath81Entry, MATH_81 } from '../../src/engine/name/math81.ts';

describe('B5085 81 数理：非法输入不许给吉凶结论', () => {
  it('锁1：0 / 负数 / 非整数 / NaN 一律 **throw**（不是返回「太极之数·大吉」）', () => {
    for (const bad of [0, -1, -81, 1.5, 5.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => getMath81Entry(bad), `输入 ${bad} 应抛错`).toThrow(/数理输入非法/);
    }
    // 反证：合法整数不抛
    expect(() => getMath81Entry(1)).not.toThrow();
  });

  it('锁2：合法域 1–81 全部能解析（数理表完整）', () => {
    for (let n = 1; n <= 81; n += 1) {
      const e = getMath81Entry(n);
      expect(e, `缺 ${n}`).toBeTruthy();
      expect(e.number).toBe(n);
    }
    expect(MATH_81.length).toBe(81);
  });

  it('锁3：>81 按模 81 归一（81→81、82→1、162→81、200→38）', () => {
    expect(getMath81Entry(81).number).toBe(81);
    expect(getMath81Entry(82).number).toBe(1);
    expect(getMath81Entry(162).number).toBe(81);
    expect(getMath81Entry(200).number).toBe(38);
    // 全整数域都不抛（含 1..400 大范围）
    for (let n = 1; n <= 400; n += 1) expect(() => getMath81Entry(n)).not.toThrow();
  });

  it('锁4：**唯一生产者 `toMathNumber` 的定义域** = 1–81 整数（所以 throw 支当前不可达）', () => {
    // 直接对 `toMathNumber` 的实现做范围复算（它是内部函数，不导出）：
    //   strokes<=0 → 1｜1..81 → strokes｜>81 → strokes%81（0 时取 81）
    const toMathNumber = (strokes: number): number => {
      if (strokes <= 0) return 1;
      if (strokes <= 81) return strokes;
      return strokes % 81 === 0 ? 81 : strokes % 81;
    };
    // 合法笔画（1..400 整数）必须全部落在 1..81
    for (let s = 1; s <= 400; s += 1) {
      const m = toMathNumber(s);
      expect(Number.isInteger(m)).toBe(true);
      expect(m).toBeGreaterThanOrEqual(1);
      expect(m).toBeLessThanOrEqual(81);
    }
    // 源码/dist 侧确认：`toMathNumber` 只在 `buildGeResult` 里被调，且喂给 getMath81Entry
    const src = fs.readFileSync('src/engine/name/name_analysis_engine.ts', 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain('const mathNum = toMathNumber(strokes);');
    expect(src).toContain('getMath81Entry(mathNum)');
  });

  it('锁5（反证）：旧的 `return MATH_81[0]` 兜底已消失（不许改回去）', () => {
    // B4260：**先剥注释** —— 本批自己的说明文字里就引用了旧写法
    const code = stripComments(fs.readFileSync('src/engine/name/math81.ts', 'utf8'));
    expect(code).not.toContain('return MATH_81[0]');
    expect(code).toContain('数理输入非法');
  });
});
