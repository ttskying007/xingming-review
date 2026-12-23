import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry';

/** B834：阳宅 v2 导出流派定向段守门——向法判定/四兽得分入 v2 链 */

describe('B834 阳宅 v2 导出流派定向段', () => {
  it('section_registry 含 yang_schools 且默认启用', () => {
    const defs = getSectionsByCategory('yang');
    const s = defs.find(d => d.id === 'yang_schools');
    expect(s).toBeDefined();
    expect(s?.defaultEnabled).toBe(true);
    expect(s?.componentKey).toBe('schools');
  });

  it('buildFengshuiSectionBlocks 渲染 yanggong 向法判定', () => {
    const data = {
      results: [{ school: 'yanggong', schoolName: '杨公', score: 80, details: { facingResult: { notes: '坐北朝南合法' } } }],
    };
    const blocks = buildFengshuiSectionBlocks({ type: 'yang', data, userName: '测试' });
    const html = blocks.map(b => b.bodyHtml ?? '').join('');
    expect(html).toContain('向法判定');
    expect(html).toContain('坐北朝南合法');
  });

  it('buildFengshuiSectionBlocks 渲染 xingfa 四兽得分', () => {
    const data = {
      results: [{ school: 'xingfa', schoolName: '形法', score: 75, details: { fourSymbols: { scores: { qinglong: 82, baihu: 61 } } } }],
    };
    const blocks = buildFengshuiSectionBlocks({ type: 'yang', data, userName: '测试' });
    const html = blocks.map(b => b.bodyHtml ?? '').join('');
    expect(html).toContain('四兽得分');
    expect(html).toContain('qinglong');
  });

  it('无定向判定数据时回退占位不崩溃', () => {
    const data = { results: [{ school: 'bazhai', schoolName: '八宅', score: 70, details: {} }] };
    const blocks = buildFengshuiSectionBlocks({ type: 'yang', data, userName: '测试' });
    expect(Array.isArray(blocks)).toBe(true);
  });
});
