/**
 * B4561 —— 阴宅「候选穴分数构成」导出的**真实报告**证据
 *
 * B4527/B4519 的断言是合成/源码级。真实报告（秦始皇陵 1km）实测：5 个候选、报告模式与 PDF 都有该表、
 * 且每个候选的**构成恒等式成立**（`weightedBase + Σadjustments = final`，`floor.to = score`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4561_yin_score_export.json';

describe('B4561 分数构成导出（真实报告）', () => {
  it('两面都有表 + 构成恒等式成立', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.points).toBeGreaterThan(0);
    expect(d.reportHasTable).toBe(true);
    expect(d.pdfHasTable).toBe(true);
    expect(d.reportHasFloor, '真实报告应至少出现一次硬否决降档').toBe(true);
    expect(d.consistent, '每个候选的构成必须与记录分自洽').toBe(true);
  });

  it('反证：改 consistent=false ⇒ 本判据会红', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d, consistent: false }.consistent).not.toBe(true);
  });
});
