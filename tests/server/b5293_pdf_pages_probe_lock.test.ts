/**
 * B5293 —— **导出 PDF 真实页数 vs「预估 N 页」**（此前没人量过）
 *
 * 背景：`ExportPanel` 的「预估 N 页」= `section_registry.estimatedPages` 累加（命理默认 161），
 * 真实 PDF 由 html2canvas 逐章渲染 + A4 切片。二者是否同量级、PDF 是否完整，此前没有判据。
 *
 * 实测（生产 dist + 真实分析）：21 章 / 预估 161 页 / **实际 83 页** / 13.86MB / 0 pageError。
 * 同步登记差距：真实 83 页 **低于 registry 的 mingli ≥100 页硬指标** —— 属产品口径，
 * 不在本批擅自改（要么降指标、要么继续充实内容），先留可核对的数据。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5293_pdf_pages.mjs';
const EV = 'docs/evidence/_tmp_b5293_pdf_pages.json';
const EV_EVENTS = 'docs/evidence/_tmp_b5293_pdf_pages_events.json';

describe('B5293 导出 PDF 页数判据', () => {
  it('① 探针存在且进 probe:panels 注册表 + 索引', () => {
    expect(fs.existsSync(PROBE)).toBe(true);
    expect(fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8')).toContain('scripts/probe_b5293_pdf_pages.mjs');
    expect(fs.readFileSync('docs/probes_索引.md', 'utf8')).toContain('probe_b5293_pdf_pages.mjs');
  });

  it('② 真机证据：21 章导出成功，页数/体积/预估可核对', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      estimatedPages: number | null; selectedSections: number | null; pdfBytes: number;
      pageCount: number; pdfCountField: number | null;
      imageCount: number; imageBytes: number; imageShare: number;
      pageErrors: number;
      parity: {
        titlesInHtml: string[]; titlesInDoc: string[];
        htmlTocDesc: number; docTocDesc: number;
        htmlHasCover: boolean; docHasCover: boolean;
        wordHasMSO: boolean; wordHasBOM: boolean;
        htmlBytes: number; docBytes: number;
      };
    };
    expect(j.selectedSections).toBe(21);
    expect(j.estimatedPages).toBeGreaterThan(0);
    expect(j.pageCount).toBeGreaterThan(40);
    expect(j.pdfCountField).toBe(j.pageCount);     // 两边数出来要一致
    expect(j.pdfBytes).toBeGreaterThan(1_000_000);
    expect(j.pageErrors).toBe(0);
    expect(j.includedEvents ?? false).toBe(false);
    // B5298：体积来源必须是位数可核对（当前 PDF 是整章位图，图片占绝大部分）
    expect(j.imageCount).toBeGreaterThan(0);
    expect(j.imageBytes).toBeGreaterThan(1_000_000);
    expect(j.imageShare).toBeGreaterThan(0.9);
    // B5299：三格式（HTML/WORD/PDF）内容对拍 —— 标题/目录摘要/封面必须一致，WORD 头不丢
    expect(j.parity.titlesInHtml).toHaveLength(8);
    expect(j.parity.titlesInDoc).toHaveLength(8);
    expect(j.parity.htmlTocDesc).toBe(21);
    expect(j.parity.docTocDesc).toBe(21);
    expect(j.parity.htmlHasCover).toBe(true);
    expect(j.parity.docHasCover).toBe(true);
    expect(j.parity.wordHasMSO).toBe(true);
    expect(j.parity.wordHasBOM).toBe(true);
    expect(j.parity.docBytes).toBeGreaterThanOrEqual(j.parity.htmlBytes);
    // 预估与实际的量级必须同阶（实测 83/161≈0.52）；若谁把预估改成 1000 或实际掉到个位，这里会红
    const ratio = j.pageCount / (j.estimatedPages ?? 1);
    expect(ratio).toBeGreaterThan(0.3);
    expect(ratio).toBeLessThan(1.5);
  });

  it('③ 选项 B 实测：勾选「事件应期」= 22 章 / 87 页（仍 < 100）', () => {
    if (!fs.existsSync(EV_EVENTS)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const base = JSON.parse(fs.readFileSync(EV, 'utf8')) as { pageCount: number };
    const j = JSON.parse(fs.readFileSync(EV_EVENTS, 'utf8')) as {
      includedEvents: boolean; selectedSections: number; pageCount: number;
      parity: { htmlTocDesc: number; docTocDesc: number };
    };
    expect(j.includedEvents).toBe(true);
    expect(j.selectedSections).toBe(22);
    expect(j.parity.htmlTocDesc).toBe(22);
    expect(j.parity.docTocDesc).toBe(22);
    // 开了事件仍不到 100 页 —— 这是选项 B 的关键代价数据
    expect(j.pageCount).toBeGreaterThan(base.pageCount);
    expect(j.pageCount).toBeLessThan(100);
  });
});
