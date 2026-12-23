/**
 * B1089 永久测试：剥换摘要（bohuan 台阶跌落 → summarizeBohuan → 面板/PDF 直注）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { summarizeBohuan } from '../../src/engine/fengshui/yin/dragon_classify.ts';
import type { BohuanPoint } from '../../src/engine/fengshui/yin/dragon_classify.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');
const bp = (drop: number): BohuanPoint => ({ position: [10, 10], elevBefore: 500, elevAfter: 500 - drop, drop, confidence: 0.8 });

describe('B1089 剥换摘要', () => {
  it('多段：计数/累计跌落/最大跌落；note 含出处语义与 advisory 标注', () => {
    const s = summarizeBohuan([bp(40), bp(25), bp(60)])!;
    expect(s.count).toBe(3);
    expect(s.totalDropMeters).toBe(125);
    expect(s.maxDropMeters).toBe(60);
    expect(s.note).toContain('剥换 3 处');
    expect(s.note).toContain('累计跌落 125m');
    expect(s.note).toContain('最大 60m');
    expect(s.note).toContain('不评分');
  });

  it('空数组 → null（诚实省略）', () => {
    expect(summarizeBohuan([])).toBeNull();
  });

  it('接线锁：接口字段/装配/面板/PDF；advisory-only', () => {
    const src = read('src/engine/fengshui/yin/dragon_classify.ts');
    expect(src).toContain('bohuanSummary: BohuanSummary | null;');
    expect(src).toContain('summarizeBohuan(bohuan)');
    expect(read('src/components/panels/yin/YinResultsPanel.tsx')).toContain('bohuanSummary.note');
    expect(read('src/utils/fengshui_pdf_export.ts')).toContain('bohuanSummary');
    const i = src.indexOf('export function summarizeBohuan');
    expect(src.slice(i, i + 700)).not.toMatch(/\.score|\.sort\(/);
  });
});
