import { describe, it, expect } from 'vitest';
import { tiebanClauseEvents } from '../../src/engine/tieban/tieban_clause_events';
import { shaoziClauseEvents } from '../../src/engine/shaozi/shaozi_clause_events';
import { huangjiClauseEvents } from '../../src/engine/huangji/huangji_clause_events';
import { dadingClauseEvents } from '../../src/engine/dading/dading_clause_events';
import { tagClauseText } from '../../src/engine/common/event_keyword_rules';

const VALID_EVENTS = [
  'MARRIAGE_FORMATION', 'MARRIAGE_CONFLICT', 'PREGNANCY_SIGNAL', 'BIRTH_SIGNAL',
  'CAREER_RISE', 'CAREER_BLOCK', 'WEALTH_GAIN', 'WEALTH_LOSS',
  'PROPERTY_EVENT', 'PARENT_EVENT', 'SIBLING_EVENT', 'HEALTH_EVENT',
  'MIGRATION_EVENT', 'LEGAL_CONFLICT', 'EXAM_CERTIFICATION', 'REPUTATION_EVENT',
  'OTHER_EVENT',
];

describe('clause_events 神数条文打标', () => {
  it('铁板：映射文件存在且至少 2000 条有标签', () => {
    const keys = Object.keys(tiebanClauseEvents);
    expect(keys.length).toBeGreaterThan(2000);
    // 所有标签值 ∈ EventType
    for (const tags of Object.values(tiebanClauseEvents)) {
      for (const t of tags) expect(VALID_EVENTS).toContain(t);
    }
  });

  it('铁板：id 无重复', () => {
    const ids = Object.keys(tiebanClauseEvents).map(Number);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('邵子：映射文件存在且至少 1000 条有标签', () => {
    const keys = Object.keys(shaoziClauseEvents);
    expect(keys.length).toBeGreaterThan(1000);
    for (const tags of Object.values(shaoziClauseEvents)) {
      for (const t of tags) expect(VALID_EVENTS).toContain(t);
    }
  });

  it('邵子：id 无重复', () => {
    const ids = Object.keys(shaoziClauseEvents).map(Number);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('皇极：映射文件存在且至少 1000 条有标签', () => {
    const keys = Object.keys(huangjiClauseEvents);
    expect(keys.length).toBeGreaterThan(1000);
    for (const tags of Object.values(huangjiClauseEvents)) {
      for (const t of tags) expect(VALID_EVENTS).toContain(t);
    }
  });

  it('皇极：id 无重复', () => {
    const ids = Object.keys(huangjiClauseEvents).map(Number);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('大定：占位文件存在但为空', () => {
    expect(Object.keys(dadingClauseEvents)).toHaveLength(0);
  });

  it('关键词规则方向互斥：破财→WEALTH_LOSS 仅，不包含 WEALTH_GAIN', () => {
    const tags = tagClauseText('破财');
    expect(tags).toContain('WEALTH_LOSS');
    expect(tags).not.toContain('WEALTH_GAIN');
  });

  it('关键词规则方向互斥：财源广进→WEALTH_GAIN 仅', () => {
    const tags = tagClauseText('财源广进');
    expect(tags).toContain('WEALTH_GAIN');
    expect(tags).not.toContain('WEALTH_LOSS');
  });

  it('关键词规则方向互斥：无 clause 文本同时输出 WEALTH_GAIN 与 WEALTH_LOSS', () => {
    // 抽样检查常见冲突文本
    const samples = ['破财', '损财', '失财', '亏折', '耗财', '财源广进', '生意兴隆', '财帛丰盈', '聚财', '蓄财', '发财', '亏损', '失利'];
    for (const s of samples) {
      const tags = tagClauseText(s);
      const hasBoth = tags.includes('WEALTH_GAIN') && tags.includes('WEALTH_LOSS');
      expect(hasBoth).toBe(false);
    }
  });

  it('关键词规则：破财源/损财源（皇极天书真题）不误标 WEALTH_GAIN', () => {
    // 皇极天书真实条文："小限流年主不安，五月大月破财源"（id 17562）
    // 负面合成词 破财源/损财源 不得因命中 财源 而误标 WEALTH_GAIN
    expect(tagClauseText('破财源')).toContain('WEALTH_LOSS');
    expect(tagClauseText('破财源')).not.toContain('WEALTH_GAIN');
    expect(tagClauseText('损财源')).not.toContain('WEALTH_GAIN');
    // 正例仍成立：财源广进 → WEALTH_GAIN
    expect(tagClauseText('财源广进')).toContain('WEALTH_GAIN');
  });

  it('关键词规则方向互斥：失职→CAREER_BLOCK 仅，不包含 CAREER_RISE', () => {
    expect(tagClauseText('失职')).toContain('CAREER_BLOCK');
    expect(tagClauseText('失职')).not.toContain('CAREER_RISE');
  });

  it('关键词规则方向互斥：再婚→MARRIAGE_CONFLICT 仅，不包含 MARRIAGE_FORMATION', () => {
    expect(tagClauseText('再婚')).toContain('MARRIAGE_CONFLICT');
    expect(tagClauseText('再婚')).not.toContain('MARRIAGE_FORMATION');
  });

  it('关键词规则方向互斥：先考→PARENT_EVENT 仅，不包含 EXAM_CERTIFICATION', () => {
    expect(tagClauseText('先考')).toContain('PARENT_EVENT');
    expect(tagClauseText('先考')).not.toContain('EXAM_CERTIFICATION');
  });

  it('关键词规则正例：升职→CAREER_RISE 含', () => {
    expect(tagClauseText('升职')).toContain('CAREER_RISE');
  });

  it('关键词规则正例：娶妻纳采→MARRIAGE_FORMATION 含', () => {
    expect(tagClauseText('娶妻纳采')).toContain('MARRIAGE_FORMATION');
  });

  it('关键词规则：考试登科→EXAM_CERTIFICATION 含', () => {
    expect(tagClauseText('考试登科')).toContain('EXAM_CERTIFICATION');
  });

  // ── B169：繁简双向词表（神数条文库为繁体语料）+ 财帛/财源负面前瞻 ──
  it('B169 繁体：財帛破耗→WEALTH_LOSS 仅（铁板真题条文，修复前零打标）', () => {
    const tags = tagClauseText('財帛破耗，流年多滯。');
    expect(tags).toContain('WEALTH_LOSS');
    expect(tags).not.toContain('WEALTH_GAIN');
    expect(tagClauseText('破耗財帛。')).toEqual(['WEALTH_LOSS']);
  });

  it('B169 简体同病：财帛破耗（无破字相邻）→ LOSS 仅，不误标 GAIN', () => {
    const tags = tagClauseText('财帛破耗，流年不利。');
    expect(tags).toContain('WEALTH_LOSS');
    expect(tags).not.toContain('WEALTH_GAIN');
    expect(tagClauseText('钱财破耗结怨仇')).not.toContain('WEALTH_GAIN');
  });

  it('B169 繁体正例不受前瞻影响：財源滾滾/财帛丰盈→GAIN', () => {
    expect(tagClauseText('財源滾滾')).toContain('WEALTH_GAIN');
    expect(tagClauseText('财帛丰盈')).toContain('WEALTH_GAIN');
    expect(tagClauseText('財帛廣進')).toContain('WEALTH_GAIN');
  });
});