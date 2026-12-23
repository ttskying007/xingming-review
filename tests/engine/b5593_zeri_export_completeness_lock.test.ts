/**
 * B5593 —— **择日报告此前完全没有导出**；用户要求「导出 PDF/WORD 要完整，所有内容都要导出」
 *
 * 现状（本批前）：`FengshuiOpenDatePanel` 只有面板，面板只列前 15 / 各派前 10；
 * 引擎 `candidates` 也是 `slice(0,15)`、`methodResults[].candidates` 是 `slice(0,10)`
 * —— 导出层拿不到完整数据。
 *
 * 本批：
 *  - 引擎补 `ComprehensiveResult.allCandidates` 与 `MethodResult.allCandidates`（未截断）；
 *  - 新 `src/utils/zeri_report_content.ts`：21 章完整报告（概况/全部 N 日/家属/古籍依据/
 *    各派全部候选/冲突/口径），复用 `report_html` 主题与三格式导出；
 *  - 面板加「导出完整报告：HTML / WORD / PDF」（PDF 失败降级 window.print）；
 *  - 导出闸门（`audit_export_text_leaks`）加"择日"组：31/31 日、16 派章、0 截断话术。
 *
 * 本锁：①引擎全量（31 日 / 16 派 / 每派 31 条）②报告章数与内容完整（每个日期都在、无"列前"）
 * ③导出选项可直接喂 report_export_v2 ④面板有导出入口且用同一份构建器 ⑤闸门覆盖择日。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { comprehensiveSelection } from '../../src/engine/date_selection/index.ts';
import { buildZeriSections, buildZeriReportOptions } from '../../src/utils/zeri_report_content.ts';

const CTX = {
  ownerBazi: {
    year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' },
    day: { stem: '庚', branch: '午' }, hour: { stem: '壬', branch: '午' },
  },
  sitting: '子' as const, facing: '午' as const, eventType: '开业' as const,
  yearRange: [2026, 2026] as [number, number], monthRange: [3, 3] as [number, number],
};
const META = {
  eventType: '开业', sitting: '子', facing: '午',
  yearRange: [2026, 2026] as [number, number], monthRange: [3, 3] as [number, number],
  ownerBazi: CTX.ownerBazi, methodNames: [] as string[],
};

describe('B5593 择日完整报告', () => {
  it('① 引擎给全量：31 天综合 + 每派 31 条（面板仍只拿前 15/前 10）', () => {
    const r = comprehensiveSelection(CTX);
    expect(r.totalDays).toBe(31);
    expect(r.allCandidates?.length).toBe(31);
    expect(r.candidates.length).toBe(15);
    expect(r.methodResults.length).toBeGreaterThanOrEqual(16);
    for (const m of r.methodResults) {
      expect(m.allCandidates?.length, `${m.methodId} 缺全量`).toBe(31);
      expect(m.candidates.length).toBe(10);
    }
  });

  it('② 报告完整：全部 31 个日期都在、每派一章、无"列前"截断话术', () => {
    const r = comprehensiveSelection(CTX);
    const sections = buildZeriSections(r, { ...META, methodNames: r.methodResults.map((m) => m.methodName) });
    expect(sections.length).toBeGreaterThanOrEqual(20);
    const html = sections.map((s) => s.bodyHtml).join('');
    const dates = new Set([...html.matchAll(/2026-03-\d\d/g)].map((m) => m[0]));
    expect(dates.size).toBe(31);
    const methodSections = sections.filter((s) => s.id.startsWith('zeri_method_'));
    expect(methodSections.length).toBe(r.methodResults.length);
    expect(html).not.toMatch(/列前\s*\d+/);
    // 必备内容块
    expect(sections.map((s) => s.id)).toEqual(expect.arrayContaining([
      'zeri_overview', 'zeri_ranking', 'zeri_classics', 'zeri_conflicts', 'zeri_disclaimer',
    ]));
    expect(html).toContain('《協紀辨方書》');
    expect(html).toContain('不计分');
  });

  /**
   * B5599 —— **逐日详批**：31 天每一天都要有「综合分析 + 推荐时辰（全量）+ 条文 + 家属提示」，
   * 排名表还要带 **时柱** 与 **命中流派名**（旧版只有数量）。
   */
  it('②b 逐日详批：31/31 天有分析与时序表；排名表含时柱与流派名', () => {
    const r = comprehensiveSelection(CTX);
    const sections = buildZeriSections(r, { ...META, methodNames: r.methodResults.map((m) => m.methodName) });
    const html = sections.map((s) => s.bodyHtml).join('');
    expect(sections.some((s) => s.id === 'zeri_daily')).toBe(true);
    expect((html.match(/综合分析：/g) ?? []).length).toBe(31);
    expect((html.match(/推荐时辰（\d+ 个/g) ?? []).length).toBe(31);
    // 排名表：时柱列 + 命中流派名（形如 `3：三合择日、三元择日`）
    const ranking = sections.find((s) => s.id === 'zeri_ranking')!;
    expect(ranking.bodyHtml).toContain('时柱');
    expect(ranking.bodyHtml).toMatch(/\d+：/);
  });

  it('③ 导出选项可直接喂三格式导出（title/subtitle/meta/sections/generatedAt）', () => {
    const r = comprehensiveSelection(CTX);
    const opts = buildZeriReportOptions(r, META);
    expect(opts.title).toContain('择日报告');
    expect(opts.subtitle).toContain('择日');
    expect(opts.sections.length).toBeGreaterThanOrEqual(20);
    expect(opts.sections.every((s) => s.id && s.title && typeof s.bodyHtml === 'string')).toBe(true);
    expect(opts.meta?.length).toBeGreaterThanOrEqual(4);
    expect(opts.generatedAt).toBeTruthy();
    expect(opts.disclaimer).toContain('民俗');
  });

  it('④ 面板有导出入口，且与报告构建器同源（不另写一份内容）', () => {
    const src = fs.readFileSync('src/components/panels/FengshuiOpenDatePanel.tsx', 'utf8');
    expect(src).toContain('buildZeriReportOptions');
    expect(src).toContain('exportReport');
    expect(src).toContain('data-testid="zeri_export_bar"');
    // testid 由模板拼出（`data-testid={`zeri_export_${fmt}`}`）
    expect(src).toContain('data-testid={`zeri_export_${fmt}`}');
    expect(src).toContain("(['html', 'word', 'pdf'] as const)");
    // 降级路径：PDF 失败要能落到打印
    expect(src).toContain('window.print()');
  });

  it('⑤ 导出闸门已覆盖择日（真跑引擎，31/31 日 + 派章数 + 截断话术 0）', () => {
    const gate = fs.readFileSync('scripts/audit_export_text_leaks.mjs', 'utf8');
    expect(gate).toContain("key: 'zeri'");
    expect(gate).toContain('zeriTruncationPhrases');
    expect(gate).toContain('zeriMethodSections');
  });
});
