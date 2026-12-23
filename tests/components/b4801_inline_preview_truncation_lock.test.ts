/**
 * B4801 —— 三处**行内预览**静默截断 + 判据漏掉「转义省略号」。
 *
 * 现场：
 * 1. `ComprehensiveReportPanel` 流年行内神煞预览 `(ar.shenshaActive ?? []).slice(0, 4).join("、")` ——
 *    该年有 6 个神煞时只显示 4 个且不说明（B4746/B4747 的"行内预览"同族）；
 * 2. `NumerologyPanel` 寿元扫描 `hits.slice(0, 3)`（B516 混天二期）与皇极「一爻变之卦」`singleChanges.slice(0, 3)`
 *    同样只列前 3 且无提示；
 * 3. **判据侧**：`LifecyclePanel` 三处交叉校验写成 `{x.slice(0, 16)}{x.length > 16 ? "\u2026" : ""}`，
 *    源码里是**转义形式** `\u2026`，而豁免标记只认 U+2026 字面量 ⇒ 三处已标注的被判成未标注。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('B4801 行内预览截断可见 + 转义省略号', () => {
  it('① 流年神煞行内预览必须给出总数', () => {
    const src = read('src/components/panels/ComprehensiveReportPanel.tsx');
    expect(src).toContain('slice(0, 4).join("、")');
    expect(src).toContain('（共 ${(ar.shenshaActive ?? []).length} 个，列前 4）');
    // 反证：只有 slice+join 而没有"共 N"就是静默截断
    const line = src.split('\n').find((l) => l.includes('slice(0, 4).join("、")')) ?? '';
    expect(line.length).toBeGreaterThan(0);
    expect(src).toContain('ar.shenshaActive ?? []).length > 4');
  });

  it('② 寿元扫描 / 一爻变之卦 超 3 条必须自曝', () => {
    const src = read('src/components/panels/NumerologyPanel.tsx');
    expect(src).toContain('data-testid="shouming_scan_more"');
    expect(src).toContain('…共 {shaoziResult.shoumingScan.hits.length} 个寿元命中，已列前 3 个');
    expect(src).toContain('data-testid="guabian_changes_more"');
    expect(src).toContain('…共 {huangjiResult.guaBian.singleChanges.length} 个变卦，已列前 3 个');
    // 条件与 N 一致
    expect(src).toContain('shaoziResult.shoumingScan.hits.length > 3');
    expect(src).toContain('huangjiResult.guaBian.singleChanges.length > 3');
  });

  it('③ 判据：`\\u2026`（转义省略号）也算截断可见 —— 反证：只有 U+2026 字面量时必须报', async () => {
    const { EXEMPT_MARKERS, findUnmarkedSlices } = await import('../../scripts/lib/truncation_visibility.mjs');
    // 标记表里必须同时有"字面量"和"转义形式"两种
    expect(EXEMPT_MARKERS).toContain('…');
    expect(EXEMPT_MARKERS.some((m: string) => m.includes('u2026'))).toBe(true);

    const escaped = '{a.slice(0, 16)}{a.length > 16 ? "\\u2026" : ""}';
    expect(findUnmarkedSlices(escaped, 'x.tsx', {})).toHaveLength(0);
    // 反证：完全没有省略号时（哪怕同样有 length 判断）仍必须报
    expect(findUnmarkedSlices('{a.slice(0, 16)}{a.length > 16 ? "" : ""}', 'x.tsx', {})).toHaveLength(1);
  });

  it('④ 真源码复核：`LifecyclePanel` 三处交叉校验不再被误报', async () => {
    const { findUnmarkedSlices } = await import('../../scripts/lib/truncation_visibility.mjs');
    const src = read('src/components/panels/LifecyclePanel.tsx');
    const hits = findUnmarkedSlices(src, 'LifecyclePanel.tsx', {});
    // 该文件里唯一合法的"未标注"是 SummaryCard 那三行（卡片已用 count 显示总数，属另一类）
    const crossValHits = hits.filter((h: any) => /tiebanClause|shaoziClause|qizhengTransit/.test(h.text));
    expect(crossValHits).toHaveLength(0);
  });
});
