/**
 * B4491 —— B4482 把等级改成 `'未定'`、置信度改成 `null` 后，**校准面板的兜底没跟上**
 *
 * 现场（`CalibrationDashboard`）：
 * ```
 * 等级徽标 A→绿 / B→靛 / C→琥珀 / 其它→红   ⇒ '未定' 掉进 else ⇒ **红底「未定等命局」**（读起来像"差"）
 * 置信度 {confidenceScore}%                   ⇒ 渲染成 **「null%」**
 * 标题「五步证据综合考评等等」                  ⇒ 多一个"等等"
 * ```
 * 处置：抽纯函数 `gradeBadge()` / `confidenceText()`：`未定`⇒中性样式 + 「未定（缺回测样本）」；
 * `null`⇒「未定（无回测样本）」，**任何情况下都不出现 `null%`**；A/B/C/D–F 照旧分级。
 *
 * 判据：①A/B/C/D/F 各自配色与文案；②`未定`/`null`/`undefined`/未知 ⇒ **中性**（不得含 rose/red）；
 * ③`confidenceText(null)` 不含 "null"；④面板接线（两处 testid + 两函数调用）；⑤反证：面板里不许再出现
 * `"bg-red-500/15 text-red-400"` 那段旧兜底 / `confidenceScore}%` 直出。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gradeBadge, confidenceText } from '../../src/components/panels/synthesis_grade_badge';

const PANEL = fs.readFileSync('src/components/panels/CalibrationDashboard.tsx', 'utf8');

describe('B4491 综合考评徽标/置信度的 null 兜底', () => {
  it('① A/B/C/D–F 分级配色与文案', () => {
    expect(gradeBadge('A')).toMatchObject({ tone: 'good', text: 'A 等命局' });
    expect(gradeBadge('B').tone).toBe('good');
    expect(gradeBadge('C')).toMatchObject({ tone: 'mid', text: 'C 等命局' });
    for (const g of ['D', 'E', 'F']) expect(gradeBadge(g).tone).toBe('warn');
    expect(gradeBadge('D').text).toBe('D 等命局');
  });

  it('② 未定/缺省/未知 ⇒ 中性样式（不得出现 rose/red）', () => {
    for (const g of ['未定', '', null, undefined, '???']) {
      const b = gradeBadge(g as never);
      expect(b.tone, String(g)).toBe('unknown');
      expect(b.text).toContain('未定');
      expect(b.cls).not.toMatch(/rose|red/);
    }
  });

  it('③ confidenceText：null 不等于 "null%"', () => {
    expect(confidenceText(null)).toBe('未定（无回测样本）');
    expect(confidenceText(undefined)).toBe('未定（无回测样本）');
    expect(confidenceText(Number.NaN)).toBe('未定（无回测样本）');
    expect(confidenceText(60)).toBe('60%');
    expect(confidenceText(59.6)).toBe('60%');
    expect(confidenceText(null)).not.toContain('null');
  });

  it('④ 面板接线（两处 testid + 两个函数）', () => {
    expect(PANEL).toContain('gradeBadge(report.synthesisJudgement.verdictGrade)');
    expect(PANEL).toContain('confidenceText(report.synthesisJudgement.confidenceScore)');
    expect(PANEL).toContain('data-testid="synthesis_grade_badge"');
    expect(PANEL).toContain('data-testid="synthesis_confidence"');
    expect(PANEL).toContain('五步证据综合考评');       // 修掉"等等"
    expect(PANEL).not.toContain('五步证据综合考评等等');
  });

  it('⑤ 反证：旧兜底写法不许复活', () => {
    expect(PANEL).not.toContain('"bg-red-500/15 text-red-400"');
    expect(PANEL).not.toContain('confidenceScore}%');
  });
});
