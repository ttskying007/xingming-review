/**
 * B1291 锁：《新刻星平总会命海全编》卷五婚娶语证互证 + 三合会局口径诚实锁定
 *
 * 语料来源：识典古籍 HY1442《新刻星平总会命海全编》卷五·论男女婚娶刑妻：
 *   「妻星明朗，喬木相親。大運流年，三合才鄉，必主紅鸞吉兆。」（OCR 原样，
 *   docs/gj/txt/minghai_quanbian_juan5_ziping.txt）
 * 与 bazi_marriage_07/08 所引《三命通会》·论正财同句互证（B1291）。
 *
 * 诚实裁定（本锁固化）：
 * 1. 原文明文为**男命财乡**；女命官乡系现行 developer_note 推演扩展，source/description
 *    须保留「推演扩展」诚实标注，不得借新语证洗白为明文。
 * 2. 「旺支在场」口径维持：虚拱（如案例 B 2024 大运戌+命寅=寅午戌缺午虚拱官局）
 *    **不命中**——拱局应期无语证（《命海全编》原文无拱局应婚条文），B1285 终局裁定维持。
 * 3. 案例 B（女 1991 辛未乙未庚寅癸未）2024 甲辰仍为八字 0/3 终局闭档（B1285）。
 */
import { describe, it, expect } from 'vitest';
import { MARRIAGE_EVENT_RULES } from '../../src/engine/bazi/event_rules_marriage.ts';
import { evaluateRules, type BaziEventContext } from '../../src/engine/bazi/event_rule_common.ts';

describe('B1291 命海全编卷五婚娶互证锁', () => {
  it('bazi_marriage_07/08 source 含命海全编互证锚', () => {
    for (const id of ['bazi_marriage_07', 'bazi_marriage_08']) {
      const r = MARRIAGE_EVENT_RULES.find((x) => x.id === id);
      expect(r, id).toBeDefined();
      expect(r!.source).toContain('星平总会命海全编');
      expect(r!.source).toContain('B1291');
    }
  });

  it('女命官乡仍标推演扩展（不得洗白为明文）', () => {
    const r07 = MARRIAGE_EVENT_RULES.find((x) => x.id === 'bazi_marriage_07')!;
    expect(r07.description).toContain('推演扩展');
    expect(r07.description).toContain('虚拱排除');
  });

  it('男命财乡明文基准：庚金男 流年卯+命亥未 → marriage_07 命中', () => {
    // 庚金日主，财=木；命局亥未，流年卯 → 亥卯未木局全，旺支卯在
    const ctx = {
      chart: { year: { zhi: '亥' }, month: { zhi: '未' }, hour: { zhi: '午' } },
      birthYear: 1980, age: 45, year: 2025,
      yearGan: '乙', yearZhi: '卯', yearGanZhi: '乙卯',
      dayGan: '庚', dayZhi: '子', sex: 'male',
      yongshen: null,
    } as unknown as BaziEventContext;
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    const m07 = hits.find((h) => h.rule.id === 'bazi_marriage_07');
    expect(m07).toBeDefined();
    expect(m07!.evidence.some((e) => e.includes('三合财乡红鸾吉兆'))).toBe(true);
  });

  it('案例 B 2024 诚实锁：女庚金 大运戌+命寅=寅午戌缺午虚拱 → marriage_07/08 均不命中', () => {
    // 案例 B：辛未 乙未 庚寅 癸未，2024 甲辰，大运戊戌（2018-2027）
    const ctx = {
      chart: { year: { zhi: '未' }, month: { zhi: '未' }, hour: { zhi: '未' } },
      birthYear: 1991, age: 33, year: 2024,
      yearGan: '甲', yearZhi: '辰', yearGanZhi: '甲辰',
      dayGan: '庚', dayZhi: '寅', sex: 'female',
      dayunGanZhi: '戊戌', dayunGan: '戊', dayunZhi: '戌',
      yongshen: null,
    } as unknown as BaziEventContext;
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    expect(hits.find((h) => h.rule.id === 'bazi_marriage_07')).toBeUndefined();
    expect(hits.find((h) => h.rule.id === 'bazi_marriage_08')).toBeUndefined();
  });

  it('对照：大运戌+命局含午（虚拱补足旺支）→ marriage_08 命中（旺支在场口径成立）', () => {
    // 同为女庚金，命局含午（寅午戌旺支在场），大运戌 → 官乡会局（推演扩展口径内）
    const ctx = {
      chart: { year: { zhi: '午' }, month: { zhi: '未' }, hour: { zhi: '未' } },
      birthYear: 1991, age: 33, year: 2024,
      yearGan: '甲', yearZhi: '辰', yearGanZhi: '甲辰',
      dayGan: '庚', dayZhi: '寅', sex: 'female',
      dayunGanZhi: '戊戌', dayunGan: '戊', dayunZhi: '戌',
      yongshen: null,
    } as unknown as BaziEventContext;
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    const m08 = hits.find((h) => h.rule.id === 'bazi_marriage_08');
    expect(m08).toBeDefined();
    expect(m08!.evidence.some((e) => e.includes('官乡'))).toBe(true);
  });
});
