/**
 * B2205 锁：星学大成行限通则 X6 向明线 / X7 生克线
 */
import { describe, it, expect } from 'vitest';
import { assessXianlun } from '../../src/engine/qizheng/qizheng_xianlun';
import type { AstroChart } from '../../src/engine/types';

const mkStar = (name: string, palaceName: string) => ({ name, palaceName }) as any;
const run = (isDay: boolean, stars: any[], gong = '子') => {
  const chart = {
    isDaytime: isDay,
    mingGongName: '子',
    stars: Object.fromEntries(stars.map((s) => [s.name + '_' + s.palaceName, s])),
  } as unknown as AstroChart;
  return assessXianlun(chart, [{ startAge: 10, endAge: 19, palaceName: gong }]);
};
const pick = (notes: ReturnType<typeof assessXianlun>) =>
  notes.filter((n) => ['行限向明', '行限背明', '行限生我定福', '行限克我定祸'].includes(n.rule));

describe('B2205 行限通则 X6/X7', () => {
  it('r1 夜生+子宫见金星 → 向明', () => {
    const ns = pick(run(false, [mkStar('金星', '子')]));
    expect(ns.some((n) => n.rule === '行限向明' && n.verdict.includes('夜生人见金星'))).toBe(true);
  });
  it('r2 昼生+子宫见太阳 → 向明', () => {
    const ns = pick(run(true, [mkStar('太阳', '子')]));
    expect(ns.some((n) => n.rule === '行限向明' && n.verdict.includes('昼生人见太阳'))).toBe(true);
  });
  it('r3 昼生+子宫独见火星 → 背明警示', () => {
    const ns = pick(run(true, [mkStar('火星', '子')]));
    expect(ns.some((n) => n.rule === '行限背明' && n.verdict.includes('未可以发迹许之'))).toBe(true);
  });
  it('r4 夜生+子宫只见太阳 → 无 X6 注记（语料未述夜生背明）', () => {
    expect(pick(run(false, [mkStar('太阳', '子')]).filter((n) => n.rule.startsWith('行限')))).toHaveLength(0);
  });
  it('r5 子宫(水主) 金生我+土克我 → 定福+定祸', () => {
    const ns = pick(run(true, [mkStar('金星', '子'), mkStar('土星', '子')]));
    expect(ns.some((n) => n.rule === '行限生我定福' && n.verdict.includes('金星'))).toBe(true);
    expect(ns.some((n) => n.rule === '行限克我定祸' && n.verdict.includes('土星'))).toBe(true);
  });
  it('r6 午宫(火主) 见木星 → 木生火定福', () => {
    const ns = pick(run(true, [mkStar('木星', '午')], '午'));
    expect(ns.some((n) => n.rule === '行限生我定福' && n.verdict.includes('木星'))).toBe(true);
  });
  it('r7 引语逐字（含异体「曽」「刼」）', () => {
    const src = require('node:fs').readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(src).toContain('一行限须要向明不背方吉何谓向明夜生人见火金月当限日生人见日木土水炁当限皆谓向明发福可期');
    expect(src).toContain('如日生人不曽见日木土星又皆独见火金月照限行限又经行的煞刼煞阳刃三煞空亡之上未可以发迹许之');
    expect(src).toContain('凡行限遇生我之星定福尅我之星定祸');
  });
  it('r8 台账 B2205 落账', () => {
    expect(require('node:fs').readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2205（七百六十');
  });
});
