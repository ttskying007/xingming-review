/**
 * B1088 永久测试：过峡束气摘要（F4 gorgeWidthRatio → summarizeGorge → 面板/PDF 直注）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { summarizeGorge } from '../../src/engine/fengshui/yin/dragon_classify.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1088 过峡束气摘要', () => {
  it('三档分档与 gorgeToken 同源（<0.6 蜂腰 / <0.8 束气偏窄 / ≥0.8 正常）', () => {
    const a = summarizeGorge(0.55)!;
    expect(a.grade).toBe('蜂腰');
    expect(a.note).toContain('0.55');
    expect(a.note).toContain('蜂腰');
    expect(summarizeGorge(0.7)!.grade).toBe('束气偏窄');
    expect(summarizeGorge(0.85)!.grade).toBe('正常');
    // 分档与过峡分档条文三档一致（同源锁；B5334：用户文案不再写函数名）
    expect(a.note).toContain('与过峡分档条文同源');
  });

  it('无数据/非有限值 → null（诚实省略）', () => {
    expect(summarizeGorge(undefined)).toBeNull();
    expect(summarizeGorge(NaN)).toBeNull();
  });

  it('接线锁：接口字段/装配/面板/PDF；advisory-only（无评分副作用）', () => {
    const src = read('src/engine/fengshui/yin/dragon_classify.ts');
    expect(src).toContain('gorgeSummary: GorgeSummary | null;');
    expect(src).toContain('summarizeGorge(vein.gorgeWidthRatio)');
    expect(read('src/components/panels/yin/YinResultsPanel.tsx')).toContain('gorgeSummary.note');
    expect(read('src/utils/fengshui_pdf_export.ts')).toContain('gorgeSummary');
    const i = src.indexOf('export function summarizeGorge');
    const seg = src.slice(i, i + 700);
    expect(seg).not.toMatch(/\.score|\.sort\(/);
  });
});
