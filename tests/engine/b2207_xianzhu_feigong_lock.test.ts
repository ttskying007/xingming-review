/**
 * B2207 锁：星学大成限主飞宫 X8 体用俱生/体重用轻
 */
import { describe, it, expect } from 'vitest';
import { assessXianlun } from '../../src/engine/qizheng/qizheng_xianlun';
import type { AstroChart } from '../../src/engine/types';

const mkStar = (name: string, palaceName: string) => ({ name, palaceName }) as any;
const run = (stars: any[], gong = '子') => {
  const chart = {
    isDaytime: true,
    mingGongName: '子',
    stars: Object.fromEntries(stars.map((s) => [s.name + '_' + s.palaceName, s])),
  } as unknown as AstroChart;
  return assessXianlun(chart, [{ startAge: 10, endAge: 19, palaceName: gong }]).filter((n) =>
    ['体用俱生', '体重用轻'].includes(n.rule));
};

describe('B2207 限主飞宫 X8', () => {
  it('r1 生星守限+限主土星飞午宫(火生土) → 体用俱生', () => {
    const ns = run([mkStar('火星', '子'), mkStar('土星', '午')]);
    expect(ns.some((n) => n.rule === '体用俱生' && n.verdict.includes('飞在午宫'))).toBe(true);
  });
  it('r2 限主土星飞卯宫(木克土) → 体重用轻', () => {
    const ns = run([mkStar('土星', '卯')]);
    expect(ns.some((n) => n.rule === '体重用轻' && n.verdict.includes('受尅'))).toBe(true);
  });
  it('r3 限主守本宫 → 无 X8 注记', () => {
    expect(run([mkStar('土星', '子')])).toHaveLength(0);
  });
  it('r4 限主飞午宫但无生星守限 → 无体用俱生', () => {
    expect(run([mkStar('土星', '午')]).some((n) => n.rule === '体用俱生')).toBe(false);
  });
  it('r5 限宫午宫(限主太阳) → 日月不判 X8', () => {
    expect(run([mkStar('太阳', '子')], '午')).toHaveLength(0);
  });
  it('r6 引语逐字', () => {
    const src = require('node:fs').readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(src).toContain('若生星守限更限主飞去又逢生谓之体用俱生若限主飞在别宫受尅谓之体重用轻');
  });
  it('r7 台账 B2207（七百六十二）落账', () => {
    expect(require('node:fs').readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2207（七百六十二');
  });
});
