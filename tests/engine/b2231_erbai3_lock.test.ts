/**
 * B2231 锁：二百字真经续装第三批（L1754-L1784）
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

describe('B2231 二百字真经续装第三批', () => {
  it('r1 余奴犯主：木命主与紫气同宫', () => {
    const s = { 木星: sp('木星', '子'), 紫气: sp('紫气', '子') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '余奴犯主纵吉为凶')).toBe(true);
  });
  it('r2 负例：异宫无注记', () => {
    const s = { 木星: sp('木星', '子'), 紫气: sp('紫气', '卯') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '余奴犯主纵吉为凶')).toHaveLength(0);
  });
  it('r3 水火相战：水命火星在命宫', () => {
    const s = { 水星: sp('水星', '子'), 火星: sp('火星', '子') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '水星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '水火相战其势俱败')).toBe(true);
  });
  it('r4 负例：火不在命宫', () => {
    const s = { 水星: sp('水星', '子'), 火星: sp('火星', '午') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '水星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '水火相战其势俱败')).toHaveLength(0);
  });
  it('r5 负例：金命紫气非余奴', () => {
    const s = { 金星: sp('金星', '子'), 紫气: sp('紫气', '子') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '金星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '余奴犯主纵吉为凶')).toHaveLength(0);
  });
  it('r6 前批回归：煞尅于奴仍成立', () => {
    const s = { 木星: sp('木星', '子'), 金星: sp('金星', '丑'), 紫气: sp('紫气', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '煞尅于奴本主自旺')).toBe(true);
  });
  it('r7 引语逐字（含异体「尅」）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('如木为星炁为奴木主与炁同非享福发财之命甚则早夭若生年带煞十凶八九');
    expect(d).toContain('如水命火同在命或三合或十五度之内相照虽火受水尅火亦不宁其势俱败余仿此');
  });
  it('r8 verdict 诚实声明（异域注明）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('cross_system_integration 相位标签机制为异域');
    expect(d).toContain('同宫级');
  });
  it('r9 9 条规则名齐备', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    for (const r of ['主居退留余曜难救', '母居退留为福不力', '日月争权到底无光', '禄嫌冲破衣食艰难', '母尅于用福力潜消', '煞尅于奴本主自旺', '二母争权姑息太过', '余奴犯主纵吉为凶', '水火相战其势俱败']) {
      expect(d).toContain(r);
    }
  });
  it('r10 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2229_erbai2_lock.test.ts', 'utf-8')).toContain('B2229');
    expect(readFileSync('tests/engine/b2230_yin3d_live_recheck167_lock.test.ts', 'utf-8')).toContain('B2230');
  });
  it('r11 接线存续', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('qizhengErbaiNotes');
  });
  it('r12 台账 B2231（七百八十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2231（七百八十六');
  });
  it('r13 诚实不装登记（加盘/朔望/界限）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('「正煞暗生/正生暗煞」');
    expect(led).toContain('「朔望食神」');
    expect(led).toContain('「界限中安离家迁祖」');
  });
  it('r14 二百字真经累计 9 条声明', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('二百字真经累计 9 条');
  });
  it('r15 前批引擎存续', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('OVERCOME_BY');
    expect(d).toContain('YUNU_STAR');
  });
});
