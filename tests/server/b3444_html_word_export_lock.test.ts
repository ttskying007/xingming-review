/**
 * B3444：综合报告 HTML / WORD 导出实机证据锁
 *
 * 同流程（calculate_btn → 导出报告）分别导出：
 *  - HTML：`命盘分析报告.html`，573,121 字节，`<!DOCTYPE` 开头
 *  - WORD：`命盘分析报告.doc`，573,219 字节，含 `urn:schemas-microsoft-com:office:word` 头
 * 两者均 <600KB（远小于 PDF 11.44MB），pageerror 0。
 *
 * 诚实登记：本次导出体内**未见 data:image/jpeg**（导出时 `[data-report-capture]` 元素未挂载），
 * 因此 **B3443 的截图压缩对 HTML/Word 的体积收益在本次未被证实**——只能说明两条导出链路可用。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3444_html_word.json'), 'utf-8'));

describe('B3444 HTML/WORD 导出', () => {
  it('锁1：两条链路都产出非平凡文件（>100KB）且 0 pageerror', () => {
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.htmlBytes).toBeGreaterThan(100_000);
    expect(j.steps.wordBytes).toBeGreaterThan(100_000);
  });

  it('锁2：格式特征（HTML doctype / Word MSO 头）', () => {
    expect(j.steps.htmlDoctype).toBe(true);
    expect(j.steps.wordMso).toBe(true);
    expect(j.steps.htmlName).toContain('.html');
    expect(j.steps.wordName).toContain('.doc');
  });

  it('锁3：诚实记录——本次未验证图片压缩对 HTML/Word 的收益', () => {
    expect(j.steps.htmlHasJpeg).toBe(false);
    expect(String(j.steps.note)).toContain('未被证实');
  });
});
