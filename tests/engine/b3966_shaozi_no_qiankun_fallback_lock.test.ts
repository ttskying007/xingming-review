/**
 * B3966 — 邵子：农历月越界兜「乾」（按乾为天算人命数）+ 先天卦索引越界兜「坤」
 *
 * ```ts
 * function getMonthDayGua(lunarMonth) { return table[lunarMonth] ?? '乾'; }   // 月=0/13/NaN ⇒ 乾
 * // 调用方（calculateRenmingShu）：
 * const guaInfo = HEXAGRAM_LOOKUP[guaName];                                   // '乾' 不是六十四卦名
 * const guaShu = guaInfo ? … : getShaoziGuaShu('乾', '乾');                    // ⇒ 静默用乾为天卦数
 * const upperIdx = …; XIANTIAN_BAGUA_NAMES[upperIdx] ?? "坤"                   // NaN 天数 ⇒ 坤为地
 * ```
 * 两条链合起来：一张月份非法的盘会得到「乾为天卦数 + 坤为地先天卦」——数字合法、卦名合法，只是都不是这张盘的。
 *
 * 处置：月份越界 ⇒ 空串 → `calculateRenmingShu` **显式抛错**；六十四卦索引缺项也抛错；
 * 先天/变卦索引须为 0-7 的整数，否则抛错（不再兜坤）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateRenmingShu, calculateXiantianMingGua, calculateShaozi } from '../../src/engine/shaozi/shaozi_engine';

const SRC = fs.readFileSync('src/engine/shaozi/shaozi_engine.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3966 邵子乾坤兜底', () => {
  it('锁1：源码不再有乾/坤兜底', () => {
    const c = code(SRC);
    expect(c.includes("return table[lunarMonth] ?? '乾'")).toBe(false);
    expect(c.includes('XIANTIAN_BAGUA_NAMES[upperIdx] ?? "坤"')).toBe(false);
    expect(c.includes('XIANTIAN_BAGUA_NAMES[lowerIdx] ?? "坤"')).toBe(false);
    expect(c.includes('XIANTIAN_BAGUA_NAMES[newUpperIdx] ?? "坤"')).toBe(false);
    expect(c.includes('getShaoziGuaShu(\'乾\', \'乾\')')).toBe(false);
  });

  it('锁2（行为）：月份越界 ⇒ 人命数显式拒算（不再按乾为天算）', () => {
    for (const m of [0, 13, -1, NaN]) {
      expect(() => calculateRenmingShu(m, 14, 6), `lunarMonth=${String(m)}`).toThrow(/人命数计算失败/);
    }
    // 反证：合法月份仍出数（书例 B：六月十四 → 9544）
    expect(calculateRenmingShu(6, 14, 6)).toBe(9544);
  });

  it('锁3（行为）：天数非有限数 ⇒ 先天命卦显式拒算（不再起坤为地）', () => {
    expect(() => calculateXiantianMingGua(NaN, 30, '甲', 'male', 1984)).toThrow(/先天命卦计算失败/);
    // 反证：合法输入仍出卦
    const g = calculateXiantianMingGua(25, 30, '甲', 'male', 1984);
    expect(['乾', '兑', '离', '震', '巽', '坎', '艮', '坤']).toContain(g.upper);
    expect(['乾', '兑', '离', '震', '巽', '坎', '艮', '坤']).toContain(g.lower);
  });

  it('锁4（反证）：正常生辰仍能完整排盘（三命数有值）', () => {
    const r = calculateShaozi({
      yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申',
      dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳',
      birthHour: 10, birthMinute: 30, birthYear: 1990, lunarMonth: 6, lunarDay: 20,
    } as never);
    expect(r.sanMingShu.renmingShu).toBeGreaterThan(0);
    expect(r.xiantianMingGua.upper).toBeTruthy();
  });
});
