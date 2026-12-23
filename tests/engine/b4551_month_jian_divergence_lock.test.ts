/**
 * B4551 —— 丛辰法用**公历月近似**月建，而建除/黄道用**节气月建** ⇒ 已登记的口径差异（未改）
 *
 * 本锁不判定"谁对"，只**钉住现状**并确保注释在（防有人删注释后以为已统一）：
 * ①congchen 的 monthBranch 仍是 `(month - 1 + 2) % 12`；
 * ②jianchu/huangdao 仍走 `solarMonthJianOf`；
 * ③差异在交节后确实存在（用 2026-03 月初/月末各取一天，两法月建不同 ⇒ 说明"不是同一个尺子"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { solarMonthJianOf } from '../../src/engine/date_selection/jianchu';

const CONGCHEN = fs.readFileSync('src/engine/date_selection/congchen.ts', 'utf8');
const JIANCHU = fs.readFileSync('src/engine/date_selection/jianchu.ts', 'utf8');
const HUANGDAO = fs.readFileSync('src/engine/date_selection/huangdao.ts', 'utf8');

describe('B4551 月建口径差异（登记）', () => {
  it('① 丛辰法：**已修 off-by-one**（BRANCHES[month % 12]），且注释写明与节气月建的差异', () => {
    expect(CONGCHEN).toContain('[month % 12]');
    // 注释里会引用旧写法作对照 ⇒ 只对**代码行**断言（B4550 同坑）
    const code = CONGCHEN.replace(/\/\*[\s\S]*?\*\//g, '').split(String.fromCharCode(10))
      .filter((l) => !l.trim().startsWith('//')).join(String.fromCharCode(10));
    expect(code).not.toContain('(month - 1 + 2) % 12');
    expect(CONGCHEN).toContain('B4551');
    expect(CONGCHEN).toContain('off-by-one');
    expect(CONGCHEN).toContain('solarMonthJianOf');   // 注释里指明精确口径在哪
  });

  it('①b 行为：3 月近似月建应为卯（此前错成辰）', async () => {
    const { congchenMethod } = await import('../../src/engine/date_selection/congchen');
    // 用"建除=建"反推：日支与月建同支时为「建」
    const ctx2 = { ownerBazi: { year: { stem: '庚', branch: '午' }, month: { stem: '辛', branch: '巳' }, day: { stem: '丁', branch: '丑' }, hour: { stem: '乙', branch: '巳' } }, sitting: '子', facing: '午', eventType: '开业', yearRange: [2026, 2026], monthRange: [3, 3] } as never;
    const hits: string[] = [];
    for (let d = 1; d <= 31; d++) {
      const c: any = congchenMethod.score(ctx2, 2026, 3, d);
      // 「建」在建除表里是**凶**日 ⇒ 落在 inauspiciousFactors，两侧都要看
      const bag = [...(c.auspiciousFactors ?? []), ...(c.inauspiciousFactors ?? [])] as string[];
      if (bag.some((f) => f.includes('建除建'))) hits.push(c.dayPillar.branch);
    }
    expect(hits.includes('卯'), '3 月「建」应落在日支卯').toBe(true);
    expect(hits.includes('辰'), '3 月「建」不应落在日支辰（旧 off-by-one）').toBe(false);
  });

  it('② 建除/黄道走节气月建', () => {
    expect(JIANCHU).toContain('solarMonthJianOf');
    expect(HUANGDAO).toContain('solarMonthJianOf');
  });

  it('③ 交节前后两法确实不同（近似 vs 节气）', () => {
    // 修正后的近似月建（`BRANCHES[month % 12]`）：公历 3 月 ⇒ 卯
    const approx = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][3 % 12];
    expect(approx).toBe('卯');
    // 节气月建：2026-03-01 惊蛰前 ⇒ 寅；2026-03-31 仍在清明前 ⇒ 卯（清明约 4/5）
    expect(solarMonthJianOf(2026, 3, 1)).toBe('寅');
    expect(solarMonthJianOf(2026, 3, 31)).toBe('卯');
    // 差异是结构性的：3 月里至少有一天节气月建 ≠ 近似值（惊蛰前）
    const anyDifferent = [1, 3, 5, 10, 20, 31].some((d) => solarMonthJianOf(2026, 3, d) !== approx);
    expect(anyDifferent).toBe(true);
  });
});
