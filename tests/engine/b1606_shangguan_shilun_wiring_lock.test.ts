/**
 * B1606 永久锁：伤官十论接线链（B1605 引擎 → bazi_runner → processor → explorer）
 * 配方同 B1602（六亲说链路）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import { calculateBazi, type BaziChart } from '../../src/engine/bazi/bazi_engine';

const chart = calculateBazi('1905-03-15 08:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as BaziChart;

describe('B1606 伤官十论接线锁', () => {
  it('锁1 runner 源码调用 assessShangguanShilun', () => {
    const src = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
    expect(src).toContain('assessShangguanShilun');
    expect(src).toContain('shangguanShilunResult');
  });

  it('锁2 processor 透传 + explorer 键映射', () => {
    const p = readFileSync('src/engine/processor.ts', 'utf-8');
    expect(p).toContain('shangguanShilunResult');
    const e = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
    expect(e).toContain("['shangguanShilunResult', '伤官十论（神峰通考）']");
  });

  it('锁3 end-to-end：runner 真实产出（癸日主伤官怕见官判据在场）', () => {
    const result = runBazi(chart, new Date('1905-03-15T08:00:00'), 'male', 116.4, 39.9);
    const r = result.shangguanShilunResult;
    expect(r?.entries).toBeTruthy();
    expect(r!.entries[0].dayGan).toBe('癸');
    expect(r!.entries[0].unfavorable[0]).toContain('怕见官');
  });
});
