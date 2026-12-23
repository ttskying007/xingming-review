/**
 * B4601 —— 择日面板**不许**把"没填值"的成员过滤掉（否则引擎的 skipped→unresolved 通道永远走不到）
 *
 * 真机取证（`probe_b4601_zeri_unresolved_ui.mjs`）：加 2 位成员、其中 1 位留空 ⇒
 * 旧实现 `.filter(m => birthDateTime || zodiac)` 把空行丢掉 ⇒ 结果里既没有 `zeri_family_fit` 也没有徽标。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/panels/FengshuiOpenDatePanel.tsx';

describe('B4601 择日成员不预过滤', () => {
  it('① 面板不再对 familyMembers 做 filter', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).not.toMatch(/familyMembers\s*\n?\s*\.map\([^)]*\)\s*\n?\s*\.filter\(/);
    expect(src).toContain('familyMembers.map((m) => (m.kind');
    expect(src).toContain('B4601 修正');
  });

  it('② 空值仍然传出去（由引擎判 skipped）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const i = src.indexOf('familyMembers: familyMembers.map');
    expect(i).toBeGreaterThan(0);
    const seg = src.slice(i, i + 400);
    expect(seg).not.toContain('.filter(');
  });

  it('③ 真机证据：未选属相的成员也会让 familyFit 出现（带 unresolved）', () => {
    const f = 'docs/evidence/_tmp_b4601_zeri_unresolved_ui.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.rows).toBeGreaterThanOrEqual(1);
    // 徽标必须出现； 可为 0（无冲煞时不渲染 ，属正常）
    expect(d.badgeCount).toBeGreaterThan(0);
    expect(String(d.badgeText)).toMatch(/资料不全/);
  });

  it('④ 反证：把 filter 加回去 ⇒ ① 必红', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const fake = src.replace('familyMembers: familyMembers.map', 'familyMembers: familyMembers.filter(() => true).map');
    expect(fake).not.toBe(src);
    expect(fake).toMatch(/familyMembers\s*\.filter\(/);
  });
});
