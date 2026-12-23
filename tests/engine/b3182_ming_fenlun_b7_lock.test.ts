import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessMingFenlun, MING_TABLE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3182 命宫分论批七锁（文昌/文曲/左辅/右弼/禄存/魁钺收官，292 行）', () => {
  it('锁1 表结构 292 行+源码锚+批七注释+aux 亮度铁律注释', () => {
    expect(MING_TABLE.length).toBeGreaterThanOrEqual(292); // B3183 批八续装后 321（下限口径 B3097 先例）
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3182 批七续（文昌/文曲/左辅/右弼/禄存/魁钺·辅星段收官 @56241）');
    expect(src).toContain('BRIGHTNESS_TABLE 仅 14 主星，亮度面一律照录不硬判');
  });

  it('锁2 文昌矩阵（寅午戌/申子辰/巳酉丑/亥卯未 三元支+女命双面）+实盘触达', () => {
    expect(MING_TABLE.filter((r) => r.star === '文昌' && r.starClass === 'aux').length).toBeGreaterThanOrEqual(10);
    expect(MING_TABLE.some((r) => r.star === '文昌' && r.dizhi?.includes('寅') && r.needYearGan?.includes('丁'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '文昌' && r.dizhi?.includes('巳') && r.verdict.includes('大贵'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '文昌' && r.needGender === 'female' && r.needShaAny && r.verdict.includes('淫娼使婢'))).toBe(true);
    let hit = false;
    // 文昌随时支安星+禄存随年干——锁盘须扫月/干/支（B3182 探针实证：乙巳年 m9 d1 h1）
    outer: for (const zhi of ['巳', '酉', '丑']) for (let m = 1; m <= 12 && !hit; m++) for (let d = 1; d <= 30 && !hit; d++) for (let h = 0; h < 12 && !hit; h++) {
      const c = calculateZiweiChart({ lunarYear: 1985, lunarMonth: m, lunarDay: d, hour: h, yearGan: '乙', yearZhi: zhi, gender: 'male' } as never);
      const ming = c.palaces[c.mingGong];
      if ((ming.auxStars ?? []).includes('文昌') && ['巳', '酉', '丑'].includes(ming.dizhi)) {
        const notes = assessMingFenlun(c);
        expect(notes.some((n) => n.quote?.startsWith('巳酉丑宫入庙乙戊辛生人大贵'))).toBe(true);
        hit = true;
        break outer;
      }
    }
    expect(hit).toBe(true);
  });

  it('锁3 文曲矩阵（甲巳酉丑侯伯/紫微辛巳酉丑/申子辰丁癸辛/亥卯未丙壬戊/勘误注释）', () => {
    expect(MING_TABLE.filter((r) => r.star === '文曲' && r.starClass === 'aux').length).toBeGreaterThanOrEqual(10);
    expect(MING_TABLE.some((r) => r.star === '文曲' && r.dizhi?.includes('巳') && r.needYearGan?.includes('甲') && r.verdict.includes('侯伯官贵'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '文曲' && r.companion === '紫微' && r.needYearGan?.includes('辛'))).toBe(true);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('【B3182 勘误】文曲×贪狼同垣 29 万盘探针不可达');
  });

  it('锁4 左辅/右弼/禄存/魁钺矩阵（禄存七同宫拆行/魁钺女命宰相妇+shaVerdict/诀诗登记注释）', () => {
    expect(MING_TABLE.filter((r) => r.star === '禄存' && r.quote.startsWith('喜紫府相同梁日月')).length).toBe(8);
    expect(MING_TABLE.some((r) => r.star === '天魁' && r.needGender === 'female' && r.shaVerdict?.includes('逢凶杀也主富贵'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '左辅' && r.needShaAny && r.needJi && r.verdict.includes('下局'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '右弼' && r.dizhi?.length === 4 && r.verdict.includes('居四墓尤佳'))).toBe(true);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('男女命诀诗/入限诀诗登记不装（B3156 口径：格律判言诗无结构化判据面）');
  });
});
