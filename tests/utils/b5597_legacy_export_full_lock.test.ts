/**
 * B5597 —— **旧打印链（PDF/打印）仍在截断**：与外层导出口径不一致
 *
 * 用户要求"导出的 PDF/WORD 要完整，所有内容都要导出"。B5596 把
 * `buildSectionBlocks` / `buildFengshuiSectionBlocks`（ExportPanel 用）改成全量，
 * 但还有两条**旧装配链**：
 *  - `fengshui_pdf_export.buildFengshuiPrintHTML`（阴/阳 PDF 打印）：外煞 40 / 水系 10 / 城墙水 10 / 建议 3 / 标签 8…
 *  - `pdf_export.generatePrintableReport`（命理旧 PDF）：大限 8 / 神煞 8 / 星曜 11 / 条文 15 / 皇极流年 10…
 *
 * 本批把两条链的上限统一到 `EXPORT_FULL_CAP`（安全阀 500），并把这**两条链本身**纳入导出闸门
 * （此前闸门只判 ExportPanel 那两份，两个出口可以各说各话）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';
import { EXPORT_FULL_CAP } from '../../src/utils/trunc_note.ts';

const load = (p: string) => {
  const r = JSON.parse(fs.readFileSync(p, 'utf8')) as { report?: unknown };
  return r.report ?? r;
};
const YANG = 'docs/evidence/_tmp_b5524_yang_report.json';
const YIN = 'docs/evidence/_tmp_b4235_report_with_buildings.json';

const TRUNC = /共\s*(\d+)\s*(?:条|项|个|日)[^<]{0,16}列前\s*(\d+)/g;
function truncated(html: string): Array<[number, number]> {
  return [...html.matchAll(TRUNC)].map((m) => [Number(m[1]), Number(m[2])] as [number, number])
    .filter(([total, shown]) => shown < total);
}

describe('B5597 旧打印链全量', () => {
  it('① 风水打印链：阴阳两套真实报告 0 处"共 N 列前 M"', () => {
    const yang = buildFengshuiPrintHTML(load(YANG) as never, 'yang');
    const yin = buildFengshuiPrintHTML(load(YIN) as never, 'yin');
    expect(truncated(yang)).toEqual([]);
    expect(truncated(yin)).toEqual([]);
    expect(yang).not.toContain('列前 40');
    expect(yin).not.toContain('列前 40');
    expect(yin).not.toContain('列前 10 条');
  }, 120_000);

  it('② 命理 PDF 链：所有 takeWithNote 都用安全阀，不再有字面量上限', () => {
    const src = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    const bad = [...src.matchAll(/takeWithNote\([^,]+,\s*(\d+)\)/g)].map((m) => m[1]);
    expect(bad, `仍写字面量上限：${bad.join(',')}`).toEqual([]);
    expect(src).toContain('EXPORT_FULL_CAP');
    // 吉/忌两列也不再截前 3
    expect(src).not.toContain('(r.auspicious || []).slice(0, 3)');
    expect(src).not.toContain('(r.inauspicious || []).slice(0, 3)');
  });

  it('③ 风水打印链：外煞/水系/城墙水/建议都不再有 40/10/8/3 的硬编码', () => {
    const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    for (const probe of ['列前 40', '列前 5 条', 'slice(0, 40)', 'slice(0, 10);   // B5597']) {
      expect(src, `仍有硬编码截断：${probe}`).not.toContain(probe);
    }
    expect(src).toContain('EXPORT_FULL_CAP');
    expect(EXPORT_FULL_CAP).toBe(500);
  });

  it('④ 导出闸门已覆盖两条旧链（不是只判 ExportPanel 那一份）', () => {
    const gate = fs.readFileSync('scripts/audit_export_text_leaks.mjs', 'utf8');
    expect(gate).toContain("key: 'legacy-yang'");
    expect(gate).toContain("key: 'legacy-yin'");
    expect(gate).toContain('buildFengshuiPrintHTML');
  });
});
