/**
 * B5392 —— 阴宅导出「龙砂水穴向五评」漏掉 waterExtended / extendedSands
 *
 * 现场：面板和快速打印都有「五大水局 / 天门地户 / 城墙水 / 砂法」，
 * 导出五评章只有五评总分与评分依据；引擎产出的水局/砂法整块不进报告。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_fiveEval')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml;

const details = {
  waterExtended: {
    waterJu: { ju: '聚水局', tone: 'auspicious', verdict: '诸水融聚天心', evidence: '穴前 664m 面状水体', confidence: 0.8, tianxin: true },
    tianmenDihu: { tianmenOpenness: 51, dihuClosure: 15, tianmenOpen: true, dihuClosed: false, description: '天门开阔，地户疏空' },
    cityForms: [
      { result: { form: '木城', tone: 'inauspicious', bendCount: 0, avgTurnAngle: 10, description: '水路直硬无弯' } },
      { result: { form: '水城', tone: 'auspicious', bendCount: 2, avgTurnAngle: 90, description: '屈曲有情' } },
    ],
  },
  extendedSands: {
    sands: [{ name: '插耳', direction: '亥', distance: 147, relativeHeight: 5, tone: 'auspicious', confidence: 0.6, description: '贴身小砂护穴' }],
  },
};

describe('B5392 阴宅水局/砂法进导出', () => {
  it('① 水局/天门/城墙水/砂法四块都在，tone 中文化', () => {
    const html = build({ results: [{ details }] });
    expect(html).toContain('五大水局');
    expect(html).toContain('聚水局');
    expect(html).toContain('天门地户');
    expect(html).toContain('城墙水形态（共 2 条）');
    expect(html).toContain('木城');
    expect(html).toContain('水城');
    expect(html).toContain('砂法（共 1 条）');
    expect(html).toContain('插耳');
    expect(html).toContain('吉');
    expect(html).not.toContain('auspicious');
  });

  it('② 真报告：导出与快速打印都有聚水局/插耳', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const exportHtml = build(report);
    const printHtml = buildFengshuiPrintHTML(report, 'yin', {});
    for (const marker of ['聚水局', '插耳']) {
      expect(exportHtml, marker).toContain(marker);
      expect(printHtml, marker).toContain(marker);
    }
    expect(exportHtml).toContain('天门地户');
    expect(exportHtml).not.toContain('auspicious');
  });
});
