// B1865 建禄煞并论五线锁（语料 L516 论禄章）
// 断言纪律：命中串用「与X并——」（含破折号）区分 hits 与尾部
// 语料引用（语料尾「与官符并因官门得财」无破折号，否则永真）
import { describe, it, expect } from 'vitest';
import { assessJianLu, assessJianLuShaBing, type YangrenPillarLite } from '../../src/engine/bazi/bazi_yangren_lun';

const P = (gan: string, zhi: string): YangrenPillarLite => ({ gan, zhi });

describe('B1865 建禄煞并论（元辰/官符/刼煞/天中/禄鬼倒食）', () => {
  it('1.1 官符线：年支子+4=辰，辰在时柱（非日柱）触发', () => {
    const r = assessJianLuShaBing([P('甲', '子'), P('丁', '卯'), P('甲', '午'), P('戊', '辰')], '甲');
    expect(r).toContain('与官符并——');
    expect(r).toContain('因官门得财');
  });

  it('1.2 刼煞线：年支申→巳，巳在时柱', () => {
    const r = assessJianLuShaBing([P('戊', '申'), P('丙', '寅'), P('甲', '辰'), P('己', '巳')], '甲');
    expect(r).toContain('与刼煞并——');
  });

  it('1.3 天中线：日柱甲辰旬空寅卯，柱见卯（月支）', () => {
    const r = assessJianLuShaBing([P('甲', '子'), P('丁', '卯'), P('甲', '辰'), P('庚', '午')], '甲');
    expect(r).toContain('与天中并——');
    expect(r).toContain('遗失破财');
  });

  it('1.4 禄鬼倒食线：甲日柱见庚（七杀=禄鬼）+丙（倒食）', () => {
    const r = assessJianLuShaBing([P('甲', '子'), P('丙', '寅'), P('甲', '午'), P('庚', '午')], '甲');
    expect(r).toContain('与禄鬼倒食并——');
  });

  it('1.5 多线并存：官符+天中（辰在时柱，甲午日空辰巳）', () => {
    const r = assessJianLuShaBing([P('甲', '子'), P('丁', '卯'), P('甲', '午'), P('戊', '辰')], '甲');
    expect(r).toContain('与官符并——');
    expect(r).toContain('与天中并——');
  });

  it('1.6 无煞→null', () => {
    // 年支亥：元辰冲巳(前后=午/辰)柱无（午在日柱被排除）；
    // 官符=卯无；刼煞=申无；甲午日空辰巳无；禄鬼庚无（辛=正官非七杀）
    const r = assessJianLuShaBing([P('乙', '亥'), P('丁', '丑'), P('甲', '午'), P('辛', '未')], '甲');
    expect(r).toBeNull();
  });

  it('1.7 建禄格接线：assessJianLu verdict 含煞并论段（官符+天中+禄鬼倒食三线）', () => {
    const r = assessJianLu([P('甲', '子'), P('丙', '寅'), P('甲', '午'), P('庚', '辰')], '甲', '寅');
    expect(r?.grid).toBe('建禄');
    expect(r?.verdict).toContain('【煞并论】');
    expect(r?.verdict).toContain('与官符并——');
  });

  it('1.8 日柱自见不触发（i!==2 排除）：辰仅日支→官符不触发；寅卯不在→天中不触发', () => {
    // 甲辰日空寅卯——月支改戌避免寅卯入柱；丙戌=倒食丙在位
    const r = assessJianLuShaBing([P('甲', '子'), P('丙', '戌'), P('甲', '辰'), P('庚', '午')], '甲');
    expect(r).not.toContain('与官符并——');
    expect(r).not.toContain('与天中并——');
    // 庚+丙在位→禄鬼倒食仍触发
    expect(r).toContain('与禄鬼倒食并——');
  });
});
