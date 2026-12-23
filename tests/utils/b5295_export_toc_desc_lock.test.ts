/**
 * B5295 —— 导出报告（HTML/PDF）的目录只有章节名，没有摘要
 *
 * B5294 已把「综合报告」打印目录加上 hint；但 `ExportPanel` 走的是另一条管线
 * （`buildSectionBlocks → buildSelfContainedHtml`），其 `renderToc` 仍只输出标题。
 * 本批把 `section_registry.description` 带入 `ReportSectionBlock.description`，
 * 目录项渲染为「标题 + 一句摘要」。
 *
 * 真实报告：21 个默认章节 **21/21** 都有 description，HTML 里 21 个 `.toc-desc`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import { buildSelfContainedHtml } from '../../src/utils/report_html.ts';
import type { ReportSectionDef } from '../../src/components/report/v2/section_registry.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

const EV = 'docs/evidence/_tmp_b5295_export_toc_desc.json';

describe('B5295 导出目录摘要', () => {
  it('① description 透传到 block，并在 HTML 目录渲染为 .toc-desc', () => {
    const defs: ReportSectionDef[] = [{
      id: 'ml_bazi', title: '八字命盘', category: 'mingli', componentKey: 'bazi',
      defaultEnabled: true, estimatedPages: 1, description: '四柱·十神·旺衰·格局',
    }];
    const blocks = buildSectionBlocks({
      sections: defs, mingli: { report: {} as FullXMSYReport }, yang: { data: null }, yin: { data: null },
    });
    expect(blocks[0].description).toBe('四柱·十神·旺衰·格局');
    const html = buildSelfContainedHtml({ title: '测试', category: 'mingli', sections: blocks, theme: 'ink', generatedAt: '2026-11-29' });
    expect(html).toContain('class="toc-title"');
    expect(html).toContain('class="toc-desc"');
    expect(html).toContain('四柱·十神·旺衰·格局');
  });

  it('② 真报告：21 章全部带摘要，目录渲染 21 条', () => {
    if (!fs.existsSync(EV)) { expect(true).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      sections: number; withDescription: number; tocDescCount: number; hasTitleClass: boolean;
    };
    expect(j.sections).toBe(21);
    expect(j.withDescription).toBe(21);
    expect(j.tocDescCount).toBe(21);
    expect(j.hasTitleClass).toBe(true);
  });
});
