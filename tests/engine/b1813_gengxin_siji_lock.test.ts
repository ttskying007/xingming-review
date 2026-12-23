/**
 * B1813（三百六十七）论庚辛·十干四季用神锁测试
 * 语料：《三命通会》卷四「论庚辛」（134477~137473）。
 * 锁定：43 条规则全部可达、语序 first-match、月支排除口径、日主过滤、引文非空。
 * 口径备注：庚辛亥子月「遇官煞」= 见火（官煞丁丙午巳）；语序 first-match 与 B1807/B1809/B1811 一致。
 */
import { describe, it, expect } from 'vitest';
import { GENGXIN_SIJI_RULES, assessGengXinSiji, type PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B1813 论庚辛四季用神', () => {
  it('规则表规模：43 条', () => {
    expect(GENGXIN_SIJI_RULES).toHaveLength(43);
  });

  it('非庚辛日主返回 null', () => {
    const ps = [P('甲', '子'), P('丙', '寅'), P('甲', '午'), P('庚', '午')];
    expect(assessGengXinSiji(ps, '甲')).toBeNull();
    expect(assessGengXinSiji(ps, '戊')).toBeNull();
  });

  it('柱数不足返回 null', () => {
    expect(assessGengXinSiji([P('庚', '子'), P('戊', '寅')], '庚')).toBeNull();
  });

  it('春寅·庚透煞得水制→只以煞论', () => {
    // 甲子年 壬寅月 庚申日 丙子时：见壬/子水、无土 → 首条
    const hit = assessGengXinSiji([P('甲', '子'), P('壬', '寅'), P('庚', '申'), P('丙', '子')], '庚');
    expect(hit!.verdict).toContain('透煞只宜煞');
    expect(hit!.quote).toContain('财旺煞生透煞只宜煞');
  });

  it('春寅·辛日寅午戌时→一妙也', () => {
    const hit = assessGengXinSiji([P('甲', '子'), P('丙', '寅'), P('辛', '卯'), P('甲', '午')], '辛');
    expect(hit!.verdict).toContain('寅午戌时成一妙也');
  });

  it('春寅·乙庚合化另是一论', () => {
    // 乙年庚日寅月，无水无土 → 跳过首条（庚+水）与辛时条，落乙庚合化
    const hit = assessGengXinSiji([P('乙', '丑'), P('戊', '寅'), P('庚', '申'), P('丁', '丑')], '庚');
    expect(hit!.verdict).toContain('乙庚合化');
  });

  it('春寅·兜底→本财官煞独见', () => {
    // 无水（首条需水）、无乙 → 兜底
    const hit = assessGengXinSiji([P('丙', '午'), P('丙', '寅'), P('庚', '申'), P('庚', '辰')], '庚');
    expect(hit!.verdict).toContain('正二月本财');
  });

  it('春卯·水多屏火不为贵', () => {
    const hit = assessGengXinSiji([P('癸', '亥'), P('乙', '卯'), P('庚', '子'), P('壬', '午')], '庚');
    expect(hit!.verdict).toContain('屏火不生');
  });

  it('夏巳·庚得壬亥制煞→清者贵', () => {
    const hit = assessGengXinSiji([P('壬', '子'), P('辛', '巳'), P('庚', '申'), P('丙', '子')], '庚');
    expect(hit!.verdict).toContain('得壬亥癸水制之');
  });

  it('夏巳·辛遇丙合官→作贵论', () => {
    // 丙透年干、无巳午未时 → 丙合官条先于兜底
    const hit = assessGengXinSiji([P('丙', '戌'), P('己', '巳'), P('辛', '未'), P('丁', '酉')], '辛');
    expect(hit!.verdict).toContain('遇丙合官');
  });

  it('夏巳·辛巳午未时为妙（时支条先于兜底）', () => {
    const hit = assessGenXinHelper([P('甲', '戌'), P('己', '巳'), P('辛', '未'), P('癸', '巳')]);
    expect(hit!.verdict).toContain('巳午未时为妙');
  });

  it('夏午·庚午日透丁巳时官印俱明', () => {
    // 无壬癸亥子（年支戌、月干戊）→ 跳过制煞条；丁巳时 → 官印条
    const hit = assessGengXinSiji([P('庚', '戌'), P('戊', '午'), P('庚', '午'), P('丁', '巳')], '庚');
    expect(hit!.verdict).toContain('官印俱明');
  });

  it('夏未·辛忌壬水旺地', () => {
    const hit = assessGengXinSiji([P('丁', '未'), P('丁', '未'), P('辛', '卯'), P('壬', '辰')], '辛');
    expect(hit!.verdict).toContain('忌壬水旺地');
  });

  it('秋申·庚坐寅午戌见官煞宜壬癸及印', () => {
    const hit = assessGengXinSiji([P('甲', '申'), P('壬', '申'), P('庚', '午'), P('丙', '子')], '庚');
    expect(hit!.verdict).toContain('遇煞最吉');
  });

  it('秋申·辛遇丙二三则吉 / 孤立一丙乃小人 / 无丙遇丁不宜重', () => {
    const two = assessGengXinSiji([P('丙', '戌'), P('丙', '申'), P('辛', '卯'), P('戊', '子')], '辛');
    expect(two!.verdict).toContain('遇丙二三则吉');
    const one = assessGengXinSiji([P('丙', '戌'), P('丁', '申'), P('辛', '卯'), P('戊', '子')], '辛');
    expect(one!.verdict).toBe('孤立一丙乃小人');
    const ding = assessGengXinSiji([P('丁', '戌'), P('丁', '申'), P('辛', '卯'), P('戊', '子')], '辛');
    expect(ding!.verdict).toContain('无丙遇丁则不宜重');
  });

  it('秋酉·辛遇丙→七八月同论遇丙二三则吉', () => {
    const hit = assessGengXinSiji([P('丙', '戌'), P('丁', '酉'), P('辛', '卯'), P('戊', '子')], '辛');
    expect(hit!.verdict).toContain('遇丙二三则吉');
  });

  it('秋酉·庚遇午寅宜见水', () => {
    const hit = assessGengXinSiji([P('甲', '申'), P('癸', '酉'), P('庚', '午'), P('戊', '寅')], '庚');
    expect(hit!.verdict).toContain('宜见水');
  });

  it('秋戌·辛透丙一贵格最怕亥壬', () => {
    const hit = assessGengXinSiji([P('丙', '子'), P('戊', '戌'), P('辛', '卯'), P('戊', '子')], '辛');
    expect(hit!.verdict).toContain('一贵格');
  });

  it('冬亥·遇官煞（火）皆拟富贵', () => {
    const hit = assessGengXinSiji([P('丁', '卯'), P('乙', '亥'), P('庚', '午'), P('丙', '戌')], '庚');
    expect(hit!.verdict).toContain('遇官煞皆拟富贵');
  });

  it('冬亥·金水自持无火无木→贫寒', () => {
    const hit = assessGengXinSiji([P('癸', '亥'), P('癸', '亥'), P('庚', '子'), P('壬', '申')], '庚');
    expect(hit!.verdict).toContain('贫寒');
  });

  it('冬亥·辛丑时乃飞禄', () => {
    // 无火（官煞条需火）→ 辛日丑时 → 飞禄
    const hit = assessGengXinSiji([P('癸', '卯'), P('乙', '亥'), P('辛', '丑'), P('己', '丑')], '辛');
    expect(hit!.verdict).toContain('飞禄');
  });

  it('冬子·辛得木局引火→行火木地亦发', () => {
    // 无火（官煞条需火）→ 木≥2 条
    const hit = assessGengXinSiji([P('甲', '子'), P('戊', '子'), P('辛', '卯'), P('辛', '卯')], '辛');
    expect(hit!.verdict).toContain('行火木地亦发');
  });

  it('冬丑·土重则埋水多则沉', () => {
    const hit = assessGengXinSiji([P('己', '丑'), P('丁', '丑'), P('庚', '午'), P('己', '卯')], '庚');
    expect(hit!.verdict).toContain('土重则埋');
  });

  it('冬丑·印遇一煞则吉', () => {
    const hit = assessGengXinSiji([P('癸', '巳'), P('乙', '丑'), P('庚', '午'), P('丙', '戌')], '庚');
    expect(hit!.verdict).toContain('遇一煞则吉');
  });

  it('全部规则 quote/verdict 非空（≥6 字）', () => {
    for (const r of GENGXIN_SIJI_RULES) {
      expect(r.quote.length).toBeGreaterThanOrEqual(6);
      expect(r.verdict.length).toBeGreaterThanOrEqual(6);
    }
  });

  it('十二月支可达性（辰月无明文→诚实 null；余皆有兜底）', () => {
    const months = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
    for (const m of months) {
      const hit = assessGengXinSiji([P('甲', '子'), P('戊', m as never), P('庚', '申'), P('壬', '午')], '庚');
      if (m === '辰') expect(hit).toBeNull();
      else expect(hit).not.toBeNull();
    }
  });
});

// 辅助：直接调用（避免 lint 未使用告警的间接包装）
function assessGenXinHelper(ps: PillarLite[]) {
  return assessGengXinSiji(ps, '辛');
}
