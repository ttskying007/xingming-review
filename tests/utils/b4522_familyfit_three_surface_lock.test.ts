/**
 * B4522 —— `familyFit`（家庭成员冲煞，advisory）也要**三面齐全**
 *
 * B4504–B4508 只做到**面板**：择日/阳宅/阴宅都能录入并显示，但**报告模式与 PDF 导出里一条都没有**。
 * 本批把阴宅/阳宅的报告模式与 PDF 补上，并写成闸门（B4521 同款「逐面断言 + 反证」）。
 *
 * 判据：①报告模式（阴宅/阳宅）含「家庭成员冲煞」并明写"不改评分"；②PDF（阴宅）含；
 * ③面板锚点在（yang_family_bar / yin_family_bar / zeri_family_block）；④**只提示不改分**：字样必须在。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content';

const CONTENT = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
const PDF = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');

const fakeReport = {
  type: 'yin',
  results: [{ details: { bestPoints: [{ score: 40, scores: {} }] } }],
  familyFit: {
    sittingZhi: '午', level: 'caution',
    hits: [{ label: '父', zodiac: '马', type: '值太岁', detail: '坐山午与属相马同支（坐太岁）' }],
    note: '坐山与成员属相同支：父值太岁（仅提示，不改风水评分）',
  },
} as never;

describe('B4522 familyFit 三面一致', () => {
  it('① 报告模式（阴宅）含冲煞段，且明写"不改评分"', () => {
    const blocks = buildFengshuiSectionBlocks({ type: 'yin', data: fakeReport, imagesBySection: {} } as never);
    const html = blocks.map((b: any) => String(b.bodyHtml ?? '')).join('');
    expect(html).toContain('家庭成员冲煞');
    expect(html).toContain('不改评分');
    expect(html).toContain('父');
  });

  it('② PDF（阴宅 **与阳宅**）源码都含该段（读 report.familyFit）', () => {
    expect(PDF).toContain('家庭成员冲煞');
    expect(PDF).toContain('familyFit');
    expect(PDF).toContain('不改评分');
    // B4528：阳宅分支也必须有一份（此前只加在阴宅候选穴表之后）
    const yangBranch = PDF.slice(PDF.indexOf("if (type === 'yang'"));
    expect(yangBranch, '阳宅 PDF 分支缺家庭成员冲煞').toContain('家庭成员冲煞');
  });

  it('③ 三个面板锚点都在（择日/阳宅/阴宅）', () => {
    const zeri = fs.readFileSync('src/components/panels/FengshuiOpenDatePanel.tsx', 'utf8');
    const yang = fs.readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf8');
    const yin = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');
    expect(zeri).toContain('zeri_family_block');
    expect(yang).toContain('yang_family_bar');
    expect(yin).toContain('yin_family_bar');
  });

  it('④ 反证：无 familyFit 时不产标题（不许硬造空段）', () => {
    const blocks = buildFengshuiSectionBlocks({ type: 'yin', data: { type: 'yin', results: [{ details: {} }] } as never, imagesBySection: {} } as never);
    const html = blocks.map((b: any) => String(b.bodyHtml ?? '')).join('');
    expect(html).not.toContain('家庭成员冲煞');
    // 源码里对应 helper 必须判空
    expect(CONTENT).toMatch(/if \(!ff\) return ''/);
  });
});
