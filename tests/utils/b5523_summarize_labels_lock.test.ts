/** B5523 —— 阳宅各派摘要键名/布尔未中文化 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';

const defs = [{ id: 'yang_schools', title: '各派', category: 'yang' as const, componentKey: 'schools', defaultEnabled: true, estimatedPages: 1 }];

describe('B5523 各派摘要中文化', () => {
  it('① 已登记键转中文，布尔转是/否，未登记键保留', () => {
    const data = { overallScore: 60, results: [{ school: 'x', schoolName: '测试派', score: 50,
      details: { facing: 180, degraded: true, brandNewKey: 1 } }] };
    const html = buildFengshuiSectionBlocks({ type: 'yang', data: data as any, sections: defs as any }).map((b) => b.bodyHtml).join('');
    expect(html).toContain('朝向角');
    expect(html).toContain('已降级');
    expect(html).toContain('是');
    expect(html).toContain('brandNewKey');
    expect(html).not.toContain('degraded');
  });
});
