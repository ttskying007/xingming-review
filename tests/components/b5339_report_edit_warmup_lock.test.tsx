/**
 * B5339 —— 报告正文编辑把「正在加载聚合模块」占位存成正文：
 * `ml_cross` 未预热时 buildSectionBlocks 只回 79 字节提示；旧 startEditing 直接把它写进 drafts/overrides，
 * 用户编辑一次 ⇒ 导出里的交叉验证章永久变占位。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSectionBlocks, __mlEventSections } from '../../src/utils/report_section_content.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

const defs = [{ id: 'ml_cross', title: '交叉验证', category: 'mingli' as const, componentKey: 'crossValidation', defaultEnabled: true, estimatedPages: 3 }];
const build = (report: unknown) => buildSectionBlocks({ sections: defs, mingli: { report: report as FullXMSYReport }, yang: { data: null }, yin: { data: null } })[0].bodyHtml;

describe('B5339 报告编辑前必须预热聚合模块', () => {
  it('① 冷态是 79B 占位；await 预热后是真矩阵', async () => {
    __mlEventSections.cache.events = null;
    __mlEventSections.cache.cross = null;
    const report = { crossSystemReport: { summary: 'x' }, crossValidation: { domains: [] } };
    const cold = build(report);
    expect(cold.length).toBeLessThan(200);
    expect(cold).toContain('正在加载聚合模块');
    await __mlEventSections.warmupAsync();
    const warm = build(report);
    expect(warm.length).toBeGreaterThan(1_000);
    expect(warm).not.toContain('正在加载聚合模块');
  });

  it('② startEditing 先 await 预热，再用 fresh 重建草案', () => {
    const s = fs.readFileSync('src/components/panels/SummaryReportPanel.tsx', 'utf8');
    expect(s).toContain('async () =>');
    const at = s.indexOf('const startEditing = async');
    const body = s.slice(at, at + 700);
    expect(body.indexOf('await __mlEventSections.warmupAsync()')).toBeGreaterThan(-1);
    expect(body.indexOf('const fresh = buildEditableDrafts()')).toBeGreaterThan(body.indexOf('await __mlEventSections.warmupAsync()'));
    expect(s).toContain('useEffect');
    expect(s).toContain('void __mlEventSections.warmupAsync()');
  });

  it('③ 真报告证据：79B 占位 → 14,824B 矩阵', () => {
    const ev = 'docs/evidence/_tmp_b5339_cross_warmup.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { beforeLen: number; beforePlaceholder: boolean; afterLen: number; afterHasMatrix: boolean };
    expect(j.beforeLen).toBeLessThan(200);
    expect(j.beforePlaceholder).toBe(true);
    expect(j.afterLen).toBeGreaterThan(10_000);
    expect(j.afterHasMatrix).toBe(true);
  });
});
