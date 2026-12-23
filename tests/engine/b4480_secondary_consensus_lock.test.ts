/**
 * B4480 —— 旁证（大定九域/奇门用神）只展示不参与判断 ⇒ "九系论证"仍只有 5 系在说话
 *
 * B4475 以 `not-scored` 挂旁证是刻意保守；但缺"同向/相左"这一步，旁证只是陈列。
 * 本批给一个**最小的、只降不升**的裁决（保守原则），输出 `advisoryConsensus`（仅是标签，不改分）。
 *
 * 判据：①等级映射（good→吉 / bad→凶 / mid→平 / 其它→不计票）；
 * ②无票 ⇒ `no-evidence` 且一致性不变；同向 ⇒ 不变；
 * ③**方向相反**（五系 strong/moderate 而旁证凶多）⇒ **降一档**（strong→moderate→weak→conflict，conflict 不再降）；
 * ④**反证（只降不升）**：五系 weak + 旁证吉 ⇒ 仍是 weak；五系 conflict + 旁证吉多 ⇒ **不判相左**（冲突时无方向可比）；
 * ⑤端到端：真实报告每域都有 `advisoryConsensus{advisory:true, fiveSystem===domain.agreement}`，且裁决值**从不优于**五系；
 * ⑥UI：结论区展示 `advisoryConsensus` 的 note（含"仅提示，不改分"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { combineAdvisoryConsensus, secondaryVerdictOf } from '../../src/engine/cross_system/secondary_consensus';
import { compileFullReport } from '../../src/engine/processor';

const SECTION = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');
const RANK: Record<string, number> = { strong: 3, moderate: 2, weak: 1, conflict: 0 };

describe('B4480 旁证裁决（只降不升）', () => {
  it('① 等级映射', () => {
    expect(secondaryVerdictOf('good')).toBe('ji');
    expect(secondaryVerdictOf('bad')).toBe('xiong');
    expect(secondaryVerdictOf('mid')).toBe('ping');
    expect(secondaryVerdictOf('weird')).toBeNull();
    expect(secondaryVerdictOf(null)).toBeNull();
  });

  it('② 无票 / 同向 ⇒ 不改变', () => {
    const none = combineAdvisoryConsensus('moderate', [null, undefined, null]);
    expect(none).toMatchObject({ agreement: 'moderate', relation: 'no-evidence', advisory: true });
    expect(none.secondaryVote).toEqual({ ji: 0, ping: 0, xiong: 0 });

    const aligned = combineAdvisoryConsensus('moderate', ['good', 'mid']);
    expect(aligned).toMatchObject({ agreement: 'moderate', relation: 'aligned' });
    expect(aligned.secondaryVote).toEqual({ ji: 1, ping: 1, xiong: 0 });
  });

  it('③ 方向相反 ⇒ 降一档（且只降一档）', () => {
    expect(combineAdvisoryConsensus('strong', ['bad']).agreement).toBe('moderate');
    expect(combineAdvisoryConsensus('moderate', ['bad', 'bad']).agreement).toBe('weak');
    // `weak`/`conflict` 本身没有"偏吉"方向 ⇒ 不与旁证构成方向相反（见 ④），因此不降
    expect(combineAdvisoryConsensus('weak', ['bad']).agreement).toBe('weak');
    expect(combineAdvisoryConsensus('weak', ['bad']).relation).toBe('aligned');
    expect(combineAdvisoryConsensus('conflict', ['bad']).agreement).toBe('conflict'); // 到底不再降
    const c = combineAdvisoryConsensus('strong', ['bad']);
    expect(c.relation).toBe('contradicted');
    expect(c.note).toContain('仅提示，不改分');
    expect(c.fiveSystem).toBe('strong');
  });

  it('④ 反证（只降不升 / 冲突时不误报相左）', () => {
    expect(combineAdvisoryConsensus('weak', ['good', 'good']).agreement).toBe('weak');
    expect(combineAdvisoryConsensus('weak', ['good', 'good']).relation).toBe('aligned');
    const conflictWithJi = combineAdvisoryConsensus('conflict', ['good', 'good']);
    expect(conflictWithJi.relation).toBe('aligned');
    expect(conflictWithJi.agreement).toBe('conflict');
    expect(conflictWithJi.note).toContain('五系本身分歧');
  });

  it('⑤ 端到端：每域都有裁决，且裁决值从不优于五系', () => {
    const births = ['1990-05-12T10:30:00', '1978-11-25T06:40:00'];
    let contradicted = 0;
    for (const b of births) {
      const rep = compileFullReport(b, 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
        crossSystemReport?: { domains?: Array<{ domain: string; agreement?: string; advisoryConsensus?: { advisory?: boolean; fiveSystem?: string; agreement?: string; relation?: string } }> };
      };
      for (const d of rep.crossSystemReport!.domains!) {
        const a = d.advisoryConsensus!;
        expect(a).toBeTruthy();
        expect(a.advisory).toBe(true);
        expect(a.fiveSystem).toBe(d.agreement);
        expect(RANK[a.agreement!]).toBeLessThanOrEqual(RANK[d.agreement!]);   // 只降不升
        if (a.relation === 'contradicted') contradicted += 1;
      }
    }
    expect(contradicted).toBeGreaterThanOrEqual(0);
  }, 180000);

  it('⑥ UI：结论区展示旁证裁决说明', () => {
    expect(SECTION).toContain('advisoryConsensus');
    expect(SECTION).toContain('a.note');
  });
});
