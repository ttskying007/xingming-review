/**
 * B1611 永久锁：金不换骨髓歌接线链（B1610 引擎 → bazi_runner → processor → explorer）
 * 配方同 B1602/B1606/B1609。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import { calculateBazi, type BaziChart } from '../../src/engine/bazi/bazi_engine';

const chart = calculateBazi('1905-03-15 08:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as BaziChart;

describe('B1611 金不换接线锁', () => {
  it('锁1 runner 源码调用 assessJinbuhuanGusui', () => {
    const src = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
    expect(src).toContain('assessJinbuhuanGusui');
    expect(src).toContain('jinbuhuanResult');
  });

  it('锁2 processor 透传 + explorer 键映射', () => {
    const p = readFileSync('src/engine/processor.ts', 'utf-8');
    expect(p).toContain('jinbuhuanResult');
    const e = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
    expect(e).toContain("['jinbuhuanResult', '金不换骨髓歌（神峰通考）']");
  });

  it('锁3 end-to-end：1905-03-15 癸丑日主→癸丑提命中（B1614 全覆盖后）', () => {
    const result = runBazi(chart, new Date('1905-03-15T08:00:00'), 'male', 116.4, 39.9);
    const r = result.jinbuhuanResult;
    expect(r).toBeTruthy();
    expect(r!.ruleBasis).toBe('神峰通考·金不换骨髓歌断');
    expect(r!.coverageNote).toContain('全覆盖');
    expect(r!.rules).toHaveLength(1);
    expect(r!.rules[0].id).toBe('癸月卯提');
  });
});
