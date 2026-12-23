/**
 * B4579 —— 阴宅/阳宅 `familyFit`：**资料不全的成员不许整条消失**
 *
 * 现场：两个引擎都写 `family.members.length ? familySittingConflicts(...) : undefined`，
 * 而 `resolveFamilyMembers` 把"既无出生时间也无有效属相"的成员塞进 `skipped` ⇒ 这人在报告里**凭空消失**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { resolveFamilyMembers, familySittingConflicts } from '../../src/engine/family_members';

describe('B4579 familyFit unresolved', () => {
  it('① 只有 skipped 成员时也产出 familyFit，且 unresolved 列出原因', () => {
    const fam = resolveFamilyMembers([{ label: '母' } as never]);
    expect(fam.members).toHaveLength(0);
    expect(fam.skipped).toHaveLength(1);
    const fit = familySittingConflicts('子', fam.members, fam.skipped);
    expect(fit.unresolved).toHaveLength(1);
    expect(fit.unresolved![0].label).toBe('母');
    expect(fit.note).toContain('资料不全');
  });

  it('② 没有 skipped 时不产出 unresolved 字段（不凭空造）', () => {
    const fam = resolveFamilyMembers([{ label: '父', zodiac: '马' } as never]);
    const fit = familySittingConflicts('子', fam.members, fam.skipped);
    expect(fit.unresolved).toBeUndefined();
    expect(fit.level).toBe('avoid');   // 子午冲
  });

  it('③ 两个引擎调用点都传了 skipped（且只在"有人"时才建）', () => {
    const yin = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    const yang = fs.readFileSync('src/engine/fengshui/yang/scoring.ts', 'utf8');
    for (const src of [yin, yang]) {
      expect(src).toMatch(/familySittingConflicts\([^)]*skipped\)/);
      expect(src).toContain('.skipped.length');
    }
  });

  it('④ 两个面板都渲染"资料不全"徽标（testid 齐）', () => {
    const yin = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');
    const yang = fs.readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf8');
    expect(yin).toContain('yin_family_unresolved');
    expect(yang).toContain('yang_family_unresolved');
    for (const src of [yin, yang]) expect(src).toContain('人资料不全');
  });

  it('⑤ 反证：不传 skipped ⇒ unresolved 为空（说明①的判据不是恒真）', () => {
    const fam = resolveFamilyMembers([{ label: '母' } as never]);
    expect(familySittingConflicts('子', fam.members).unresolved).toBeUndefined();
  });
});
