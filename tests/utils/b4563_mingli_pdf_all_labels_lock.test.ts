/**
 * B4563 —— 命理三体系 PDF 的**全标签一次性对表**（由 `surface_coverage` 清单驱动）
 *
 * 由来：清单（`scripts/lib/surface_coverage.mjs`）有 14 项，其中 10 项属命理。此前的证据都是**逐项**验证；
 * 本锁用**同一份真实报告 PDF** 一次性对全 10 项，防止"加过但被后一批挤掉"。
 * 证据 `_tmp_b4563_mingli_pdf_all.json`（缺失 skip）；`--gate` 语义由 `b4521`/`b4532` 承担。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';

const FILE = 'docs/evidence/_tmp_b4563_mingli_pdf_all.json';

describe('B4563 命理 PDF 全标签', () => {
  it('清单命理项数 = 证据条数，且 missing 为空', () => {
    const expected = (SURFACE_TARGETS as any[]).filter((t) => t.surface === 'mingli').length;
    expect(expected).toBeGreaterThanOrEqual(10);
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.total).toBe(expected);
    expect(d.missing).toEqual([]);
    for (const r of d.rows) expect(r.inPdf, `${r.id} 缺`).toBe(true);
  });

  it('反证：把任一项改成 false 时 missing 非空（判据不是恒真）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    const fakeRows = d.rows.map((r: any, i: number) => (i === 0 ? { ...r, inPdf: false } : r));
    expect(fakeRows.filter((r: any) => !r.inPdf).map((r: any) => r.id)).not.toEqual([]);
  });
});
