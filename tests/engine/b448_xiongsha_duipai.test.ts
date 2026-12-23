/**
 * B448 择日日凶神算法对拍（FATAL_STARS 特征空转修复）
 *
 * 审计发现（2026-09-11）：date_selection 无任何模块产出月破/受死/四废/五墓/往亡/归忌/血支/天贼/
 * 杨公忌因素 → zeri_classic_link FATAL_STARS 特征集空转，相关凶煞条文规则全部死码，候选日评分虚高。
 * 本批实装 6 神煞（历例四库逐字）：五墓/四废（协纪）、往亡/血支（考原）、归忌（协纪）、天贼（协纪）；
 * 受死无本地逐字历例（红线4不臆造）、杨公忌需室宿历表（辨讹 zr_yx_001 存目）→ 暂不算，登记。
 */
import { describe, it, expect } from 'vitest';
import {
  isWuMu, isSiFei, isWangWang, isGuiJi, isTianZei, isXueZhi,
} from '../../src/engine/date_selection/utils';
import { extractZeriFeatures } from '../../src/engine/date_selection/zeri_classic_link';
import { evaluateClassicRules } from '../../src/engine/common/classic_rule_engine';
import { zeriPassages } from '../../src/engine/classics/zeri_passages';

describe('B448: 五墓/四废 逐字历例对拍（协纪辨方书）', () => {
  it('五墓：正二月(公历2/3)乙未 四五月(5/6)丙戌 七八月(8/9)辛丑 十月十一月(11/12)壬辰 四季月(4/7/10/1)戊辰', () => {
    expect(isWuMu('乙', '未', 2)).toBe(true);
    expect(isWuMu('乙', '未', 3)).toBe(true);
    expect(isWuMu('丙', '戌', 5)).toBe(true);
    expect(isWuMu('丙', '戌', 6)).toBe(true);
    expect(isWuMu('辛', '丑', 8)).toBe(true);
    expect(isWuMu('辛', '丑', 9)).toBe(true);
    expect(isWuMu('壬', '辰', 11)).toBe(true);
    expect(isWuMu('壬', '辰', 12)).toBe(true);
    expect(isWuMu('戊', '辰', 4)).toBe(true);
    expect(isWuMu('戊', '辰', 1)).toBe(true);
    // 同月异干支 / 异月同干支皆 false
    expect(isWuMu('乙', '未', 4)).toBe(false);
    expect(isWuMu('乙', '丑', 2)).toBe(false);
    expect(isWuMu('甲', '未', 2)).toBe(false);
  });

  it('四废：春庚申辛酉 夏壬子癸亥 秋甲寅乙卯 冬丙午丁巳', () => {
    expect(isSiFei('庚', '申', 2)).toBe(true);
    expect(isSiFei('辛', '酉', 4)).toBe(true);
    expect(isSiFei('壬', '子', 6)).toBe(true);
    expect(isSiFei('癸', '亥', 7)).toBe(true);
    expect(isSiFei('甲', '寅', 8)).toBe(true);
    expect(isSiFei('乙', '卯', 10)).toBe(true);
    expect(isSiFei('丙', '午', 11)).toBe(true);
    expect(isSiFei('丁', '巳', 1)).toBe(true);
    // 跨季不中
    expect(isSiFei('庚', '申', 6)).toBe(false);
    expect(isSiFei('壬', '子', 2)).toBe(false);
  });
});

describe('B448: 往亡/归忌/天贼/血支 逐字历例对拍（考原）', () => {
  it('往亡：正寅二巳三申四亥 五卯六午七酉八子 九辰十未十一戌十二丑（公历月=农历月+1）', () => {
    expect(isWangWang('寅', 2)).toBe(true);
    expect(isWangWang('巳', 3)).toBe(true);
    expect(isWangWang('申', 4)).toBe(true);
    expect(isWangWang('亥', 5)).toBe(true);
    expect(isWangWang('卯', 6)).toBe(true);
    expect(isWangWang('午', 7)).toBe(true);
    expect(isWangWang('酉', 8)).toBe(true);
    expect(isWangWang('子', 9)).toBe(true);
    expect(isWangWang('辰', 10)).toBe(true);
    expect(isWangWang('未', 11)).toBe(true);
    expect(isWangWang('戌', 12)).toBe(true);
    expect(isWangWang('丑', 1)).toBe(true);
    expect(isWangWang('寅', 3)).toBe(false);
  });

  it('归忌：孟月丑仲月寅季月子（公历 2/5/8/11 丑、3/6/9/12 寅、4/7/10/1 子）', () => {
    for (const m of [2, 5, 8, 11]) expect(isGuiJi('丑', m)).toBe(true);
    for (const m of [3, 6, 9, 12]) expect(isGuiJi('寅', m)).toBe(true);
    for (const m of [4, 7, 10, 1]) expect(isGuiJi('子', m)).toBe(true);
    expect(isGuiJi('寅', 2)).toBe(false);
    expect(isGuiJi('丑', 3)).toBe(false);
  });

  it('天贼：正月(2)丑逆行十二辰', () => {
    expect(isTianZei('丑', 2)).toBe(true);
    expect(isTianZei('子', 3)).toBe(true);
    expect(isTianZei('亥', 4)).toBe(true);
    expect(isTianZei('寅', 1)).toBe(true);
    expect(isTianZei('卯', 12)).toBe(true);
    expect(isTianZei('丑', 3)).toBe(false);
  });

  it('血支：正月(2)丑顺行十二辰', () => {
    expect(isXueZhi('丑', 2)).toBe(true);
    expect(isXueZhi('寅', 3)).toBe(true);
    expect(isXueZhi('子', 1)).toBe(true);
    expect(isXueZhi('亥', 12)).toBe(true);
    expect(isXueZhi('寅', 2)).toBe(false);
  });
});

describe('B448: FATAL 特征激活 + 凶煞规则接线', () => {
  const mk = (bag: string) => ({
    auspiciousFactors: [] as string[],
    inauspiciousFactors: [bag],
    overallAnalysis: '',
  }) as never as Parameters<typeof extractZeriFeatures>[0];

  it('凶煞因素文本激活 FATAL 特征（此前空转）', () => {
    expect(extractZeriFeatures(mk('往亡日'))).toContain('往亡');
    expect(extractZeriFeatures(mk('归忌日'))).toContain('归忌');
  });

  it('zr_yx_002 exact 接线：往亡/归忌特征触发，凶减分', () => {
    const p = zeriPassages.find((x) => x.id === 'zr_yx_002');
    expect(p?.rule).toMatchObject({ exact: true, dimension: '凶煞', scoreDelta: -4 });
    const hits = evaluateClassicRules(zeriPassages as never, ['往亡']);
    expect(hits.map((e) => (e as unknown as { passageId?: string }).passageId)).toContain('zr_yx_002');
  });

  it('天德吉神特征与凶煞特征互不误触（exact 隔离）', () => {
    const hits = evaluateClassicRules(zeriPassages as never, ['往亡', '归忌'])
      .map((e) => (e as unknown as { passageId?: string }).passageId);
    expect(hits).not.toContain('zr_ky_001');
    expect(hits).not.toContain('zr_ky_002');
    expect(hits).not.toContain('zr_xj_007');
  });
});

const mk = (bag: string) => ({
  auspiciousFactors: [] as string[],
  inauspiciousFactors: [bag],
  overallAnalysis: '',
}) as never as Parameters<typeof extractZeriFeatures>[0];

describe('B450: 受死/杨公忌诚实省略（协纪从删裁定）', () => {
  it('FATAL_STARS 已移除受死/杨公忌（协纪裁定「龍虎罪至受死三辰並仍舊歴從刪」@67338）', () => {
    const src = extractZeriFeatures(mk('受死日'));
    expect(src).not.toContain('受死'); // 名目从删，特征不再激活
    const src2 = extractZeriFeatures(mk('杨公忌日'));
    expect(src2).not.toContain('杨公忌'); // zr_yx_001 辨讹存目
    // 引擎未产出受死/杨公忌因素 → 相关规则不存在（无逐字历例不实装）
    const ruleIds = zeriPassages.filter((p) => p.rule).map((p) => p.id);
    const shousi = zeriPassages.filter((p) => (p.keywords ?? []).includes('受死'));
    for (const p of shousi) expect(ruleIds).not.toContain(p.id);
  });
});
