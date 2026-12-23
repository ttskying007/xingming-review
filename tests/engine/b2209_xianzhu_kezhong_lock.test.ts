/**
 * B2209 锁：星学大成限主受克得重/有救无害 X8b
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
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
    ['体用俱生', '体重用轻', '限主受克得重', '限主受克有救'].includes(n.rule));
};

describe('B2209 限主受克得重/有救 X8b', () => {
  it('r1 双克星飞宫 → 限主受克得重', () => {
    const ns = run([mkStar('土星', '卯'), mkStar('木星', '卯'), mkStar('紫气', '卯')]);
    expect(ns.some((n) => n.rule === '限主受克得重' && n.verdict.includes('虽发而难出此限'))).toBe(true);
  });
  it('r2 飞宫有生我之星 → 限主受克有救', () => {
    const ns = run([mkStar('土星', '卯'), mkStar('木星', '卯'), mkStar('火星', '卯')]);
    expect(ns.some((n) => n.rule === '限主受克有救' && n.verdict.includes('有救亦无害'))).toBe(true);
  });
  it('r3 单克星无救 → 维持体重用轻', () => {
    expect(run([mkStar('土星', '卯'), mkStar('木星', '卯')]).map((n) => n.rule)).toEqual(['体重用轻']);
  });
  it('r4 有救优先于得重', () => {
    const ns = run([mkStar('土星', '卯'), mkStar('木星', '卯'), mkStar('紫气', '卯'), mkStar('火星', '卯')]);
    expect(ns.some((n) => n.rule === '限主受克有救')).toBe(true);
    expect(ns.some((n) => n.rule === '限主受克得重')).toBe(false);
  });
  it('r5 引语逐字', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8')).toContain('若限主受尅得重则虽发而难出此限矣若有救亦无害也');
  });
  it('r6 前批 X8 存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8')).toContain('谓之体用俱生若限主飞在别宫受尅谓之体重用轻');
  });
  it('r7 台账 B2209（七百六十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2209（七百六十四');
  });
});
