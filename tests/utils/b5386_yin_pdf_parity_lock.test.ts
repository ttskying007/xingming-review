/**
 * B5386 —— 两条阴宅打印链不同源：报告面板已修，快速打印仍把「未判定」写「均未犯」
 *
 * 现场：B5384/B5385 只修 `report_section_content`（导出面板/报告模式）；
 * `fengshui_pdf_export.buildFengshuiPrintHTML`（风水快速打印）各有一份旧实现：
 * ① `pitfalls` 一律「格局破败」（环抱 +2 也破败）；
 * ② `bendijiang` 只要 violatedCount=0 就写「三畏忌：均未犯」（数据不足未判也当通过）。
 *
 * 修：抽 `yin_content_labels`，两条链共用 `classifyPitfall` / `summarizeBendijiang`。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const bendijiang = {
  sanwei: {
    checks: [
      { name: '到头硬直', violated: false, evidence: '到头未见硬直（剖面正常）' },
      { name: '穴前倾泻', violated: false, evidence: '穴前未见倾泻（前方落差 -2m）' },
      { name: '顺砂过堂', violated: false, evidence: '来水侧剖面数据不足，未判' },
    ],
    jinshen: { detected: false, evidence: '去水侧无进神砂（落差 0m）' },
  },
  gorgePredictions: [],
};
const pitfalls = ['道路环抱（龙门大道，距穴241m）：路为虚水环抱有情，气聚不散（+2）'];

function makeReport() {
  return {
    type: 'yin',
    overallScore: 73,
    results: [{ details: { bendijiang, bestPoints: [{ score: 73, pitfalls }] } }],
  } as any;
}

describe('B5386 阴宅快速打印与报告导出同源', () => {
  it('① 快速打印：未判定不再写「均未犯」，且有逐条结果', () => {
    const html = buildFengshuiPrintHTML(makeReport(), 'yin', {});
    expect(html).toContain('资料不足未判定 1 项');
    expect(html).not.toContain('三畏忌：均未犯');
    expect(html).toContain('未判定');
    expect(html).toContain('进神：未检测到——去水侧无进神砂');
    expect(html).toContain('过峡结穴预测：本次未产出');
  });

  it('② 快速打印：环抱 +2 标「吉象提示」，不标「格局破败」', () => {
    const html = buildFengshuiPrintHTML(makeReport(), 'yin', {});
    expect(html).toContain('吉象提示');
    expect(html).not.toContain('气聚不散（+2）</td><td>—</td><td>—</td><td>格局破败');
    expect(html).toContain('外煞与格局（共 1 条）');
  });

  it('③ 报告导出与快速打印汇总/分类一致', () => {
    const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_bendijiang')!;
    const reportHtml = buildFengshuiSectionBlocks({ type: 'yin', data: makeReport(), sections: [section] })[0].bodyHtml;
    const pdfHtml = buildFengshuiPrintHTML(makeReport(), 'yin', {});
    for (const marker of ['资料不足未判定 1 项', '未判定', '进神：未检测到', '过峡结穴预测：本次未产出']) {
      expect(reportHtml, marker).toContain(marker);
      expect(pdfHtml, marker).toContain(marker);
    }
  });
});
