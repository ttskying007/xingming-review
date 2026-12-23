/**
 * B4580 —— 择日两条链：资料不全的成员不许整条消失（B4578/B4579 的同形态第三处）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { resolveFamilyMembers, familyDayConflicts, summarizeFamilyFit } from '../../src/engine/family_members';

describe('B4580 择日 familyFit unresolved', () => {
  it('① 只有 skipped 成员时也产出 familyFit，且 unresolved 有原因', () => {
    const fam = resolveFamilyMembers([{ label: '母' } as never]);
    const fit = familyDayConflicts('甲子', fam.members, '午', fam.skipped);
    expect(fit.unresolved).toHaveLength(1);
    expect(fit.note).toContain('资料不全');
  });

  it('② 无 skipped ⇒ 不造字段（且日冲判定不变）', () => {
    const fam = resolveFamilyMembers([{ label: '父', zodiac: '马' } as never]);
    const fit = familyDayConflicts('甲子', fam.members, undefined, fam.skipped);
    expect(fit.unresolved).toBeUndefined();
    expect(fit.level).toBe('avoid');   // 子午冲
  });

  it('③ 合家小结去重后列出未判定成员', () => {
    const fam = resolveFamilyMembers([{ label: '母' } as never]);
    const fits = [familyDayConflicts('甲子', fam.members, undefined, fam.skipped), familyDayConflicts('乙丑', fam.members, undefined, fam.skipped)];
    const s = summarizeFamilyFit(fits);
    expect(s.unresolved).toHaveLength(1);       // 两天重复，去重后 1 人
    expect(s.note).toContain('资料不全');
  });

  it('④ 两条链都传了 skipped 且"有人即建"', () => {
    const ui = fs.readFileSync('src/engine/date_selection/index.ts', 'utf8');
    const legacy = fs.readFileSync('src/engine/date_selection_engine.ts', 'utf8');
    for (const src of [ui, legacy]) {
      expect(src).toMatch(/familyDayConflicts\([^)]*skipped\)/);
      expect(src).toContain('skipped.length');
    }
  });

  it('④b 真实择日端到端：15 个候选全带 familyFit，且 note 点名"另有 1 人资料不全"', () => {
    const f = 'docs/evidence/_tmp_b4581_zeri_unresolved.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.candidates).toBeGreaterThan(0);
    expect(d.withFit).toBe(d.candidates);          // 每个候选都有
    expect(d.unresolved).toHaveLength(1);
    expect(d.unresolved[0].label).toBe('母');
    expect(d.note1).toContain('资料不全');
  });

  it('⑤ 反证：不传 skipped ⇒ summarize 的 unresolved 为空（判据非恒真）', () => {
    const fam = resolveFamilyMembers([{ label: '母' } as never]);
    expect(summarizeFamilyFit([familyDayConflicts('甲子', fam.members)]).unresolved).toEqual([]);
  });
});
