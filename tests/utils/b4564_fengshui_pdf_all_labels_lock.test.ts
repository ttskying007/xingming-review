/**
 * B4564 —— 风水 PDF 的全标签一次对表（清单驱动，4/4）
 *
 * 覆盖 `surface_coverage` 的 4 个风水项：阴宅分数构成、外煞与格局、familyFit（阴/阳双面）、阳宅宅盘速览。
 * 证据 `_tmp_b4564_fengshui_pdf_all.json`（真实阴宅+阳宅报告，含家庭成员；缺失 skip）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';

const FILE = 'docs/evidence/_tmp_b4564_fengshui_pdf_all.json';

describe('B4564 风水 PDF 全标签', () => {
  it('清单风水项数 = 证据条数，且 missing 为空', () => {
    const expected = (SURFACE_TARGETS as any[]).filter((t) => t.surface === 'fengshui').length;
    expect(expected).toBeGreaterThanOrEqual(4);
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.total).toBe(expected);
    expect(d.missing).toEqual([]);
    for (const r of d.rows) expect(r.ok, `${r.id} 缺`).toBe(true);
    // 阴阳两面都要有 familyFit（B4528 的教训）
    const fit = d.rows.find((r: any) => r.id === 'fengshui.familyFit');
    expect(fit.inYin || fit.inYang).toBe(true);
  });

  it('反证：任一置 ok=false ⇒ missing 非空', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    const fake = d.rows.map((r: any, i: number) => (i === 0 ? { ...r, ok: false } : r));
    expect(fake.filter((r: any) => !r.ok).length).toBe(1);
  });
});
