// B1905 锁：禄用互替·闲神窃本·妬争分夺（三命通会喜忌篇总论，语料 382766 语块）
// 引擎 src/engine/bazi/bazi_luyong_huti.ts；接线 comprehensive_report huaqiNotes。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessLuYongHuTi } from '../../src/engine/bazi/bazi_luyong_huti.ts';

const P = (gz: string) => ({ gan: gz[0], zhi: gz[1] });

describe('B1905 禄用互替锁', () => {
  it('1.1 伤尽官星→用禄（甲日、酉金官透、丁伤官透、禄寅在柱无破）', () => {
    // 甲日：官=庚辛（金克木）；伤官=丁（木生火阴阳异）；禄=寅
    // 庚戌柱官透、丁卯时伤官透、年柱甲寅带禄、戌不冲寅
    const r = assessLuYongHuTi([P('甲寅'), P('戊辰'), P('庚戌'), P('丁卯')], '甲');
    expect(r.luHuTi).not.toBeNull();
    expect(r.luHuTi!.kind).toBe('用禄');
    expect(r.luHuTi!.verdict).toContain('两用不归一');
  });

  it('1.2 冲破禄位→用官（甲日、禄寅被申冲、官透无伤官）', () => {
    // 申冲寅；官庚透；伤官丁不透
    const r = assessLuYongHuTi([P('戊辰'), P('庚申'), P('甲戌'), P('壬申')], '甲');
    expect(r.luHuTi).not.toBeNull();
    expect(r.luHuTi!.kind).toBe('用官');
    expect(r.luHuTi!.verdict).toContain('定体');
  });

  it('1.3 官伤并透但禄破→两线皆不主（诚实不硬凑）', () => {
    // 官庚+伤官丁+禄寅被申冲→用禄无稳（禄破）用官被伤——线一不命中
    const r = assessLuYongHuTi([P('甲寅'), P('庚申'), P('甲子'), P('丁卯')], '甲');
    expect(r.luHuTi).toBeNull();
  });

  it('1.4 闲神窃本：月干/时干比劫登记', () => {
    // 甲日：月干甲比肩、时干乙劫财
    const r = assessLuYongHuTi([P('戊辰'), P('甲子'), P('甲午'), P('乙丑')], '甲');
    expect(r.xianShen.length).toBe(2);
    expect(r.xianShen[0].pillar).toBe('月干');
    expect(r.xianShen[0].verdict).toContain('耗我之气');
  });

  it('1.5 妬争分夺：用神明透+比肩同透', () => {
    // 甲日：正官辛透（金克木阴阳异）、时干甲比肩透（年干甲=日干本体不计）
    const r = assessLuYongHuTi([P('甲子'), P('辛未'), P('甲午'), P('甲寅')], '甲');
    expect(r.fenDuo).not.toBeNull();
    expect(r.fenDuo!.verdict).toContain('比肩所擘');
  });

  it('1.6 无比肩不判分夺（诚实边界）', () => {
    const r = assessLuYongHuTi([P('戊辰'), P('辛未'), P('甲午'), P('丙寅')], '甲');
    expect(r.fenDuo).toBeNull();
  });

  it('1.7 接线：comprehensive_report 含喜忌总论三注记消费点', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain('assessLuYongHuTi');
    expect(src).toContain('喜忌总论·${');
    expect(src).toContain('喜忌总论·闲神窃本');
    expect(src).toContain('喜忌总论·妬争分夺');
  });

  it('1.8 非四柱返回空（诚实边界）', () => {
    const r = assessLuYongHuTi([P('甲子'), P('丙寅')], '甲');
    expect(r.luHuTi).toBeNull();
    expect(r.xianShen).toEqual([]);
    expect(r.fenDuo).toBeNull();
  });
});
