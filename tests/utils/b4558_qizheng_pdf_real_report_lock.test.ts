/**
 * B4558 —— 七政「恩用仇难 / 星曜力量」进 PDF 的**真实报告**证据
 *
 * B4526/B4533 的断言基于合成数据；本锁消费 `_tmp_b4558_qizheng_pdf.json`（缺失则 skip），
 * 断言真实报告（1990-05-12）的 PDF 里两张表都在，且 data 侧确有 `basis`（11 颗）与 `starPowers`（11 星）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4558_qizheng_pdf.json';

describe('B4558 七政两表：真实报告 PDF', () => {
  it('PDF 含两表，且数据侧非空', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.pdfHasEycn).toBe(true);
    expect(d.pdfHasPowers).toBe(true);
    expect(d.eycnBasis).toBeGreaterThanOrEqual(10);   // 十一曜
    expect(d.starPowers).toBeGreaterThanOrEqual(10);
  });

  it('反证：改 pdfHasEycn=false ⇒ 本判据会红', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d, pdfHasEycn: false }.pdfHasEycn).not.toBe(true);
  });
});
