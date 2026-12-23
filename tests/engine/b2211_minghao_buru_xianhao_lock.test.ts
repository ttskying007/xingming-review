/**
 * B2211 锁：星学大成行限总评 X9 命好不如限好/三者相扶
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXianlun } from '../../src/engine/qizheng/qizheng_xianlun';
import type { AstroChart } from '../../src/engine/types';

const mkStar = (name: string, palaceName: string) => ({ name, palaceName }) as any;
const run = (stars: any[], gong = '子', isDay = false) => {
  const chart = {
    isDaytime: isDay,
    mingGongName: '子',
    stars: Object.fromEntries(stars.map((s) => [s.name + '_' + s.palaceName, s])),
  } as unknown as AstroChart;
  return assessXianlun(chart, [{ startAge: 10, endAge: 19, palaceName: gong }]).filter((n) =>
    ['命好不如限好', '身命限三者相扶'].includes(n.rule));
};

describe('B2211 行限总评 X9', () => {
  it('r1 凶注记多 → 命好不如限好', () => {
    const ns = run([mkStar('土星', '子')]);
    expect(ns.some((n) => n.rule === '命好不如限好' && n.verdict.includes('不作发福论'))).toBe(true);
  });
  it('r2 吉注记多 → 身命限三者相扶', () => {
    const ns = run([mkStar('金星', '子')]);
    expect(ns.some((n) => n.rule === '身命限三者相扶' && n.verdict.includes('须要相扶'))).toBe(true);
  });
  it('r3 无行限注记 → 无总评', () => {
    expect(run([])).toHaveLength(0);
  });
  it('r4 引语逐字', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8')).toContain('一看生平行限如何如人一生命好身吉若行限不好却不作发福论之葢命好不如限好如身命好行限又好方是好命葢命为魂身为魄限为血气三者须要相扶');
  });
  it('r5 前批 X8/X8b 存续', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(src).toContain('谓之体用俱生若限主飞在别宫受尅谓之体重用轻');
    expect(src).toContain('限主受克得重');
  });
  it('r6 总评置于 return 前（顺序性）', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(src.indexOf('命好不如限好')).toBeGreaterThan(src.indexOf('体用俱生'));
  });
  it('r7 台账 B2211（七百六十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2211（七百六十六');
  });
});
