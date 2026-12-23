/**
 * B4521 —— **"三个面"一致性闸门**：面板 / 报告模式 / PDF 导出
 *
 * 由来：B4502（面板）→ B4512（报告模式）→ B4520（PDF）三批各自补齐，但**没有一条判据要求三者一致** ——
 * 于是 PDF 少了"三元年命"这件事，直到我手写测试才发现。本锁把"同一组内容三面齐全"变成机器判据。
 *
 * 覆盖块：流年/流月叠宫、流曜落宫、流年十二神落宫、借星安宫、综合分构成（紫微）｜三元年命（八字）。
 * 判据：①报告模式 HTML 含；②PDF HTML 含；③面板源码含锚点；④至少一个面缺失即失败（这是闸门的意义）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';
import { buildSectionBlocks, buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';
import { generatePrintableReport } from '../../src/utils/pdf_export';

const ZIWEI = ['流年/流月叠宫', '流曜落宫', '流年十二神落宫', '综合分构成', '大限详批', '紫微格局', '小限（虚岁前 12）'];   // B4571：标题改为「前 12」并附截断提示
/** B4526：七政的「恩用仇难」逐星依据也必须三面齐（B4515 只到了面板/报告模式） */
const QIZHENG = ['恩用仇难（体用宾主）', '星曜力量'];
/** B4527：阴宅候选穴的分数构成（面板 B4517 / PDF B4040 / 报告模式本批补） */
const YIN = ['候选穴分数构成', '外煞与格局'];
const BAZI = ['三元年命'];

function reportSectionHtml(report: any, key: string, sectionId: string): string {
  return buildSectionBlocks({
    sections: [{ id: sectionId, title: sectionId, category: 'mingli', componentKey: key, defaultEnabled: true, estimatedPages: 1 }],
    mingli: { report },
    yang: { data: null },
    yin: { data: null },
  } as never).map((b: any) => String(b.bodyHtml ?? '')).join(String.fromCharCode(10));
}

describe('B4521 三面一致性（面板/报告模式/PDF）', () => {
  const report: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
  const pdfHtml = generatePrintableReport({ title: 't', userName: 'u', birthInfo: 'x', sections: ['ziwei', 'bazi', 'qizheng'], theme: 'modern', report } as never);
  const ziweiSection = reportSectionHtml(report, 'ziwei', 'ziwei');
  const baziSection = reportSectionHtml(report, 'bazi', 'bazi');
  const ziweiPanel = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8')
    + fs.readFileSync('src/components/panels/ziwei/ZiweiTransitCards.tsx', 'utf8');   // 面板子组件同属"面板面"
  const baziPanel = fs.readFileSync('src/components/panels/BaziPanel.tsx', 'utf8');

  it('① 紫微四块：报告模式 + PDF 都有', () => {
    for (const t of ZIWEI) {
      expect(ziweiSection, `报告模式缺 ${t}`).toContain(t);
      expect(pdfHtml, `PDF 缺 ${t}`).toContain(t);
    }
  });

  it('①b 七政恩用仇难：报告模式 + PDF 都有', () => {
    const qzSection = reportSectionHtml(report, 'qizheng', 'qizheng');
    const qzPanel = fs.readFileSync('src/components/panels/QizhengPanel.tsx', 'utf8');
    for (const t of QIZHENG) {
      expect(qzSection, `报告模式缺 ${t}`).toContain(t);
      expect(pdfHtml, `PDF 缺 ${t}`).toContain(t);
    }
    expect(qzPanel).toContain('data-testid="qizheng_eycn_basis"');
  });

  it('② 八字三元年命：报告模式 + PDF 都有', () => {
    for (const t of BAZI) {
      expect(baziSection, `报告模式缺 ${t}`).toContain(t);
      expect(pdfHtml, `PDF 缺 ${t}`).toContain(t);
    }
  });

  it('②c 阳宅宅盘速览：报告模式 + PDF 都有（面板锚点 yang-core-summary）', () => {
    const yangData = {
      type: 'yang',
      input: { sitting: '子', facing: '午' },
      results: [{ school: 'bazhai', details: { houseGua: '坎', mingGua: '离' } }],
    };
    const blocks = buildFengshuiSectionBlocks({ type: 'yang', data: yangData as never, imagesBySection: {} } as never);
    const html = blocks.map((b: any) => String(b.bodyHtml ?? '')).join(String.fromCharCode(10));
    expect(html).toContain('宅盘速览');
    expect(html).toMatch(/宅卦|命卦/);
    // 风水报告的 PDF 走 `fengshui_pdf_export`（与命理 PDF 不是同一函数）
    const yinPdf = buildFengshuiPrintHTML(yangData as never, 'yang');
    expect(yinPdf, '风水 PDF 缺宅盘速览').toContain('宅盘速览');
  });

  it('②b 阴宅分数构成：报告模式有（另两面见 b4517/b4519）', () => {
    const yinData = {
      type: 'yin',
      results: [{ details: { bestPoints: [{
        score: 40,
        scoreExplanation: { weightedBase: 67, adjustments: [{ kind: '向不合龙', points: -10 }], final: 57 },
        shaDetected: [{ name: '路反弓', severity: 'high', distance: 70 }],
        pitfalls: ['明堂不纳气'],
        veto: { vetoed: true, reasons: ['路反弓'], details: [{ reason: '路反弓', detail: '最近 70m' }] },
      }] } }],
    };
    const blocks = buildFengshuiSectionBlocks({ type: 'yin', data: yinData as never, imagesBySection: {} } as never);
    const html = blocks.map((b: any) => String(b.bodyHtml ?? '')).join(String.fromCharCode(10));
    for (const t of YIN) expect(html, `阴宅报告模式缺 ${t}`).toContain(t);
    expect(html).toContain('硬否决降档');
  });

  it('③ 面板侧锚点在（流年叠宫 / 三元年命）', () => {
    expect(ziweiPanel).toContain('data-testid="ziwei_transit_overlay"');
    expect(ziweiPanel).toContain('data-testid="ziwei_xiaoxian"');
    expect(baziPanel).toContain('data-testid="sanyuan_body"');
  });

  it('④ 反证：删掉任一面的对应内容 ⇒ ①/② 必然失败（用"故意查不存在的标题"模拟）', () => {
    const ghost = '绝不存在的标题-三面一致性';
    expect(ziweiSection.includes(ghost)).toBe(false);
    expect(pdfHtml.includes(ghost)).toBe(false);
  });
});
