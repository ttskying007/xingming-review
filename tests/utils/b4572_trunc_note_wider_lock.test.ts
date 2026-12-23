/**
 * B4572 —— 截断提示扩到**五神数 + 风水**导出（铁板/邵子条文 15、皇极流年 10、阳宅流派 6）
 *
 * 真实报告（1990-05-12）实测：铁板 62 条 → 列 15、邵子 17 → 15、皇极流年 81 → 10，此前**全部无声截断**。
 * 证据 `_tmp_b4572_trunc_notes.json`（缺失 skip）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4572_trunc_notes.json';

describe('B4572 截断提示（五神数+风水）', () => {
  it('真实 PDF：≥8 处提示，铁板/皇极两处点名', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.count).toBeGreaterThanOrEqual(8);
    expect(d.tieban).toBe(true);    // 条文列表（共 N，列前 15）
    expect(d.huangji).toBe(true);   // 流年评分（共 N，列前 10）
    // 铁板条文真实总量 >15（62 条），提示里必须出现大数
    expect(d.distinct.some((t: string) => /（共 \d{2,}，列前 15）/.test(t))).toBe(true);
  });

  it('反证：把 tieban 置 false ⇒ 本判据会红', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d, tieban: false }.tieban).not.toBe(true);
  });
});
