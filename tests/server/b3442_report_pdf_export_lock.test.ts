/**
 * B3442：综合报告 PDF 导出实机证据锁
 *
 * 流程：#calculate_btn 触发全量分析（约 69s）→ 侧栏「导出报告」（图标是 emoji 📄，
 * 不能用 ^…$ 精确锚定 innerText）→「导出 PDF」→ 下载 `命盘分析报告.pdf`
 *
 * 实机：31,277,849 字节、`%PDF-` 魔数、pageerror 0。
 * 注意（诚实）：31MB 偏大（报告内嵌大量图片/截图），属兼容性/体积优化候选，不是失败。
 * 大文件不入库：只记录长度 + sha256 前 16 位。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3442_report_pdf.json'), 'utf-8'));

describe('B3442 综合报告 PDF 导出', () => {
  it('锁1：探针走 calculate_btn → 导出报告 → 导出 PDF，且不误用精确锚定', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3442_report_pdf_export.mjs'), 'utf-8');
    expect(s).toContain("#calculate_btn");
    expect(s).toContain("hasText: '导出报告'");
    expect(s).toContain('导出 PDF');
    expect(s).toContain("waitForEvent('download'");
  });

  it('锁2：PDF 真实产出（%PDF- 魔数 + 体积 > 1MB + 0 pageerror）', () => {
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.pdfMagic).toBe('%PDF-');
    expect(j.steps.pdfBytes).toBeGreaterThan(1_000_000);
    expect(j.steps.pdfName).toContain('命盘分析报告');
  });

  it('锁3：大文件不入库，只记长度与 sha256（B3443 优化后 ≈11.44MB）', () => {
    expect(j.steps.pdfSha256).toMatch(/^[0-9a-f]{16}$/);
    // B3442 首测 31,277,849（PNG 参数）；B3443 优化后固定为 11.44MB 量级；此处锁「优化后区间」防回退
    expect(j.steps.pdfBytes).toBeGreaterThan(10_000_000);
    expect(j.steps.pdfBytes).toBeLessThan(13_000_000);
  });
});
