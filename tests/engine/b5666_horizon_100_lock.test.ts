/**
 * B5666（用户裁定）—— 铁板/邵子的流年条文序列覆盖到 **出生年 + 100 岁**。
 *
 * 旧口径 `当前年 + 10`：2026 年跑 1984 年生 ⇒ 到 2036（52 岁）为止，
 * K 线画到 2100（116 岁）⇒ 后半段全部回填中性 50。现取 `max(当前年+10, 出生年+100)`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TB = fs.readFileSync('src/engine/tieban/tieban_engine.ts', 'utf8');
const SZ = fs.readFileSync('src/engine/shaozi/shaozi_engine.ts', 'utf8');

describe('B5666 · 条文覆盖年限', () => {
  it('两处都取 max(当前年+10, 出生年+100)，不再被"当前年+10"截断', () => {
    for (const src of [TB, SZ]) {
      expect(src).toContain('birthData.birthYear + 100');
      expect(src).toContain('Math.max(currentYear + 10, birthData.birthYear + 100)');
      // 反证：旧的裸截断不许回流
      expect(src).not.toContain('for (let y = birthData.birthYear; y <= currentYear + 10; y++)');
    }
  });

  it('实际条数：1984 年生 ⇒ 至少覆盖到 2084（100 岁），且含"当前年+10"以外的年份', async () => {
    const { calculateTieban } = await import('../../src/engine/tieban/tieban_engine.ts');
    const { calculateShaozi } = await import('../../src/engine/shaozi/shaozi_engine.ts');
    const birth = {
      birthYear: 1984, birthMonth: 12, birthDay: 10, birthHour: 10, birthMinute: 0,
      gender: '女', yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
      dayGan: '戊', dayZhi: '寅', hourGan: '丁', hourZhi: '巳',
    } as any;
    const tb: any = calculateTieban(birth);
    const sz: any = calculateShaozi(birth);
    const maxTb = Math.max(...(tb.yearlyClauses ?? []).map((y: any) => y.year));
    const maxSz = Math.max(...(sz.yearlyClauses ?? []).map((y: any) => y.year));
    expect(maxTb).toBeGreaterThanOrEqual(1984 + 100);
    expect(maxSz).toBeGreaterThanOrEqual(1984 + 100);
    expect((tb.yearlyClauses ?? []).length).toBeGreaterThanOrEqual(100);
    expect((sz.yearlyClauses ?? []).length).toBeGreaterThanOrEqual(100);
  });
});
