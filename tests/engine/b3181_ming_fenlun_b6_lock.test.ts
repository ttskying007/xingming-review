import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessMingFenlun, MING_TABLE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3181 命宫分论批六锁（七杀/破军收官，245 行）', () => {
  it('锁1 表结构 245 行+源码锚+批六注释', () => {
    expect(MING_TABLE.length).toBeGreaterThanOrEqual(245); // B3182 批七续装后 292（下限口径 B3097 先例）
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3181 批六续（七杀/破军·主星段收官 @56241）');
  });

  it('锁2 七杀矩阵（紫微生杀/魁钺会合拆 6/辰庚+shaVerdict/女命双面/卯酉武曲乙辛）+实盘触达', () => {
    expect(MING_TABLE.filter((r) => r.star === '七杀' && r.quote.startsWith('加左右昌曲魁钺')).length).toBe(6);
    expect(MING_TABLE.some((r) => r.star === '七杀' && r.companion === '紫微' && r.verdict.includes('生杀之权'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '七杀' && r.dizhi?.length === 1 && r.dizhi[0] === '辰' && r.shaVerdict?.includes('残疾下局'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '七杀' && r.needGender === 'female' && r.needNoMiaoWang && r.verdict.includes('伤克下贱'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '七杀' && r.dizhi?.includes('卯') && r.companion === '武曲' && r.needYearGan?.includes('乙'))).toBe(true);
    let hit = false;
    for (let d = 1; d <= 30 && !hit; d++) for (let h = 0; h < 12 && !hit; h++) {
      const c = calculateZiweiChart({ lunarYear: 1985, lunarMonth: 1, lunarDay: d, hour: h, yearGan: '乙', yearZhi: '丑', gender: 'male' } as never);
      const ming = c.palaces[c.mingGong];
      if (ming.mainStars.includes('七杀') && ming.mainStars.includes('武曲') && ming.dizhi === '酉') {
        const notes = assessMingFenlun(c);
        expect(notes.some((n) => n.quote?.startsWith('卯酉宫旺地与武曲同度'))).toBe(true);
        hit = true;
      }
    }
    expect(hit).toBe(true);
  });

  it('锁3 破军矩阵（癸甲子午三公/丑紫微丙戊/卯酉廉贞乙辛癸利+甲庚丙不耐久/巳亥武曲戊）', () => {
    expect(MING_TABLE.some((r) => r.star === '破军' && r.dizhi?.includes('子') && r.needYearGan?.includes('癸') && r.verdict.includes('三公'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '破军' && r.dizhi?.length === 1 && r.dizhi[0] === '丑' && r.companion === '紫微' && r.verdict.includes('富贵不小'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '破军' && r.dizhi?.includes('卯') && r.companion === '廉贞' && r.needXian && r.shaVerdict?.includes('不耐久'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '破军' && r.dizhi?.includes('巳') && r.companion === '武曲' && r.needYearGan?.includes('戊'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '破军' && r.dizhi?.includes('丑') && r.verdict.includes('表列陷与原文旺地矛盾照录'))).toBe(true);
  });

  it('锁4 安星律负断言（破军廉贞仅卯/七杀无陷面不挂 needXian）', () => {
    expect(MING_TABLE.some((r) => r.star === '破军' && r.companion === '廉贞' && r.needXian && r.dizhi?.length === 2 && r.dizhi.includes('卯') && r.dizhi.includes('酉'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '七杀' && r.needXian)).toBe(false);
  });
});
