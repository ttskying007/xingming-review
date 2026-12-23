// B1867 年柱立格接口锁（语料命例轴系：年干为元神）
// 语料：食神同窠章三命例——韩魏公戊申庚申庚辰庚辰（年干戊食
// 月干庚+月支申=庚禄=互换生旺带禄贵）；秦桧庚午己丑乙卯壬午
// （年干庚食时干壬+时支午=年支午重现=同窠本家物）；王崇古
// 乙亥辛巳戊申庚申（年干乙食丁/丙——柱无，诚实不命中）。
import { describe, it, expect } from 'vitest';
import { assessNianZhuShiShen, type ShiShenPillarLite } from '../../src/engine/bazi/bazi_shishen_lun';

const P = (gan: string, zhi: string): ShiShenPillarLite => ({ gan, zhi });

describe('B1867 年柱立格接口（assessNianZhuShiShen）', () => {
  it('1.1 韩魏公戊申庚申庚辰庚辰：年干戊食月干庚+月支申=庚禄→互换生旺', () => {
    const r = assessNianZhuShiShen([P('戊', '申'), P('庚', '申'), P('庚', '辰'), P('庚', '辰')]);
    expect(r?.grid).toBe('年柱食神格');
    expect(r?.verdict).toContain('互换生旺带禄贵者大贵');
    expect(r?.verdict).toContain('年干戊食庚');
  });

  it('1.2 秦桧庚午己丑乙卯壬午：年干庚食时干壬+时支午=年支重现→同窠', () => {
    const r = assessNianZhuShiShen([P('庚', '午'), P('己', '丑'), P('乙', '卯'), P('壬', '午')]);
    expect(r?.grid).toBe('年柱食神格');
    expect(r?.verdict).toContain('十三位即同乃本家物');
    expect(r?.verdict).not.toContain('互换生旺');
  });

  it('1.3 王崇古乙亥辛巳戊申庚申：年干乙食丁/丙柱无→诚实 null（语料命例不全可入本接口，登记差距）', () => {
    const r = assessNianZhuShiShen([P('乙', '亥'), P('辛', '巳'), P('戊', '申'), P('庚', '申')]);
    expect(r).toBeNull();
  });

  it('1.4 食神位不坐禄不重现→null（不误报）', () => {
    // 年干戊食庚，月柱庚午（午非庚禄、午≠年支申）
    const r = assessNianZhuShiShen([P('戊', '申'), P('庚', '午'), P('甲', '辰'), P('丙', '寅')]);
    expect(r).toBeNull();
  });

  it('1.5 时柱基准坐禄：年干壬食甲+时柱甲寅（甲禄寅? 壬食甲、甲禄在寅）→互换生旺', () => {
    const r = assessNianZhuShiShen([P('壬', '子'), P('庚', '戌'), P('戊', '申'), P('甲', '寅')]);
    expect(r?.grid).toBe('年柱食神格');
    expect(r?.verdict).toContain('互换生旺');
  });

  it('1.6 月柱优先于时柱（语料月先见即格）', () => {
    // 年干甲食丙：月柱丙巳（丙禄巳）与时柱丙子同在→月柱先中
    const r = assessNianZhuShiShen([P('甲', '午'), P('丙', '巳'), P('戊', '辰'), P('丙', '子')]);
    expect(r?.verdict).toContain('月柱');
  });
});
