/**
 * B2229 锁：二百字真经续装 3 条（L1740-L1780）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessErbaiZhenjing } from '../../src/engine/qizheng/qizheng_erbai_zhenjing';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false,
  palaceIndex: 0, palaceName: palace, mansionName: '危', mansionDegree: 1,
  mansionDegreeIn宿: 1, brightness: '明',
});

describe('B2229 二百字真经续装', () => {
  it('r1 母尅于用：土命火母金同宫', () => {
    const s = { 土星: sp('土星', '子'), 火星: sp('火星', '丑'), 金星: sp('金星', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '母尅于用福力潜消')).toBe(true);
  });
  it('r2 负例：火母与金异宫', () => {
    const s = { 土星: sp('土星', '子'), 火星: sp('火星', '丑'), 金星: sp('金星', '卯') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '母尅于用福力潜消')).toHaveLength(0);
  });
  it('r3 煞尅于奴：木命金煞紫气同宫', () => {
    const s = { 木星: sp('木星', '子'), 金星: sp('金星', '丑'), 紫气: sp('紫气', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '煞尅于奴本主自旺')).toBe(true);
  });
  it('r4 负例：金煞与紫气异宫', () => {
    const s = { 木星: sp('木星', '子'), 金星: sp('金星', '丑'), 紫气: sp('紫气', '卯') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '煞尅于奴本主自旺')).toHaveLength(0);
  });
  it('r5 二母争权：木命水孛同宫', () => {
    const s = { 木星: sp('木星', '子'), 水星: sp('水星', '丑'), 月孛: sp('月孛', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '二母争权姑息太过')).toBe(true);
  });
  it('r6 负例：水孛异宫', () => {
    const s = { 木星: sp('木星', '子'), 水星: sp('水星', '丑'), 月孛: sp('月孛', '卯') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '二母争权姑息太过')).toHaveLength(0);
  });
  it('r7 前批四条回归：禄嫌冲破仍成立', () => {
    const ns = assessErbaiZhenjing({ stars: {}, mingDuRuler: '金星', isDaytime: true, mingGongName: '申', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '禄嫌冲破衣食艰难')).toBe(true);
  });
  it('r8 引语逐字（含异体「尅」）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('如土为主火为母若火不来生土却与金同行则所恃之母气反与金相战纵有力以及火子亦少减矣');
    expect(d).toContain('如木为主金为煞金不尅木而与炁同行是与炁相敌而力不及木矣而本主之木得自旺也');
    expect(d).toContain('如木星见水孛或临本宫三合独见方为福若同见二母争权反为祸余仿此');
  });
  it('r9 verdict 诚实声明（泛化口径+跳过）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('全泛化为工程口径');
    expect(d).toContain('金命无余气诚实跳过');
  });
  it('r10 前批引语存续', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('如入退留一生作事进寸退尺兼为人不刚果流于慈懦者有矣');
    expect(d).toContain('如甲坐人禄在寅立命在申禄当头为命冲破终是艰难奔走限逢之亦然余仿此');
  });
  it('r11 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2227_erbai_lock.test.ts', 'utf-8')).toContain('B2227');
    expect(readFileSync('tests/engine/b2228_yin3d_live_recheck166_lock.test.ts', 'utf-8')).toContain('B2228');
  });
  it('r12 接线存续', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('qizhengErbaiNotes');
  });
  it('r13 台账 B2229（七百八十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2229（七百八十四');
  });
  it('r14 界限分明诚实不装登记', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('「界限分明彼木此火」');
  });
  it('r15 煞向修正锁：克我者反向表', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('OVERCOME_BY');
    expect(d).toContain('克我者（煞）');
  });
  it('r16 首批+续装共 7 条规则名齐备', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    for (const r of ['主居退留余曜难救', '母居退留为福不力', '日月争权到底无光', '禄嫌冲破衣食艰难', '母尅于用福力潜消', '煞尅于奴本主自旺', '二母争权姑息太过']) {
      expect(d).toContain(r);
    }
  });
});
