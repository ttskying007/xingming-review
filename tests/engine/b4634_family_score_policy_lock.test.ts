/**
 * B4634 —— 「家人冲煞是否计分」做成可配置纯函数，**默认全 0（行为不变）**
 *
 * 目的：把产品裁定（主命/扣分/封顶）与"接线"分开。现在改数字即可，不必再设计口径。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { FAMILY_SCORE_POLICY, familyScorePenalty } from '../../src/engine/family_members';

describe('B4634 家人冲煞计分策略', () => {
  it('① 默认策略全 0 ⇒ 任何等级都扣 0（行为与现在一致）', () => {
    expect(FAMILY_SCORE_POLICY.avoidPenalty).toBe(0);
    expect(FAMILY_SCORE_POLICY.cautionPenalty).toBe(0);
    for (const lv of ['none', 'caution', 'avoid', 'unjudged', undefined] as const) {
      expect(familyScorePenalty(lv)).toBe(0);
    }
  });

  it('② 假设策略下按等级算，且**只降不升** + 封顶生效', () => {
    const p = { avoidPenalty: 3, cautionPenalty: 2, yearLevelPenalizes: false, capPerSystem: 2.5 };
    expect(familyScorePenalty('avoid', p)).toBe(2.5);     // 封顶
    expect(familyScorePenalty('caution', p)).toBe(2);
    expect(familyScorePenalty('none', p)).toBe(0);
    expect(familyScorePenalty('unjudged', p)).toBe(0);
    // 负值/NaN 一律当 0（不许"扣负分 = 加分"）
    expect(familyScorePenalty('avoid', { ...p, avoidPenalty: -5 })).toBe(0);
    expect(familyScorePenalty('avoid', { ...p, avoidPenalty: NaN })).toBe(0);
  });

  it('③ **当前引擎未调用它**（所以本批零行为变更）', () => {
    for (const f of [
      'src/engine/fengshui/yin/index.ts',
      'src/engine/fengshui/yang/scoring.ts',
      'src/engine/date_selection/index.ts',
    ]) {
      expect(fs.readFileSync(f, 'utf8'), f).not.toContain('familyScorePenalty');
    }
  });

  it('④ 反证：把 avoidPenalty 默认改成 3 ⇒ ① 会红', () => {
    const fake = { ...FAMILY_SCORE_POLICY, avoidPenalty: 3 };
    expect(familyScorePenalty('avoid', fake)).toBe(3);
    expect(familyScorePenalty('avoid')).toBe(0);
  });
});
