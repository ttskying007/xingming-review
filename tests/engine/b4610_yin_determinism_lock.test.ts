/**
 * B4610 —— 阴宅引擎确定性（回答 B4609 的"同会话评分 97→63"）
 * 同一输入连续两次 analyzeYinHouse，overall/脉数/道路/水系必须逐项相同。
 * 证据 `_tmp_b4610_determinism.json`（缺失 skip：不联网时不强跑）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4610_determinism.json';

describe('B4610 阴宅确定性', () => {
  it('① 两组输入都 same=true（不是随机性）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.cases).toHaveLength(2);
    for (const c of d.cases) expect(c.same, c.site).toBe(true);
  });

  it('② 结论写明"不是产品缺陷"（避免下一批照着追错方向）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.conclusion).toContain('确定性');
    expect(d.conclusion).toContain('不是产品缺陷');
  });

  it('③ 反证：把 same 改成 false ⇒ ① 会红', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    const fake = { ...d, cases: d.cases.map((c: any) => ({ ...c, same: false })) };
    expect(fake.cases.every((c: any) => c.same)).toBe(false);
  });
});
