/** B5525 —— 阳宅各派通用摘要：raw 键名 + 枚举值（male/parallel-average）上纸 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';

const defs = [{ id: 'yang_schools', title: '各派', category: 'yang' as const, componentKey: 'schools', defaultEnabled: true, estimatedPages: 1 }];
const htmlFor = (details: Record<string, unknown>) => buildFengshuiSectionBlocks({
  type: 'yang', data: { overallScore: 60, results: [{ school: 'x', schoolName: '测试派', score: 50, details }] } as any, sections: defs as any,
}).map((b) => b.bodyHtml).join('');

describe('B5525 各派键名/枚举值中文化', () => {
  it('① 高频键与枚举值中文化', () => {
    const h = htmlFor({ gender: 'male', method: 'parallel-average', mingGua: '坎' });
    expect(h).toContain('性别');
    expect(h).toContain('男');
    expect(h).toContain('方法');
    expect(h).toContain('两派均值');
    expect(h).toContain('命卦');
    expect(h).not.toContain('male');
    expect(h).not.toContain('parallel-average');
  });
  it('② 未知枚举值保留原样（不伪造）', () => {
    const h = htmlFor({ method: 'brand-new-method' });
    expect(h).toContain('brand-new-method');
  });
});
