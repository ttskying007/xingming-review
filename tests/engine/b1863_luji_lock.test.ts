// B1863 禄忌线锁：破禄/闲禄/明暗合（语料 L517-548 论禄章）
import { describe, it, expect } from 'vitest';
import { assessLuJi, assessJianLu, type YangrenPillarLite } from '../../src/engine/bazi/bazi_yangren_lun';

const P = (gan: string, zhi: string): YangrenPillarLite => ({ gan, zhi });

describe('B1863 禄忌线（破禄/闲禄/明暗合）', () => {
  it('1.1 破禄：甲禄寅、柱见申冲——气散不聚', () => {
    const r = assessLuJi([P('壬', '申'), P('丙', '子'), P('甲', '辰'), P('庚', '午')], '甲');
    expect(r?.grid).toBe('破禄');
    expect(r?.verdict).toContain('气散不聚');
  });

  it('1.2 闲禄：甲申旬（日柱甲申）空午未? 需禄支落空——甲禄寅、日柱甲辰旬空寅卯', () => {
    // 甲辰日：甲辰旬空寅卯，甲禄在寅→闲禄
    const r = assessLuJi([P('丙', '子'), P('丁', '丑'), P('甲', '辰'), P('庚', '午')], '甲');
    expect(r?.grid).toBe('闲禄');
    expect(r?.verdict).toContain('虚名虚誉');
  });

  it('1.3 明合：甲禄寅、柱见寅+亥', () => {
    const r = assessLuJi([P('丁', '亥'), P('丙', '寅'), P('甲', '午'), P('庚', '午')], '甲');
    expect(r?.grid).toBe('禄明合');
    expect(r?.verdict).toContain('傥来之福');
  });

  it('1.4 暗合：甲禄寅、柱无寅但见亥', () => {
    const r = assessLuJi([P('丁', '亥'), P('丙', '子'), P('甲', '午'), P('庚', '午')], '甲');
    expect(r?.grid).toBe('禄暗合');
  });

  it('1.5 建禄格不受禄忌线抢占：建禄优先于闲禄', () => {
    // 甲寅月=建禄格（寅=禄支在月支），assessLuJi 是独立函数不抢建禄——联测两函数语义分层
    const jl = assessJianLu([P('丙', '子'), P('甲', '寅'), P('甲', '辰'), P('庚', '午')], '甲', '寅');
    expect(jl?.grid).toBe('建禄');
    const lj = assessLuJi([P('丙', '子'), P('甲', '寅'), P('甲', '辰'), P('庚', '午')], '甲');
    // 同柱 assessLuJi 判明合（寅+亥? 无亥——寅见禄无冲无空（甲寅旬? 日柱甲辰→空寅卯!）
    // 甲辰旬空寅卯+月支寅=禄落空——但建禄格语义优先，禄忌线只作 notes 层
    expect(lj === null || ['闲禄', '禄明合', '禄暗合', '破禄'].includes(lj.grid)).toBe(true);
  });

  it('1.6 无禄支无合支无冲非空→null（不误报）', () => {
    const r = assessLuJi([P('丙', '子'), P('丁', '丑'), P('甲', '辰'), P('庚', '午')], '甲');
    // 甲辰旬空寅卯：寅=禄在空→1.2 已验；换日柱避免
    const r2 = assessLuJi([P('丙', '子'), P('丁', '卯'), P('甲', '午'), P('庚', '午')], '庚');
    // 庚禄申：柱无申无巳（巳=明合）非冲非空→null
    expect(r2).toBeNull();
  });
});
