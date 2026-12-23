/**
 * B2191 锁：命海二星喬庙宿位接线（B1315 候选设施 → 消费）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMinghaiQiaomiao, MINGHAI_QIAOMIAO_ENTRIES } from '../../src/engine/qizheng/qizheng_miao_table.ts';

describe('B2191 喬庙宿位接线', () => {
  it('1.1 昼生火星参宿命中', () => {
    const r = assessMinghaiQiaomiao({ stars: { '火星': { name: '火星', mansionName: '参' } }, isDaytime: true } as any);
    expect(r.length).toBe(1);
    expect(r[0].quote).toContain('晝火參');
    expect(r[0].dayNight).toBe('昼');
  });
  it('1.2 夜生土星角宿命中', () => {
    const r = assessMinghaiQiaomiao({ stars: { '土星': { name: '土星', mansionName: '角' } }, isDaytime: false } as any);
    expect(r.length).toBe(1);
    expect(r[0].quote).toContain('夜土角');
    expect(r[0].dayNight).toBe('夜');
  });
  it('1.3 昼夜错位不命中（昼土/夜火）', () => {
    expect(assessMinghaiQiaomiao({ stars: { '土星': { name: '土星', mansionName: '角' } }, isDaytime: true } as any).length).toBe(0);
    expect(assessMinghaiQiaomiao({ stars: { '火星': { name: '火星', mansionName: '参' } }, isDaytime: false } as any).length).toBe(0);
  });
  it('1.4 宿不在四宿表不命中', () => {
    expect(assessMinghaiQiaomiao({ stars: { '火星': { name: '火星', mansionName: '角' } }, isDaytime: true } as any).length).toBe(0);
  });
  it('1.5 四宿表完整性（昼火/夜土各4宿）', () => {
    expect(MINGHAI_QIAOMIAO_ENTRIES[0].mansions).toEqual(['参', '轸', '箕', '壁']);
    expect(MINGHAI_QIAOMIAO_ENTRIES[1].mansions).toEqual(['角', '斗', '井', '奎']);
  });
  it('2.1 接线存续（processor_natal + types）', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('assessMinghaiQiaomiao');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengQiaomiaoNotes');
  });
  it('2.2 台账 B2191（七百四十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2191（七百四十六');
  });
});
