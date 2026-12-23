/**
 * B3970 — 铁板：时支兜「子位」（考刻法一）、太玄数兜「1」（六亲条文 ID）
 *
 * ```ts
 * // tieban_engine.kaoKeMethod1
 * const formulaKe = (… + (DIZHI_ORDER[hourZhi] ?? 1)) % 96;     // 未知时支 ⇒ 当子位(1)
 * const shiChenIdx = (DIZHI_ORDER[hourZhi] ?? 1) - 1;
 * const bakeClauseId = BAKE_TABLE[hourZhi][keIndex];            // 这里才崩，错误点被掩埋
 * // tieban_kinship_engine（六亲考刻）
 * const yearGanTx = TIANGAN_TAIXUAN[yearGan] ?? 1;              // 条文 ID 整体押到“甲/子”档
 * ```
 * 考刻算的是 0-95 刻索引，刻索引错一位 ⇒ 后续条文定位整段偏；六亲太玄数兜 1 ⇒ 父/母/偶三条 ID 全错。
 *
 * 处置：两个入口都先验干支/时支（含太玄数表命中），非法即抛错；去掉 `?? 1`。
 * 同时把「BAKE_TABLE 覆盖十二时支」「太玄数表覆盖十干十二支」钉成锁。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { kaoKeMethod1, BAKE_TABLE_FOR_TEST } from '../../src/engine/tieban/tieban_engine';

const SRC = fs.readFileSync('src/engine/tieban/tieban_engine.ts', 'utf8');
const KIN = fs.readFileSync('src/engine/tieban/tieban_kinship_engine.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3970 铁板考刻兜底', () => {
  it('锁1：源码不再有时支/太玄数兜 1', () => {
    const e = code(SRC);
    expect(e.includes('DIZHI_ORDER[pillars.hourZhi] ?? 1')).toBe(false);
    expect(code(KIN).includes('TIANGAN_TAIXUAN[pillars.yearGan] ?? 1')).toBe(false);
    expect(code(KIN).includes('DIZHI_TAIXUAN[pillars.yearZhi] ?? 1')).toBe(false);
    expect(code(KIN).includes('DIZHI_TAIXUAN[pillars.dayZhi] ?? 1')).toBe(false);
  });

  it('锁2（行为）：非法时支/干支 ⇒ 显式报错（不再当子位、不再押甲档）', () => {
    const ok = { yearGan: '甲', monthGan: '丙', hourZhi: '子' };
    expect(() => kaoKeMethod1(ok)).not.toThrow();
    expect(() => kaoKeMethod1({ ...ok, hourZhi: 'X' })).toThrow(/考刻法一失败/);
    expect(() => kaoKeMethod1({ ...ok, yearGan: 'Y' })).toThrow(/考刻法一失败/);
    expect(() => kaoKeMethod1({ ...ok, monthGan: '' })).toThrow(/考刻法一失败/);
  });

  it('锁3（表完整性自证）：BAKE_TABLE 覆盖十二时支，且每支 8 刻', () => {
    const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (const z of ZHIS) {
      expect(BAKE_TABLE_FOR_TEST[z], `${z} 缺八刻表`).toBeTruthy();
      expect(BAKE_TABLE_FOR_TEST[z].length, `${z} 刻数不足 8`).toBe(8);
    }
  });

  it('锁4（行为反证）：合法四柱的考刻结果仍在 0-95 内', () => {
    for (const z of ['子', '辰', '午', '亥']) {
      const r = kaoKeMethod1({ yearGan: '甲', monthGan: '丙', hourZhi: z });
      expect(r.keNumber).toBeGreaterThanOrEqual(0);
      expect(r.keNumber).toBeLessThanOrEqual(95);
    }
  });
});
