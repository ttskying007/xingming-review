/** B5528 —— 阳宅各派 details 的嵌套对象被跳过（只到数组计数） */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';

const defs = [{ id: 'yang_schools', title: '各派', category: 'yang' as const, componentKey: 'schools', defaultEnabled: true, estimatedPages: 1 }];
const htmlFor = (details: Record<string, unknown>) => buildFengshuiSectionBlocks({
  type: 'yang', data: { overallScore: 60, results: [{ school: 'x', schoolName: '测试派', score: 50, details }] } as any, sections: defs as any,
}).map((b) => b.bodyHtml).join('');

describe('B5528 嵌套对象摘要', () => {
  it('① 嵌套标量全出（B5596：不再"列前 4/见面板"），键名中文化', () => {
    const h = htmlFor({ chart: { score: 80, facing: 180, degraded: false, source: 'dem', extra: 1 } });
    // B5621：`chart` 现在有中文名「宅盘」（此前裸出英文键名）
    expect(h).toContain('宅盘');
    expect(h).not.toContain('>chart<');
    expect(h).toContain('嵌套 5 项：');
    expect(h).toContain('评分=80');
    expect(h).toContain('朝向角=180');
    expect(h).toContain('已降级=否');
    expect(h).toContain('extra=1');   // 第 5 项也出来了（旧实现只列前 4）
    expect(h).not.toContain('见面板');
  });
  it('② 空嵌套对象不伪造行', () => {
    const h = htmlFor({ empty: {} });
    expect(h).not.toContain('嵌套 0 项');
  });
});
