/**
 * B1602 永久锁：神峰通考·六亲说接线链（B1601 引擎 → bazi_runner → 报告 explorer）
 *
 * ①bazi_runner 调用 assessLiuqinShenfeng 并产出 liuqinShenfengResult；
 * ②ReportDataExplorerSection 键名映射含「六亲说（神峰通考）」；
 * ③end-to-end：真实 runner 跑 1905-03-15 造，结果域含年宫祖宗判据。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import { calculateBazi, type BaziChart } from '../../src/engine/bazi/bazi_engine';

const chart1602 = calculateBazi('1905-03-15 08:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as BaziChart;

describe('B1602 六亲说接线锁', () => {
  it('锁1 bazi_runner 源码调用 assessLiuqinShenfeng', () => {
    const src = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
    expect(src).toContain('assessLiuqinShenfeng');
    expect(src).toContain('liuqinShenfengResult');
  });

  it('锁2 explorer 键映射含六亲说标签', () => {
    const src = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
    expect(src).toContain("['liuqinShenfengResult', '六亲说（神峰通考）']");
  });

  it('锁3 end-to-end：runner 真实产出六亲说判据', () => {
    const result = runBazi(chart1602, new Date('1905-03-15T08:00:00'), 'male', 116.4, 39.9);
    expect(result.liuqinShenfengResult?.rules).toBeTruthy();
    expect(result.liuqinShenfengResult!.rules.some((x) => x.domain === '年宫祖宗' && x.hit)).toBe(true);
  });
});
