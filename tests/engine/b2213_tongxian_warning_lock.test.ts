/**
 * B2213 锁：星学大成童限段比对 X10
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXianlun } from '../../src/engine/qizheng/qizheng_xianlun';
import type { AstroChart } from '../../src/engine/types';

const mkStar = (name: string, palaceName: string) => ({ name, palaceName }) as any;
const chart = {
  isDaytime: false,
  mingGongName: '子',
  stars: { t1: mkStar('土星', '子') },
} as unknown as AstroChart;
const pick = (ns: { rule: string }[]) => ns.filter((n) => n.rule === '童限段警示');

describe('B2213 童限段比对 X10', () => {
  it('r1 首段 startAge<10 → 童限段警示', () => {
    const ns = pick(assessXianlun(chart, [{ startAge: 7, endAge: 9, palaceName: '子' }]));
    expect(ns).toHaveLength(1);
    expect(ns[0].verdict).toContain('童限段不作发福吉凶论');
  });
  it('r2 首段 startAge=10 → 无警示', () => {
    expect(pick(assessXianlun(chart, [{ startAge: 10, endAge: 19, palaceName: '子' }]))).toHaveLength(0);
  });
  it('r3 空序列 → 无任何注记', () => {
    expect(assessXianlun(chart, [])).toHaveLength(0);
  });
  it('r4 引语逐字', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8')).toContain('一凡大小限以生日后交神煞禄贵以冬至日后交命宫行度九嵗以前在童限至十嵗上本生度起行');
  });
  it('r5 X10 先于 X9 总评（顺序性）', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(src.indexOf('童限段警示')).toBeLessThan(src.indexOf('命好不如限好'));
  });
  it('r6 前批 X9 存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8')).toContain('一看生平行限如何如人一生命好身吉若行限不好却不作发福论之');
  });
  it('r7 台账 B2213（七百六十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2213（七百六十八');
  });
});
