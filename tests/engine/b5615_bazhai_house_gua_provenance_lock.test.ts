/**
 * B5615 —— **宅卦静默兜底**：坐山未解析时，游年九星是按「坎宅」推演的
 *
 * 现场：`buildBazhaiChart` 里 `MOUNTAIN_TO_GUA[sitting] || '坎'` **没有留痕**
 * （`getHouseType` 有，B3859），于是同一份报告里：
 *   - `details.houseGua` 显示「未知」（外层 `|| '未知'`）；
 *   - 而 `chart.stars` 八卦方位 + `isMatch`（宅命相配 ±20/-15 分）全按**坎宅**算出；
 *   - 面板/导出遇到「未知」直接**整项隐藏** ⇒ 读者连"这盘是按坎推的"都看不到。
 *
 * 本锁：①推定必须留痕（`bazhaiGuaFallbacks` 有 houseGua 一条）；
 * ②`houseGuaProvenance.assumed` 为真；③文案必须写「按坎宅推演」而不是当事实；
 * ④合法 24 山不得出现推定（0 留痕、source=input）；⑤面板/导出同源（同一选择器）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { bazhaiPlugin, bazhaiGuaFallbacks } from '../../src/engine/fengshui/yang/bazhai.ts';
import { buildYangCoreSummary } from '../../src/components/panels/yang/yang_core_summary.ts';
import { isSittingResolved } from '../../src/engine/fengshui/yang/bazhai_residential.ts';
import { calculateAuspiciousPositions } from '../../src/engine/fengshui/yang/auspicious_positions.ts';

const input = (sitting: string) => ({ sitting, facing: '午', ownerBirthYear: 1990, gender: 'male' as const });

function summarize(sitting: string) {
  const r = bazhaiPlugin.analyze(input(sitting) as never) as {
    details: { houseGua: string; houseGuaProvenance: { source: string; assumed: boolean; assumedSitting: boolean } };
    recommendations: string[];
  };
  const items = buildYangCoreSummary({
    sitting, facing: '午', degree: null,
    results: [{ school: 'bazhai', details: r.details }] as never,
  });
  return { r, houseGuaItem: items.find((i) => i.key === 'houseGua')?.value ?? null };
}

describe('B5615 宅卦推定', () => {
  it('① 非法坐山：houseGua 兜底必须留痕（不再静默落坎）', () => {
    for (const sitting of ['北', '', '未知', '180']) {
      bazhaiGuaFallbacks.length = 0;
      const { r } = summarize(sitting);
      expect(r.details.houseGua).toBe('未知');
      expect(bazhaiGuaFallbacks.some((t) => t.startsWith('houseGua:'))).toBe(true);
      // getHouseType 那条留痕仍在（B3859）
      expect(bazhaiGuaFallbacks.some((t) => t.startsWith('sitting:'))).toBe(true);
    }
  });

  it('② 推定透出：houseGuaProvenance 三字段 + 文案标「按坎宅推演」', () => {
    const { r, houseGuaItem } = summarize('北');
    expect(r.details.houseGuaProvenance).toEqual({ source: 'assumed', assumed: true, assumedSitting: true });
    // 结论仍照算（B4075 口径：不改判据），但必须标推定
    expect(r.recommendations[0]).toContain('坐山未解析，宅卦按坎宅推演');
    expect(houseGuaItem).toBe('未知（按坎宅推演）');
  });

  it('③ 合法 24 山：不产生任何推定（0 留痕 / source=input / 不出现「推演」）', () => {
    for (const sitting of ['子', '午', '卯', '酉', '艮', '巽']) {
      bazhaiGuaFallbacks.length = 0;
      const { r, houseGuaItem } = summarize(sitting);
      expect(bazhaiGuaFallbacks).toEqual([]);
      expect(r.details.houseGuaProvenance).toEqual({ source: 'input', assumed: false, assumedSitting: false });
      expect(r.recommendations.join('')).not.toContain('推演');
      expect(houseGuaItem).toBe(r.details.houseGua);
      expect(houseGuaItem).not.toBe('未知');
    }
  });

  it('③b 另一条八宅链（户型标记摘要）同样不许把兜底当事实', () => {
    const plan = { dimensions: { width: 10, height: 10 } } as never;
    const base = { facing: '午', birthYear: 1990, gender: 'male' as const, currentYear: 2025, currentMonth: 6 };
    const bad = calculateAuspiciousPositions(plan, { ...base, sitting: '北' } as never);
    expect(bad.summary).toContain('宅卦未知（按坎宅推演）');
    expect(bad.summary).not.toContain('宅卦坎(东四宅)');
    expect(bad.summary).toContain('坐山未解析，宅卦按坎宅推演');
    const good = calculateAuspiciousPositions(plan, { ...base, sitting: '子' } as never);
    expect(good.summary).toContain('宅卦坎(东四宅)');
    expect(good.summary).not.toContain('推演');
    // 只读判定：合法 24 山为真，非法为假
    expect(isSittingResolved('子')).toBe(true);
    expect(isSittingResolved('北')).toBe(false);
  });

  it('④ 面板与导出同源：报告/PDF 都走 buildYangCoreSummary（不许各写一份）', () => {
    const panel = fs.readFileSync('src/components/panels/yang/YangResultsPanel.tsx', 'utf8');
    const report = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    const pdf = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    for (const [name, src] of [['面板', panel], ['报告', report], ['PDF', pdf]] as const) {
      expect(src.includes('buildYangCoreSummary') || src.includes('coreSummaryHtml'), `${name} 未走宅盘速览单一选择器`).toBe(true);
    }
  });
});
