/**
 * B2227 锁：二百字真经首批（L1734-L1788）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessErbaiZhenjing } from '../../src/engine/qizheng/qizheng_erbai_zhenjing';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string, retro = false): StarPosition => ({
  name, longitude: 0, speed: retro ? -0.1 : 0.5, isRetrograde: retro,
  palaceIndex: 0, palaceName: palace, mansionName: '危', mansionDegree: 1,
  mansionDegreeIn宿: 1, brightness: '明',
});

describe('B2227 二百字真经首批', () => {
  it('r1 主居退留：命主逆行', () => {
    const ns = assessErbaiZhenjing({ stars: { 木星: sp('木星', '子', true) }, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '主居退留余曜难救')).toBe(true);
  });
  it('r2 母居退留：火命木母逆行', () => {
    const ns = assessErbaiZhenjing({ stars: { 木星: sp('木星', '子', true), 火星: sp('火星', '子') }, mingDuRuler: '火星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '母居退留为福不力')).toBe(true);
  });
  it('r3 日月争权：日命主夜生同宫', () => {
    const st = { 太阳: sp('太阳', '午'), 太阴: sp('太阴', '午') };
    const ns = assessErbaiZhenjing({ stars: st, mingDuRuler: '太阳', isDaytime: false, mingGongName: '午', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '日月争权到底无光')).toBe(true);
  });
  it('r4 日月争权：月命主日生同宫', () => {
    const st = { 太阳: sp('太阳', '午'), 太阴: sp('太阴', '午') };
    const ns = assessErbaiZhenjing({ stars: st, mingDuRuler: '太阴', isDaytime: true, mingGongName: '午', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '日月争权到底无光')).toBe(true);
  });
  it('r5 禄嫌冲破：甲禄寅命申', () => {
    const ns = assessErbaiZhenjing({ stars: {}, mingDuRuler: '金星', isDaytime: true, mingGongName: '申', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '禄嫌冲破衣食艰难')).toBe(true);
  });
  it('r6 负例：日命主昼生→无争权', () => {
    const st = { 太阳: sp('太阳', '午'), 太阴: sp('太阴', '午') };
    const ns = assessErbaiZhenjing({ stars: st, mingDuRuler: '太阳', isDaytime: true, mingGongName: '午', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '日月争权到底无光')).toHaveLength(0);
  });
  it('r7 负例：主星顺行→无退留', () => {
    const ns = assessErbaiZhenjing({ stars: { 木星: sp('木星', '子') }, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '主居退留余曜难救')).toHaveLength(0);
  });
  it('r8 负例：禄不冲命', () => {
    const ns = assessErbaiZhenjing({ stars: {}, mingDuRuler: '金星', isDaytime: true, mingGongName: '亥', yearGan: '甲' });
    expect(ns).toHaveLength(0);
  });
  it('r9 引语逐字', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('如入退留一生作事进寸退尺兼为人不刚果流于慈懦者有矣');
    expect(d).toContain('生我者为母如入退留则是欲生我而不力也');
    expect(d).toContain('月为命主日生本无光或日同宫或合照是自争权无成于福气');
    expect(d).toContain('如甲坐人禄在寅立命在申禄当头为命冲破终是艰难奔走限逢之亦然余仿此');
  });
  it('r10 verdict 诚实声明', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('诚实登记');
    expect(d).toContain('不装');
  });
  it('r11 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessErbaiZhenjing');
    expect(p).toContain('qizhengErbaiNotes');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengErbaiNotes');
  });
  it('r12 前批出垣/倒限存续', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('罗计界出太阴');
    expect(d).toContain('月度立命行限至卯倒限警示');
  });
  it('r13 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2225_daoxian_lock.test.ts', 'utf-8')).toContain('B2225');
    expect(readFileSync('tests/engine/b2226_yin3d_live_recheck165_lock.test.ts', 'utf-8')).toContain('B2226');
  });
  it('r14 台账 B2227（七百八十二）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2227（七百八十二');
  });
});
