import { describe, it, expect } from 'vitest';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';
import type { FengshuiReport } from '../../src/engine/fengshui/types';

/** B832：风水 PDF 导出补段守门——向法判定/四兽得分/本地姜峦头诀 */

function makeReport(overrides: Record<string, unknown> = {}): FengshuiReport {
  const base = {
    location: { lat: 30.1, lng: 120.2 },
    facing: 180,
    sitting: '子山午向',
    results: [],
    details: {},
    ...overrides,
  };
  return base as unknown as FengshuiReport;
}

describe('B832 风水 PDF 导出补段', () => {
  it('阳宅流派 facingResult.notes 注入向法判定段', () => {
    const report = makeReport({
      results: [{ schoolKey: 'yanggong', schoolName: '杨公', score: 80, details: { facingResult: { notes: '坐北朝南合法' } } }],
    });
    const html = buildFengshuiPrintHTML(report, 'yang', {});
    expect(html).toContain('向法判定');
    expect(html).toContain('坐北朝南合法');
  });

  it('阳宅流派 fourSymbols.scores 注入四兽得分段', () => {
    const report = makeReport({
      results: [{ schoolKey: 'xingfa', schoolName: '形法', score: 75, details: { fourSymbols: { scores: { qinglong: 82, baihu: 61 } } } }],
    });
    const html = buildFengshuiPrintHTML(report, 'yang', {});
    expect(html).toContain('四兽得分');
    expect(html).toContain('qinglong');
  });

  it('阴宅 bendijiang 三畏忌/进神/结穴预测注入导出段', () => {
    const report = makeReport({
      results: [{ details: {
        bendijiang: {
          sanwei: {
            checks: [{ name: '畏探', violated: true, evidence: '水口无关拦', passage: { text: '《葬书》语' } }],
            jinshen: { detected: true, evidence: '下砂收水' },
          },
          gorgePredictions: [{ prediction: '结穴在迎送之间', evidence: '峡身跌断' }],
        },
      } }],
    });
    const html = buildFengshuiPrintHTML(report, 'yin', {});
    expect(html).toContain('本地姜峦头诀');
    expect(html).toContain('三畏忌');
    expect(html).toContain('下砂进神');
    expect(html).toContain('过峡结穴预测');
  });

  it('无数据时不注入空段', () => {
    const report = makeReport({ results: [] });
    const html = buildFengshuiPrintHTML(report, 'yang', {});
    expect(html).not.toContain('向法判定');
    expect(html).not.toContain('本地姜峦头诀');
  });
});
