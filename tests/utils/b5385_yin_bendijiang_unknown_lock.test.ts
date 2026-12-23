/**
 * B5385 —— 阴宅「本地姜峦头诀」把「未判定」冒充「均未犯」
 *
 * 现场：真报告 `bendijiang.sanwei.checks` 三条里有一条
 * `evidence: '来水侧剖面数据不足，未判'`（violated=false），旧导出只按
 * `violatedCount=0` 写「三畏忌：均未犯。」——数据不足被当成核对通过。
 *
 * 修：逐条列核对结果（已犯/未犯/未判定）+ 汇总；显式写进神与过峡预测的产出状态。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_bendijiang')!;
const build = (bendijiang: unknown) => buildFengshuiSectionBlocks({
  type: 'yin',
  data: { results: [{ details: { bendijiang } }] },
  sections: [section],
})[0].bodyHtml;

describe('B5385 本地姜峦头诀未判定', () => {
  it('① 数据不足的 check 写「未判定」，不得汇总成「均未犯」', () => {
    const html = build({
      sanwei: {
        checks: [
          { name: '到头硬直', violated: false, evidence: '到头未见硬直（剖面正常）' },
          { name: '穴前倾泻', violated: false, evidence: '穴前未见倾泻（前方落差 -2m）' },
          { name: '顺砂过堂', violated: false, evidence: '来水侧剖面数据不足，未判' },
        ],
        jinshen: { detected: false, evidence: '去水侧无进神砂（落差 0m）' },
      },
      gorgePredictions: [],
    });
    expect(html).toContain('核对 3 项，未犯 2 项');
    expect(html).toContain('资料不足未判定 1 项');
    expect(html).not.toContain('均未犯');
    expect(html).toContain('未判定');
    expect(html).toContain('进神：未检测到——去水侧无进神砂');
    expect(html).toContain('过峡结穴预测：本次未产出');
  });

  it('② 三项都通过时才写「均未犯」，并保留逐条依据', () => {
    const checks = ['到头硬直', '穴前倾泻', '顺砂过堂'].map((name) => ({ name, violated: false, evidence: '核对通过' }));
    const html = build({ sanwei: { checks, jinshen: { detected: true, evidence: '下砂进神' } }, gorgePredictions: [] });
    expect(html).toContain('核对 3 项，未犯 3 项（均未犯）');
    expect(html).toContain('下砂进神（吉证）');
    expect(html).toContain('核对项');
  });

  it('③ 已犯项写进汇总与结果列', () => {
    const html = build({
      sanwei: { checks: [{ name: '到头硬直', violated: true, evidence: '到头硬直（R²=0.91）' }] },
      gorgePredictions: [],
    });
    expect(html).toContain('已犯 1 项');
    expect(html).toContain('>已犯<');
  });
});
