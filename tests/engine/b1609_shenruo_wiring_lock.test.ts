/**
 * B1609 永久锁：身弱论接线链（B1608 引擎 → bazi_runner → processor → explorer）
 * 配方同 B1602/B1606。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import { calculateBazi, type BaziChart } from '../../src/engine/bazi/bazi_engine';

const chart = calculateBazi('1905-03-15 08:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as BaziChart;

describe('B1609 身弱论接线锁', () => {
  it('锁1 runner 源码调用 assessShenruoLun', () => {
    const src = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
    expect(src).toContain('assessShenruoLun');
    expect(src).toContain('shenruoResult');
  });

  it('锁2 processor 透传 + explorer 键映射', () => {
    const p = readFileSync('src/engine/processor.ts', 'utf-8');
    expect(p).toContain('shenruoResult');
    const e = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
    expect(e).toContain("['shenruoResult', '身弱论（神峰通考）']");
  });

  it('锁3 end-to-end：runner 真实产出 shenruoResult（无命中时 rules 为空数组）', () => {
    const result = runBazi(chart, new Date('1905-03-15T08:00:00'), 'male', 116.4, 39.9);
    const r = result.shenruoResult;
    expect(r).toBeTruthy();
    expect(Array.isArray(r!.rules)).toBe(true);
    expect(r!.ruleBasis).toBe('神峰通考·身弱论');
  });
});
