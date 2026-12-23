/**
 * B4578 —— 居家「家庭成员命卦」：资料不全的成员**不许被静默丢弃**
 *
 * 现场：`analyzeFamilyMembersGua` 用 `filter(m => m.birthYear>=1900 && <=2100)`，
 * 只录了属相（或没填性别）的家人**整条消失** —— 用户以为"系统漏了我家人"。
 * 处置：保留并在 `status:'undecided'` + `reason` 里说清缺什么；面板单独样式渲染。
 * 反证：资料齐全的成员必须仍是 `resolved` 且宅命相配判定不变。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeFamilyMembersGua } from '../../src/engine/fengshui/yang/family_events';

const PANEL = 'src/components/panels/FengshuiHomeLayoutPanel.tsx';

describe('B4578 家庭成员命卦（资料不全可见）', () => {
  const members: any[] = [
    { role: '户主', birthYear: 1978, gender: 'male' },
    { role: '母', zodiac: '马' },                       // 只有属相
    { role: '子', birthYear: 2005, gender: 'male' },
  ];

  it('① 三人都在列表里（此前只有 2 人）', () => {
    const r = analyzeFamilyMembersGua('子', members);
    expect(r).toHaveLength(3);
    expect(r.filter((x) => x.status === 'resolved')).toHaveLength(2);
  });

  it('② 未判定成员带原因，且命卦为空串（不编）', () => {
    const r = analyzeFamilyMembersGua('子', members);
    const m = r.find((x) => x.role === '母')!;
    expect(m.status).toBe('undecided');
    expect(m.reason).toContain('出生年');
    expect(m.personalGua).toBe('');
    expect(m.auspiciousDirections).toEqual([]);
  });

  it('③ 反证：资料齐全者仍 resolved 且宅命判定仍在（不误伤）', () => {
    const r = analyzeFamilyMembersGua('子', members);
    const h = r.find((x) => x.role === '户主')!;
    expect(h.status).toBe('resolved');
    expect(h.personalGua).toMatch(/^[坎离震巽乾坤艮兑]$/);
    expect(typeof h.isMatched).toBe('boolean');
    expect(h.auspiciousDirections.length).toBeGreaterThan(0);
  });

  it('④ 面板：未判定分支有独立样式与 testid', () => {
    const src = fs.readFileSync(PANEL, 'utf8');
    expect(src).toContain("ma.status === 'undecided'");
    expect(src).toContain('home_member_undecided');
    expect(src).toContain('命卦未判定');
  });
});
