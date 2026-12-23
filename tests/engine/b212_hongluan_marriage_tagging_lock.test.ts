/**
 * B212 锁：红鸾（紅鷥/紅鸞/紅鸾）→ MARRIAGE_FORMATION 打标
 *
 * B211 后续：神煞流年条文域修正后（正典域 1111-12888），Case A 红鸾条文
 * （正典 4371「命遇紅鷥事遂心」）零标签——吉庆类缺口。
 * 语料区分度探针：邵子+铁板全库 29 条抽验，婚义主象（姻緣天配/才子佳人主結姻/
 * 「不遇紅鷥不得成」成婚必要条件表述），传统星命红鸾主婚喜通行口径；
 * 添丁/科名/泛喜庆为次象不建模（主象归类 B370 洞房先例，developer_note）。
 * 天喜不收（添丁/泛吉混杂无主象）。
 */
import { describe, it, expect } from 'vitest';
import { tagClauseText } from '../../src/engine/common/event_keyword_rules.ts';
import { lookupClauseEvents } from '../../src/engine/cross_system/clause_event_lookup.ts';
import { mapRealIdToEngineId } from '../../src/engine/shaozi/shaozi_real_id_map.ts';

describe('B212 红鸾婚喜打标', () => {
  it('即时打标：红鸾条文产 MF（Case A 正典 4371 命遇紅鷥）', () => {
    expect(tagClauseText('命遇紅鷥事遂心 百般吉慶集相臨 逢凶化吉皆無陰')).toContain('MARRIAGE_FORMATION');
    expect(tagClauseText('紅鷥照命正生申 才子佳人主結姻 廣有君恩榮紫誥')).toContain('MARRIAGE_FORMATION');
  });

  it('即时打标：红鸾异体字全形覆盖（紅鸞/紅鸾）', () => {
    expect(tagClauseText('紅鸞入命喜重重 滿院花開喜向榮')).toContain('MARRIAGE_FORMATION');
    expect(tagClauseText('紅鸾入命主享通 如意吉祥百樣同')).toContain('MARRIAGE_FORMATION');
  });

  it('即时打标：天喜不收（添丁/泛吉混杂，无主象）', () => {
    const tags = tagClauseText('命逢天喜主禎祥 好事臨身三兩場 舉動謀為無不利');
    expect(tags).not.toContain('MARRIAGE_FORMATION');
  });

  it('映射面：正典 4371 → 引擎域 2823 标签含 MF（Case A 2021 婚喜真值候选通道）', () => {
    const eng = mapRealIdToEngineId(4371);
    expect(eng).toBe(2823);
    expect(lookupClauseEvents('shaozi', eng!)).toContain('MARRIAGE_FORMATION');
  });
});
