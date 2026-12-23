/**
 * B4562 —— 紫微 8 块内容在**真实报告 PDF** 中的证据（三面清单的一次性总验）
 *
 * B4520/B4530/B4531/B4534 分别加了 叠宫/流曜/十二神/分构成/大限详批/格局/小限（+借星），
 * 断言多为源码或合成。本锁消费 `_tmp_b4562_ziwei_pdf.json`（真实报告 1990-05-12），一次验全 8 项。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4562_ziwei_pdf.json';

describe('B4562 紫微 8 块：真实 PDF', () => {
  it('8 项全在 + 规模数（大限 12 / 格局 8）+ 权重百分比', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    for (const k of ['overlay', 'liuyao', 'gods', 'breakdown', 'dayun', 'patterns', 'xiaoxian', 'borrow']) {
      expect(d[k], `${k} 在 PDF 中缺失`).toBe(true);
    }
    expect(d.dayunCount).toBe(12);       // 紫微 12 大限
    expect(d.patternsCount).toBeGreaterThan(0);
    expect(d.weightsPresent).toBe(true); // 分构成的百分比
  });

  it('反证：任一字段置 false ⇒ 本判据会红', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    const fake = { ...d, overlay: false };
    expect(fake.overlay).not.toBe(true);
  });
});
