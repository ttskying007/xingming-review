/**
 * B3443：综合报告 PDF 体积优化锁
 *
 * 由来（B3442 实测）：PDF 31,277,849 字节 / 77 页 —— html2canvas 每段 scale≤2 + JPEG 0.92，
 * 79 页文本图片化后体积过大，移动端下载/邮件不友好。
 *
 * 处置：
 *  1) `report_export_v2.exportAsPdf`：scale 上限 **2 → 1.25**、JPEG 质量 **0.92 → 0.80**；
 *  2) `report_capture.captureDom`：html2canvas scale **2 → 1.5** + 统一 `compressImageDataUrl`
 *     (宽 ≤1400 / q 0.82)；
 *  3) `ExportPanel.captureMarkedElements`：canvas/DOM/WebGL PNG 统一转 JPEG (宽 ≤1600 / q 0.85)。
 *
 * 实机复测：**11,440,164 字节（−63.4%）**、仍 77 页、`%PDF-`、DCTDecode 流 23 个、0 pageerror。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3442_report_pdf.json'), 'utf-8'));

describe('B3443 PDF 体积优化', () => {
  it('锁1：源码参数锚（scale 1.25 / JPEG 0.80 / captureDom 1.5 / 统一压缩）', () => {
    const exp = readFileSync(join(ROOT, 'src/utils/report_export_v2.ts'), 'utf-8');
    expect(exp).toContain('Math.min(1.25');
    expect(exp).toContain("toDataURL('image/jpeg', 0.80)");

    const cap = readFileSync(join(ROOT, 'src/utils/report_capture.ts'), 'utf-8');
    expect(cap).toContain('export async function compressImageDataUrl');
    expect(cap).toContain('scale: 1.5');
    expect(cap).toContain('compressImageDataUrl(png');

    const panel = readFileSync(join(ROOT, 'src/components/panels/ExportPanel.tsx'), 'utf-8');
    expect(panel).toContain('compressImageDataUrl(img.dataUrl, { maxWidth: 1600, quality: 0.85 })');
  });

  it('锁2：实机体积降幅 ≥50%（31.28MB → 11.44MB）', () => {
    expect(j.steps.pdfBytesBefore).toBe(31277849);
    // 字节数随渲染微小抖动（±数百字节）：锁「11.4MB 量级 + 降幅 ≥50%」，不锁死精确值
    expect(j.steps.pdfBytes).toBeGreaterThan(11_000_000);
    expect(j.steps.pdfBytes).toBeLessThan(12_000_000);
    expect(j.steps.pdfBytes / j.steps.pdfBytesBefore).toBeLessThan(0.5);
  });

  it('锁3：优化后仍是有效 PDF 且页数不变（77 页）、内容为 JPEG 流', () => {
    expect(j.steps.pdfMagic).toBe('%PDF-');
    expect(j.steps.pdfPages).toBe(77);
    expect(j.steps.jpegStreams).toBeGreaterThan(0);
    expect(j.steps.pdfSha256).toMatch(/^[0-9a-f]{16}$/);
  });
});
