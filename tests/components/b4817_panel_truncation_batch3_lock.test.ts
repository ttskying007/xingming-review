import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4817 —— 面板截断可见性第三批（门店 / 综合报告 / 阴宅地图 / 命例对比）
 *
 * 棘轮 77 → 62（清 15 处），分两类：
 * ① **真展示**（6 处）：开业吉日、综合报告三处（亮点/挑战/古籍引用）、阴宅过峡、命例对比《千里命稿》；
 * ② **非展示**（9 处，写 `trunc-ok` 理由）：门店诊断样本（每类采样，counts 给全量）、
 *    门店建筑/塔类**检测输入配额**、命例对比 3 处 **AI 提示词上下文**。
 *
 * 关键教训（同 B4816）：**提示放太远等于没放** —— 门店那处第一版放在 `map` 之后（距 slice 28 行），
 * 超出审计 ±14 行窗口；且「第 2/13 处」这种写法不匹配标记表（要「共 N」/「列前」）。
 */

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B4817 面板截断可见性第三批', () => {
  it('① 真展示的 5 处提示都在（门店/综合报告×3/命例对比）', () => {
    const store = read('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    expect(store).toContain('data-testid="store_opening_dates_more"');
    expect(store).toContain('共 {design.openingDates.length} 个吉日，列前 5 个');

    const report = read('src/components/panels/ComprehensiveReportPanel.tsx');
    expect(report).toContain('data-testid="report_phase_highlights_more"');
    expect(report).toContain('data-testid="report_phase_challenges_more"');
    expect(report).toContain('data-testid="report_classical_more"');

    const caseView = read('src/components/panels/case/CaseComparisonView.tsx');
    expect(caseView).toContain('data-testid="case_qianli_more"');
  });

  it('② 反证：门店开业吉日提示必须在 `openingDates.slice(0, 5).map(` **之外**（否则每张卡各渲染一遍）', () => {
    const src = read('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    const mapAt = src.indexOf('{design.openingDates.slice(0, 5).map((d: any, i: number) => (');
    const noteAt = src.indexOf('data-testid="store_opening_dates_more"');
    expect(mapAt).toBeGreaterThan(-1);
    expect(noteAt).toBeGreaterThan(-1);
    expect(noteAt).toBeLessThan(mapAt);
  });

  it('③ 阴宅过峡：popup 里必须写「共 N 处」（地图标记没有列表容器，总数只能进 popup）', () => {
    const src = read('src/components/visualizations/TerrainMap.tsx');
    expect(src).toContain('共 ${gorgeTotal} 处，最近 5 处');
    // 反证：只写「第 k/N 处」不匹配标记表（B4817 第一版就是这样，棘轮没降）
    expect(src).not.toContain('第 ${gi + 1}/${gorgeTotal} 处');
  });

  it('④ 非展示项都写了 `trunc-ok` 理由（门店：采样函数头 1 + 配额 2；命例对比 prompt 3）', () => {
    const store = read('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    // 5 类采样共用函数头那一处理由（审计按 ±14 行窗口判定，故一处覆盖五处）
    const storeOk = (store.match(/trunc-ok:/g) ?? []).length;
    expect(storeOk).toBeGreaterThanOrEqual(3);
    expect(store).toContain('各类只取最近 N 个样本');

    const caseView = read('src/components/panels/case/CaseComparisonView.tsx');
    const caseOk = (caseView.match(/trunc-ok:/g) ?? []).length;
    expect(caseOk).toBeGreaterThanOrEqual(3);
    expect(caseView).toContain('AI 提示词上下文');
  });

  it('⑤ 门店诊断面板必须写清「每类最多 N 条 + 全量计数见上方」（否则把采样当全量）', () => {
    const store = read('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    expect(store).toContain('每类最多 8 条');
    expect(store).toContain('各类全量计数见上方');
  });

  it('⑥ 棘轮基线同步到 31（五处：preflight / b4790 / b4791 / b4815 / b4816）', () => {
    expect(read('scripts/preflight_code_hygiene.mjs')).toContain("PANEL_TRUNC_BASELINE: '0'");
    expect(read('tests/utils/b4791_truncation_precision_lock.test.ts')).toContain("PANEL_TRUNC_BASELINE: '0'");
    expect(read('tests/components/b4790_case_panel_truncation_lock.test.ts')).toContain('toBeLessThanOrEqual(0)');
    expect(read('tests/components/b4815_truncation_marker_regex_lock.test.ts')).toContain('toBeLessThanOrEqual(0)');
    expect(read('tests/components/b4816_panel_truncation_batch_lock.test.ts')).toContain('toBeLessThanOrEqual(0)');
  });

  it('⑦ 真跑审计：未标注 = 0', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs'], { encoding: 'utf8' });
    const m = out.match(/未标注列表截断\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeLessThanOrEqual(0);
  });
});
