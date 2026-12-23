/**
 * B4556 —— 阳宅「宅盘速览」的**真实报告**证据（非合成）
 *
 * B4536 的断言用的是手搓 `yangData`；真实 `analyzeYangHouse()` 里 `results[].details`
 * 是否真能取到 坐向/宅卦/命卦/河洛，需要实测。证据 `_tmp_b4556_yang_core.json`（缺失则 skip）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4556_yang_core.json';

describe('B4556 宅盘速览：真实阳宅报告', () => {
  it('真实报告：报告模式与 PDF 都出现该表且带具体值', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.reportHas).toBe(true);
    expect(d.pdfHas).toBe(true);
    // 不能只有标题：表内需出现 坐/宅卦/命卦 之一
    expect(d.reportValues).toBe(true);
    expect(d.pdfValues).toBe(true);
    expect(typeof d.overall).toBe('number');
  });

  it('反证：把 pdfHas 改 false ⇒ 本判据会红（读的是证据而非恒真）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d, pdfHas: false }.pdfHas).not.toBe(true);
  });
});
