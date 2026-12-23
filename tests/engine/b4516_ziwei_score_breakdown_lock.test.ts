/**
 * B4516 —— 紫微「综合分」只有总分、没有构成（用户"论证不够"的紫微侧）
 *
 * `calculateOverallScoreBreakdown()` 早就算出 weightedScores（命30/身15/财15/官15/其他25），
 * 但面板只显示总分、导出也没有。本批把构成**原样展示**（不改任何评分）。
 *
 * 判据：①权重和为 1，且贡献 = 得分×权重（与引擎函数逐项一致）；
 * ②面板与导出都渲染该构成；③反证：总分仍等于公式结果（展示不改变评分）。
 */
import { describe, it, expect, vi } from 'vitest';
/**
 * B5044 —— **文件级超时**：本文件要 `compileFullReport()`（冷启动含 tsx 编译 + 引擎加载）。
 * 实测单跑 **31s**（transform 16.9s），在 `--shard` 并行下会顶到全局 60s 上限 ⇒ 偶发假红
 * （B5043 整片 1 红、单跑 3/3 绿）。按 B3897/B4497 的先例给文件级 150s，**不改全局阈值**。
 */
vi.setConfig({ testTimeout: 150_000 });
import fs from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { calculateOverallScoreBreakdown } from '../../src/engine/ziwei/ziwei_scoring';
import { buildSectionBlocks } from '../../src/utils/report_section_content';

const PANEL = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');
const CONTENT = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');

describe('B4516 紫微综合分构成', () => {
  it('① 权重和为 1，贡献 = 得分×权重', async () => {
    const report: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const z = report.ziweiChart;
    const bd = calculateOverallScoreBreakdown(z);
    const wsum = bd.weightedScores.reduce((s, w) => s + w.weight, 0);
    expect(wsum).toBeCloseTo(1, 6);
    for (const w of bd.weightedScores) {
      // 引擎把 contribution 取到 1 位小数 ⇒ 容差 0.1（不是"算错了"）
      expect(Math.abs(w.contribution - w.score * w.weight)).toBeLessThanOrEqual(0.1);
    }
    // 总分 = Σ贡献（四舍五入后）
    const sum = bd.weightedScores.reduce((s, w) => s + w.contribution, 0);
    expect(Math.abs(bd.totalScore - sum)).toBeLessThan(1.5);
  });

  it('② 面板与导出都渲染构成（导出**读报告**，不许 import 引擎，B4518c/b3006）', () => {
    expect(PANEL).toContain('data-testid="ziwei_score_breakdown"');
    expect(PANEL).toContain('overallBase.weightedScores');
    expect(CONTENT).toContain('综合分构成');
    expect(CONTENT).toContain('scoreBreakdown');
    // 反证：导出侧不得 import 紫微引擎（会把 engine-ziwei 拉进 ExportPanel 闭包）
    expect(CONTENT).not.toContain("from '../engine/ziwei/ziwei_scoring.ts'");
  });

  it('③ 反证：导出渲染的构成与引擎函数一致（同源，不许手写第二份）', async () => {
    const report: any = compileFullReport('1985-02-03T23:10:00', 116.4, 39.9, {}, '+08:00', 'female');
    const bd = calculateOverallScoreBreakdown(report.ziweiChart);
    const blocks = buildSectionBlocks({
      sections: [{ id: 'ziwei', title: 'ziwei', category: 'mingli', componentKey: 'ziwei', defaultEnabled: true, estimatedPages: 1 }],
      mingli: { report },
      yang: { data: null },
      yin: { data: null },
    } as never);
    const html = blocks.map((b: any) => String(b.bodyHtml ?? '')).join(String.fromCharCode(10));
    expect(html).toContain('综合分构成');
    for (const w of bd.weightedScores) {
      expect(html, `${w.name} 权重应出现在导出里`).toContain(`${Math.round(w.weight * 100)}%`);
    }
  });
});
