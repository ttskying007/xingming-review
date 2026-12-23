import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry';

/** B835：阴宅 v2 导出本地姜峦头诀定向段守门（与 E1.6 卡/B832 同源） */

describe('B835 阴宅 v2 导出本地姜峦头诀段', () => {
  it('section_registry 含 yin_bendijiang 且默认启用', () => {
    const defs = getSectionsByCategory('yin');
    const s = defs.find(d => d.id === 'yin_bendijiang');
    expect(s).toBeDefined();
    expect(s?.defaultEnabled).toBe(true);
    expect(s?.componentKey).toBe('bendijiang');
  });

  it('渲染三畏忌/进神/结穴预测', () => {
    const data = {
      results: [{ details: {
        bendijiang: {
          sanwei: {
            checks: [{ name: '畏探', violated: true, evidence: '水口无关拦', passage: { text: '《葬书》语' } }],
            jinshen: { detected: true, evidence: '下砂收水' },
          },
          gorgePredictions: [{ prediction: '结穴在迎送之间', evidence: '峡身跌断' }],
        },
      } }],
    };
    const blocks = buildFengshuiSectionBlocks({ type: 'yin', data, userName: '测试' });
    const html = blocks.map(b => b.bodyHtml ?? '').join('');
    expect(html).toContain('三畏忌');
    expect(html).toContain('下砂进神');
    expect(html).toContain('过峡结穴预测');
  });

  it('全未犯时输出「均未犯」', () => {
    const data = {
      results: [{ details: { bendijiang: { sanwei: { checks: [{ name: '畏探', violated: false }], jinshen: { detected: false } }, gorgePredictions: [] } } }],
    };
    const blocks = buildFengshuiSectionBlocks({ type: 'yin', data, userName: '测试' });
    const html = blocks.map(b => b.bodyHtml ?? '').join('');
    expect(html).toContain('均未犯');
  });

  it('无 bendijiang 数据时占位不崩溃', () => {
    const data = { results: [{ details: {} }] };
    const blocks = buildFengshuiSectionBlocks({ type: 'yin', data, userName: '测试' });
    expect(Array.isArray(blocks)).toBe(true);
  });
});
