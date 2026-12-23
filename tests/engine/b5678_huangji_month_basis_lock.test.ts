/**
 * B5678（复审 §03 皇极）—— 月卦语义**随结果声明**：不是任意流月卦；
 * 同一出生输入跨年，月卦子项不变（因为它只按目标月/出生日/出生时投影）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateHuangji } from '../../src/engine/huangji/huangji_engine.ts';

const birth = {
  birthYear: 1984, birthMonth: 12, birthDay: 10, birthHour: 10,
  yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
  dayGan: '戊', dayZhi: '寅', hourGan: '丁', hourZhi: '巳', gender: '女',
} as never;

describe('B5678 · 皇极月卦声明', () => {
  it('结果带 monthGuaBasis，明确不支持任意流月', () => {
    const r: any = calculateHuangji(birth, 2026);
    expect(r.monthGua).toBeTruthy();
    expect(r.monthGuaBasis?.semantics).toContain('target-year');
    expect(r.monthGuaBasis?.targetYearIgnoredInMonthSeq).toBe(true);
    expect(r.monthGuaBasis?.arbitraryMonthlySupported).toBe(false);
    expect(r.monthGuaBasis?.note).toContain('不是任意流月卦');
  });

  it('同一出生输入换 targetYear ⇒ 月卦不变（语义自证）', () => {
    const a: any = calculateHuangji(birth, 2020);
    const b: any = calculateHuangji(birth, 2031);
    expect(a.monthGua).toBe(b.monthGua);
  });

  it('UI 显示「值月卦（投影）」并带 title 说明', () => {
    const s = readFileSync('src/components/visualizations/HexagramVisualization.tsx', 'utf8');
    expect(s).toContain('值月卦');
    expect(s).toContain('（投影）');
    expect(s).toContain('data-testid="huangji-month-gua-basis"');
    expect(s).toContain('不是任意流月卦');
  });
});
