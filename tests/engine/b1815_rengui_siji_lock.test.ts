/**
 * B1815（三百六十九）论壬癸·十干四季用神锁测试
 * 语料：《三命通会》卷四「论壬癸」（卷四末段，1344 行起）。
 * 锁定：规则表规模/语序 first-match/月支排除口径/日主过滤/十二月支可达性/引文非空。
 * 口径备注：春季金重坏木用（须无木透）；冬飞天禄马怕火土；辰月兜底仅 2 条（原文条目少）。
 */
import { describe, it, expect } from 'vitest';
import { RENGUI_SIJI_RULES, assessRenGuiSiji, type PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B1815 论壬癸四季用神', () => {
  it('规则表规模：41 条', () => {
    expect(RENGUI_SIJI_RULES).toHaveLength(41);
  });

  it('非壬癸日主返回 null', () => {
    const ps = [P('甲', '子'), P('丙', '寅'), P('甲', '午'), P('庚', '午')];
    expect(assessRenGuiSiji(ps, '甲')).toBeNull();
    expect(assessRenGuiSiji(ps, '戊')).toBeNull();
  });

  it('柱数不足返回 null', () => {
    expect(assessRenGuiSiji([P('壬', '子'), P('壬', '寅')], '壬')).toBeNull();
  });

  it('春寅·壬透甲+寅辰午戌日→清者贵', () => {
    const hit = assessRenGuiSiji([P('甲', '戌'), P('丙', '寅'), P('壬', '辰'), P('壬', '子')], '壬');
    expect(hit!.verdict).toContain('干透一甲');
  });

  it('春寅·癸日甲寅时→刑合格', () => {
    const hit = assessRenGuiSiji([P('庚', '子'), P('戊', '寅'), P('癸', '亥'), P('甲', '寅')], '癸');
    expect(hit!.verdict).toContain('刑合格');
  });

  it('春寅·金重无木→坏木用', () => {
    const hit = assessRenGuiSiji([P('辛', '丑'), P('戊', '寅'), P('壬', '申'), P('辛', '丑')], '壬');
    expect(hit!.verdict).toContain('金重');
  });

  it('春寅·兜底→用木喜比肩食伤', () => {
    // 无甲透（避首条）、癸非甲寅时、非金重 → 兜底
    const hit = assessRenGuiSiji([P('丙', '戌'), P('丙', '寅'), P('壬', '辰'), P('壬', '子')], '壬');
    expect(hit!.verdict).toContain('春生用木');
  });

  it('春卯·壬遇戊己庚辛→一贵格', () => {
    const hit = assessRenGuiSiji([P('戊', '戌'), P('己', '卯'), P('壬', '午'), P('辛', '丑')], '壬');
    expect(hit!.verdict).toContain('一贵格');
  });

  it('春卯·癸日甲寅时→拟贵格', () => {
    const hit = assessRenGuiSiji([P('庚', '子'), P('己', '卯'), P('癸', '亥'), P('甲', '寅')], '癸');
    expect(hit!.verdict).toContain('拟贵格');
  });

  it('春辰·透甲+坐辰午寅戌→骑龙虎则贵', () => {
    const hit = assessRenGuiSiji([P('甲', '戌'), P('戊', '辰'), P('壬', '午'), P('庚', '子')], '壬');
    expect(hit!.verdict).toContain('骑龙虎');
  });

  it('春辰·兜底→煞印官印一格', () => {
    const hit = assessRenGuiSiji([P('庚', '子'), P('戊', '辰'), P('壬', '申'), P('辛', '丑')], '壬');
    expect(hit!.verdict).toContain('煞印之名');
  });

  it('夏巳·壬遇戊庚辛一透→可拟贵', () => {
    const hit = assessRenGuiSiji([P('戊', '戌'), P('己', '巳'), P('壬', '午'), P('庚', '子')], '壬');
    expect(hit!.verdict).toContain('可拟贵');
  });

  it('夏巳·癸日申酉辰巳午未丑卯时→就财富贵', () => {
    const hit = assessRenGuiSiji([P('戊', '戌'), P('丁', '巳'), P('癸', '丑'), P('辛', '卯')], '癸');
    expect(hit!.verdict).toContain('就财富贵');
  });

  it('夏巳·兜底→火土为用不宜比劫', () => {
    const hit = assessRenGuiSiji([P('甲', '戌'), P('己', '巳'), P('壬', '申'), P('甲', '辰')], '壬');
    expect(hit!.verdict).toContain('火土为用');
  });

  it('夏午·庚戊透→从煞不忌', () => {
    const hit = assessRenGuiSiji([P('庚', '戌'), P('壬', '午'), P('壬', '申'), P('戊', '申')], '壬');
    expect(hit!.verdict).toContain('从煞不忌');
  });

  it('夏未·丙辰丁巳时→煞印一格功名', () => {
    const hit = assessRenGuiSiji([P('丙', '戌'), P('丁', '未'), P('壬', '子'), P('丙', '辰')], '壬');
    expect(hit!.verdict).toContain('煞印一格');
  });

  it('夏未·壬透戊己+坐寅辰午戌→富贵可拟', () => {
    const hit = assessRenGuiSiji([P('戊', '戌'), P('丁', '未'), P('壬', '午'), P('己', '酉')], '壬');
    expect(hit!.verdict).toContain('富贵可拟');
  });

  it('秋申·岁月俱寅得辰戌时→煞印论', () => {
    const hit = assessRenGuiSiji([P('甲', '寅'), P('壬', '申'), P('壬', '子'), P('甲', '辰')], '壬');
    expect(hit!.verdict).toContain('以煞印论');
  });

  it('秋申·止一丙孤栖→申子辰上行南无害', () => {
    const hit = assessRenGuiSiji([P('丙', '子'), P('戊', '申'), P('壬', '子'), P('壬', '子')], '壬');
    expect(hit!.verdict).toContain('孤栖');
  });

  it('秋申·癸日庚申时→合禄', () => {
    const hit = assessRenGuiSiji([P('戊', '戌'), P('庚', '申'), P('癸', '亥'), P('庚', '申')], '癸');
    expect(hit!.verdict).toContain('合禄');
  });


  it('秋酉·遇戊字及戊申时→顺则贵逆则富', () => {
    const hit = assessRenGuiSiji([P('戊', '戌'), P('癸', '酉'), P('壬', '申'), P('戊', '申')], '壬');
    expect(hit!.verdict).toContain('顺则贵');
  });

  it('秋戌·遇庚→煞印官印一格富贵', () => {
    const hit = assessRenGuiSiji([P('庚', '子'), P('丙', '戌'), P('壬', '申'), P('庚', '子')], '壬');
    expect(hit!.verdict).toContain('得全阳及遇庚');
  });

  it('秋戌·重木→金木交争防', () => {
    const hit = assessRenGuiSiji([P('甲', '子'), P('甲', '戌'), P('壬', '申'), P('壬', '寅')], '壬');
    expect(hit!.verdict).toContain('金木交争');
  });

  it('冬亥·全阳得甲丙→行东南大发', () => {
    const hit = assessRenGuiSiji([P('甲', '子'), P('乙', '亥'), P('壬', '子'), P('丙', '午')], '壬');
    expect(hit!.verdict).toContain('行东南大发');
  });

  it('冬亥·见丁→合化亦吉', () => {
    const hit = assessRenGuiSiji([P('丁', '卯'), P('乙', '亥'), P('壬', '子'), P('壬', '子')], '壬');
    expect(hit!.verdict).toContain('合化亦吉');
  });

  it('冬亥·癸见戊→官印巳煞印忌丙丁', () => {
    const hit = assessRenGuiSiji([P('戊', '子'), P('乙', '亥'), P('癸', '丑'), P('癸', '亥')], '癸');
    expect(hit!.verdict).toContain('全阴乃飞禄');
  });

  it('冬子·遇丙丁→宜行酉地吉', () => {
    const hit = assessRenGuiSiji([P('丙', '子'), P('庚', '子'), P('壬', '申'), P('丁', '未')], '壬');
    expect(hit!.verdict).toContain('宜行酉地');
  });

  it('冬子·癸见戊→飞禄刑合夹丘', () => {
    const hit = assessRenGuiSiji([P('戊', '子'), P('庚', '子'), P('癸', '亥'), P('癸', '亥')], '癸');
    expect(hit!.verdict).toContain('飞禄食木');
  });

  it('冬丑·遇丙丁→宜行酉地', () => {
    const hit = assessRenGuiSiji([P('丙', '子'), P('丁', '丑'), P('壬', '申'), P('壬', '子')], '壬');
    expect(hit!.verdict).toContain('宜行酉地');
  });

  it('冬丑·癸遇庚辛→申酉时煞印', () => {
    const hit = assessRenGuiSiji([P('辛', '丑'), P('乙', '丑'), P('癸', '卯'), P('庚', '申')], '癸');
    expect(hit!.verdict).toContain('申时酉时乃煞印');
  });

  it('冬丑·兜底→官煞多遇丙丁行酉', () => {
    const hit = assessRenGuiSiji([P('甲', '戌'), P('丁', '丑'), P('壬', '辰'), P('甲', '辰')], '壬');
    expect(hit!.verdict).toContain('丑月官煞多');
  });

  it('全部规则 quote/verdict 非空（≥6 字）', () => {
    for (const r of RENGUI_SIJI_RULES) {
      expect(r.quote.length).toBeGreaterThanOrEqual(6);
      expect(r.verdict.length).toBeGreaterThanOrEqual(6);
    }
  });

  it('十二月支全部可达（无诚实缺口）', () => {
    const months = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
    for (const m of months) {
      const hit = assessRenGuiSiji([P('甲', '戌'), P('壬', m as never), P('壬', '子'), P('甲', '辰')], '壬');
      expect(hit, `月支 ${m} 应有兜底`).not.toBeNull();
    }
  });
});
