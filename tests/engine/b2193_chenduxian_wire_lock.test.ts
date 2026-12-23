/**
 * B2193 锁：辰度限安命十二宫论接线（B398/B1321 候选设施 → 消费）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessChenDuxianAnming, CHENDUXIAN_SHIERGONG_ANMING } from '../../src/engine/qizheng/qizheng_chenduxian_anming_xingxue.ts';

describe('B2193 安命十二宫论接线', () => {
  it('1.1 十二宫表完整性', () => {
    expect(CHENDUXIAN_SHIERGONG_ANMING.length).toBe(12);
    expect(CHENDUXIAN_SHIERGONG_ANMING.map((e) => e.palace).join('')).toBe('子丑寅卯辰巳午未申酉戌亥');
  });
  it('1.2 午宫命中（柳四至八端门贵土）', () => {
    const r = assessChenDuxianAnming({ mingGongName: '午宫' });
    expect(r.length).toBe(1);
    expect(r[0].quote).toContain('柳四度至柳八度');
  });
  it('1.3 提取兼容括号宫名', () => {
    expect(assessChenDuxianAnming({ mingGongName: '命宫(未)' }).length).toBe(1);
  });
  it('1.4 空宫名不命中', () => {
    expect(assessChenDuxianAnming({}).length).toBe(0);
  });
  it('2.1 接线存续（processor_natal + types）', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('assessChenDuxianAnming');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('chenDuxianAnmingNotes');
  });
  it('2.2 台账 B2193（七百四十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2193（七百四十八');
  });
});
