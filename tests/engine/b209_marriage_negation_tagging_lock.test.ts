/**
 * B209 锁：婚姻否定修饰打标修正（剋妻/刑夫/妻有妨类 → MARRIAGE_CONFLICT，防 MF 方向反转）
 *
 * 语料区分度探针（docs/问题发现台账.md B209）：邵子+铁板全库 578 条否定修饰命中抽验
 * 全为刑克/丧偶/离异义，无一成婚义；369/578 无再婚肯定词。
 * B207 实锤：邵子裸条文 4371「剋刑妻宮命不存」（Case A 2023 真值=分手）曾被「妻」字
 * 误标 MARRIAGE_FORMATION——方向反转。
 */
import { describe, it, expect } from 'vitest';
import { tagClauseText } from '../../src/engine/common/event_keyword_rules.ts';
import { lookupClauseEvents } from '../../src/engine/cross_system/clause_event_lookup.ts';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine.ts';

describe('B209 婚姻否定修饰打标修正', () => {
  it('即时打标：剋刑妻宮类不产 MF（无再婚肯定词时）', () => {
    const tags = tagClauseText('剋刑妻宮命不存難知由命不由人蘭房');
    expect(tags).not.toContain('MARRIAGE_FORMATION');
  });

  it('即时打标：再婚语境（剋妻+再娶）MC/MF 并存', () => {
    const tags = tagClauseText('命中定數剋妻房 元配屬鼠定要傷 再娶佳人成婚配 必是屬狗才妥當');
    expect(tags).toContain('MARRIAGE_CONFLICT');
    expect(tags).toContain('MARRIAGE_FORMATION');
  });

  it('即时打标：纯肯定婚词不受影响', () => {
    const tags = tagClauseText('娶妻張氏端正 生子二人');
    expect(tags).toContain('MARRIAGE_FORMATION');
    expect(tags).not.toContain('MARRIAGE_CONFLICT');
  });

  it('引擎域条文 5481（剋刑妻宮，raw 域 4371 文本）经否定修饰修正后含 MC 无 MF（词表层，独立于行接线）', () => {
    const tags = lookupClauseEvents('shaozi', 5481);
    expect(tags).toContain('MARRIAGE_CONFLICT');
    expect(tags).not.toContain('MARRIAGE_FORMATION');
    expect(tags).not.toContain('CAREER_RISE');
  });
});
