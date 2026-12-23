/**
 * B2189 锁：命海度级旺度接线（B1292 候选设施 → 消费）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMinghaiWangdu, isMinghaiWangDegree, MINGHAI_WANGDU_ANCHOR } from '../../src/engine/qizheng/qizheng_miao_table.ts';

describe('B2189 度级旺度接线', () => {
  it('1.1 太阳戌宫19度命中（白羊十九間）', () => {
    const r = assessMinghaiWangdu({ stars: { '太阳': { name: '太阳', longitude: 319, palaceName: '戌' } } } as any);
    expect(r.length).toBe(1);
    expect(r[0].quote).toContain('日據白羊十九間');
    expect(r[0].degInPalace).toBe(19);
  });
  it('1.2 金星亥宫[7,13)段命中', () => {
    expect(isMinghaiWangDegree('金星', '亥', 7)).toBe(true);
    expect(isMinghaiWangDegree('金星', '亥', 12.9)).toBe(true);
    expect(isMinghaiWangDegree('金星', '亥', 13)).toBe(false);
    expect(isMinghaiWangDegree('金星', '亥', 6.9)).toBe(false);
  });
  it('1.3 无命中盘空数组', () => {
    const r = assessMinghaiWangdu({ stars: { '太阳': { name: '太阳', longitude: 300.5, palaceName: '戌' }, '木星': { name: '木星', longitude: 200, palaceName: '巳' } } } as any);
    expect(r.length).toBe(0);
  });
  it('1.4 火星丑宫4/7双点命中', () => {
    expect(isMinghaiWangDegree('火星', '丑', 4)).toBe(true);
    expect(isMinghaiWangDegree('火星', '丑', 7)).toBe(true);
    expect(isMinghaiWangDegree('火星', '丑', 5)).toBe(false);
  });
  it('1.5 语证锚存续（OCR 讹字照录）', () => {
    expect(MINGHAI_WANGDU_ANCHOR).toContain('四典七');
    expect(MINGHAI_WANGDU_ANCHOR).toContain('七典十三前');
  });
  it('2.1 接线存续（processor_natal + types）', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('assessMinghaiWangdu');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengWangduNotes');
  });
  it('2.2 台账 B2189（七百四十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2189（七百四十四');
  });
});
