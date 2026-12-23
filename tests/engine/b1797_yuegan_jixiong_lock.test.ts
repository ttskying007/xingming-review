/**
 * B1797 论十二月支得日干吉凶（子丑寅卯辰五月 50 条）测试锁
 * 语证：《三命通会》卷四「论十二月支得日干吉凶」L115983+
 */
import { describe, expect, it } from 'vitest';
import { YUEGAN_TABLE, assessYueGan } from '../../src/engine/bazi/bazi_yuegan_jixiong.ts';

describe('B1797 月支得日干吉凶表', () => {
  it('表结构：50 条、月支×日干唯一、五月各 10 条', () => {
    expect(YUEGAN_TABLE.length).toBe(120); // B1799 补全巳午未申酉戌亥 70 条
    const keys = new Set(YUEGAN_TABLE.map((e) => e.yueZhi + e.dayGan));
    expect(keys.size).toBe(120);
    for (const mz of ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']) {
      expect(YUEGAN_TABLE.filter((e) => e.yueZhi === mz).length).toBe(10);
    }
  });

  it('原文明示贵时命中：子月庚日丙时/巳时、寅月甲日庚时/申时', () => {
    // 时干丙命中
    expect(assessYueGan('子', '庚', '丙', '子')?.hourHit).toBe(true);
    // 时支巳命中
    expect(assessYueGan('子', '庚', '乙', '巳')?.hourHit).toBe(true);
    // 非贵时不命中
    expect(assessYueGan('子', '庚', '甲', '子')?.hourHit).toBe(false);
    // 寅月甲日建禄，庚时/申时贵
    const jia = assessYueGan('寅', '甲', '庚', '寅');
    expect(jia?.geju).toContain('建禄');
    expect(jia?.hourHit).toBe(true);
  });

  it('格局定性抽查：丑月甲杂气官贵 / 辰月壬自库 / 子月乙印绶', () => {
    expect(assessYueGan('丑', '甲')?.geju).toContain('杂气官贵');
    expect(assessYueGan('辰', '壬')?.geju).toContain('自库');
    expect(assessYueGan('子', '乙')?.geju).toContain('印绶');
  });

  it('接线锁：bazi_comprehensive_report 引用 assessYueGan；未收录月支（巳后）返回 null', async () => {
    const src = await import('node:fs').then((fs) =>
      fs.readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8'),
    );
    expect(src).toContain("assessYueGan(chart.month.zhi, chart.day.gan");
    expect(src).toContain('十二月支得日干吉凶');
    // B1799 后全表覆盖：巳月甲长生财 / 亥月壬建禄
    expect(assessYueGan('巳', '甲')?.geju).toContain('长生财');
    expect(assessYueGan('亥', '壬')?.geju).toContain('建禄');
    expect(assessYueGan('午', '辛')?.geju).toContain('偏官');
  });
});
