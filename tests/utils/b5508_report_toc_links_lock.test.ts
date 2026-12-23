/** B5508 —— report_html 目录只是文字（不可跳转）；0 章还输出空目录页 */
import { describe, it, expect } from 'vitest';
import { buildSelfContainedHtml } from '../../src/utils/report_html';

const blocks = [
  { id: 'ml_bazi', title: '八字命盘', description: '四柱' },
  { id: 'ml_ziwei', title: '紫微斗数' },
] as any;

describe('B5508 报告目录链接', () => {
  it('① 每个目录项 href 指向存在的 section id', () => {
    const html = buildSelfContainedHtml({ title: '测试', category: 'mingli', sections: blocks, theme: 'ink', generatedAt: '2026-12-04' });
    expect(html).toContain('<li><a href="#ml_bazi"><span class="toc-title">八字命盘</span>');
    expect(html).toContain('<li><a href="#ml_ziwei">');
    expect((html.match(/<section class="report-section"/g) || []).length).toBe(2);
    expect(html).toContain('id="ml_bazi"');
  });
  it('② 0 章不出空目录页', () => {
    const html = buildSelfContainedHtml({ title: '空', category: 'mingli', sections: [], theme: 'ink' });
    expect(html).not.toContain('class="toc"');
  });
});
