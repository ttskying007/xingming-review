/**
 * B3974 — 邵子卦数兜「坤×坤 = 808」、连山序转换兜「先天兑」
 *
 * ```ts
 * export function getShaoziGuaShu(upper, lower) {
 *   const inner = XIANTIAN_BAGUA_INDEX[lower] ?? 8;   // 未知卦 ⇒ 坤
 *   const outer = XIANTIAN_BAGUA_INDEX[upper] ?? 8;
 *   return inner * 100 + outer;                       // ⇒ 808（一个完全合法的卦数）
 * }
 * const upperXiantianIdx = LIANSHAN_TO_XIANTIAN_IDX[upperNum] ?? 7;   // 越界 ⇒ 先天兑
 * ```
 * 808 会直接进人命数（卦数位权 = 百位/个位），而「先天兑」会让变卦从错误的爻线起算。
 * 另：表首项是 `-1`（中宫不参与），旧写法 `?? 7` 掩不住 -1，下一行 `XIANTIAN_TRIGRAM_LINES[-1]` 会崩。
 *
 * 处置：两处都改为显式报错（卦数不可算 / 卦序无对应先天卦），并把错误文案写成可定位的输入。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getShaoziGuaShu, calculateRenmingShu } from '../../src/engine/shaozi/shaozi_engine';

const SRC = fs.readFileSync('src/engine/shaozi/shaozi_engine.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3974 邵子卦数兜底', () => {
  it('锁1：源码不再兜 坤(8)/先天兑(7)', () => {
    const c = code(SRC);
    expect(c.includes('XIANTIAN_BAGUA_INDEX[lowerTrigram] ?? 8')).toBe(false);
    expect(c.includes('XIANTIAN_BAGUA_INDEX[upperTrigram] ?? 8')).toBe(false);
    expect(c.includes('LIANSHAN_TO_XIANTIAN_IDX[upperNum] ?? 7')).toBe(false);
    expect(c.includes('LIANSHAN_TO_XIANTIAN_IDX[lowerNum] ?? 7')).toBe(false);
  });

  it('锁2（行为）：未知卦名 ⇒ 显式报错（不再得到 808）', () => {
    expect(() => getShaoziGuaShu('X', 'Y')).toThrow(/邵子卦数计算失败/);
    expect(() => getShaoziGuaShu('乾', 'X')).toThrow(/邵子卦数计算失败/);
    // 反证：文末公式口径不变（乾=101 震=404 离=303 临=208 萃=802）
    expect(getShaoziGuaShu('乾', '乾')).toBe(101);
    expect(getShaoziGuaShu('震', '震')).toBe(404);
    expect(getShaoziGuaShu('离', '离')).toBe(303);
    expect(getShaoziGuaShu('坤', '兑')).toBe(208);
    expect(getShaoziGuaShu('兑', '坤')).toBe(802);
  });

  it('锁3（行为反证）：书例 B 人命数仍 9544（卦数链未被改动）', () => {
    expect(calculateRenmingShu(6, 14, 6)).toBe(9544);
  });
});
