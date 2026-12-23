/** B5522 —— 阳宅各派通用摘要截断无提示（12 项/条后静默消失） */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';

const defs = [{
  id: 'yang_schools', title: '各派', category: 'yang' as const, componentKey: 'schools',
  defaultEnabled: true, estimatedPages: 1,
}];

describe('B5522 通用摘要截断可见', () => {
  it('① 对象 20 项全出（B5596：不再"列前 12"）', () => {
    const details: Record<string, number> = {};
    for (let i = 0; i < 20; i++) details[`f${i}`] = i;
    const data = { overallScore: 60, results: [{ school: 'x', schoolName: '测试派', score: 50, details }] };
    const html = buildFengshuiSectionBlocks({ type: 'yang', data: data as any, sections: defs as any })
      .map((b) => b.bodyHtml).join('');
    expect(html).not.toContain('列前 12');
    // 26 项是表格行（首列键名），第 1 与第 20 项都必须出现
    expect(html).toContain('>f0</td>');
    expect(html).toContain('>f19</td>');
  });
  it('② 嵌套数组逐项展开（B5596：不再"共 N 项（见面板）"）', () => {
    const arr = Array.from({ length: 25 }, (_, i) => `条目${i}`);
    const data = { overallScore: 60, results: [{ school: 'x', schoolName: '测试派', score: 50, details: { list: arr } }] };
    const html = buildFengshuiSectionBlocks({ type: 'yang', data: data as any, sections: defs as any })
      .map((b) => b.bodyHtml).join('');
    expect(html).toContain('list');
    expect(html).not.toContain('见面板');
    expect(html).toContain('条目0');
    expect(html).toContain('条目24');
  });
});
