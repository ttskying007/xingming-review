/**
 * B501 永久测试：天煞/地煞/岁煞（B272 四煞）柱层/宫层显示链补齐 + 马前十二位取证收口
 *
 * 权威基准：
 *   ①《三命通会》@91151 明文：「天煞在劫煞前二辰／地煞前五辰是辰戌丑未／岁煞前三辰
 *      亦是寅申巳亥」（B272 已实装 shensha_calc SANHE_TABLE）
 *   ②《星学大成》@12930 歌诀双源互证
 *   ③《五行精纪》卷廿八三命鈐「天殺在劫殺前二辰」「地殺在劫殺前五辰」「亡神在劫殺前
 *      六辰」同锚互证
 *   ④马前十二位表（三命篡局系，阿启网四局表/新浪两版表）：《易隐》「按马前神煞起例，
 *      以太岁对宫上加驿马，逐位顺去，马有十二位」——天煞与马前表全合（劫+2=墓库）；
 *      地煞（劫+3）/年煞（劫+4）系精纪内部两说之异文，B65 先例不擅改；
 *      月煞马前版（劫+5）与 B264 养位系同名异法不混装（B628 法）
 *
 * 背景：B652/B653 登记马前天煞/地煞/年煞/月煞缺星待语料。取证发现：天煞柱层计分
 * （shensha_calc B272）与马前表全合但 calculatePillarShensha/calculatePalaceShensha
 * 显示链缺——B640 双计算器一致性显示缺口面，本批次两层补齐。
 */
import { describe, it, expect } from 'vitest';
import { calculatePillarShensha, calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { SANHE_TABLE } from '../../src/engine/bazi/shensha_calc';

// 三合组首支→组内三支（shensha_calc SANHE_TABLE 键=组首支：申=申子辰/寅=寅午戌/巳=巳酉丑/亥=亥卯未）
const SANHE_GROUPS: Record<string, string[]> = {
  '申': ['申', '子', '辰'],
  '寅': ['寅', '午', '戌'],
  '巳': ['巳', '酉', '丑'],
  '亥': ['亥', '卯', '未'],
};

// 12 年支 → 组首支
const yearToGroup = (yearZhi: string): string =>
  Object.keys(SANHE_GROUPS).find((k) => SANHE_GROUPS[k].includes(yearZhi)) ?? '';

describe('B501: SANHE_TABLE 四煞位表与引擎显示链全等（B640 双计算器一致性）', () => {
  it('柱层：12 年支×天煞/地煞/岁煞全扫——本组位命中、非组位（子）不命中', () => {
    for (const yearZhi of Object.keys(SANHE_GROUPS).flatMap((k) => SANHE_GROUPS[k])) {
      const grp = yearToGroup(yearZhi);
      for (const [star, tableKey] of [['天煞', 'tiansha'], ['地煞', 'disha'], ['岁煞', 'suisui']] as const) {
        const pos = SANHE_TABLE[tableKey][grp];
        // 命中：被测支=本组位值（dayZhi=yearZhi 同组，不额外触发）
        const hit = calculatePillarShensha(pos, yearZhi, yearZhi, '甲', '甲', '子');
        expect(hit, `${yearZhi}年 ${star}@${pos} 柱层应命中`).toContain(star);
        // 负断：被测支=子（天煞=四墓库/地煞=四季/岁煞=四孟，子均不在位值集）
        const miss = calculatePillarShensha('子', yearZhi, yearZhi, '甲', '甲', '子');
        expect(miss, `${yearZhi}年 ${star}@子 柱层不应命中`).not.toContain(star);
      }
    }
  });

  it('宫层：12 年支×天煞/地煞/岁煞全扫——本组位命中、非组位（子）不命中', () => {
    for (const yearZhi of Object.keys(SANHE_GROUPS).flatMap((k) => SANHE_GROUPS[k])) {
      const grp = yearToGroup(yearZhi);
      for (const [star, tableKey] of [['天煞', 'tiansha'], ['地煞', 'disha'], ['岁煞', 'suisui']] as const) {
        const pos = SANHE_TABLE[tableKey][grp];
        const hit = calculatePalaceShensha(pos, yearZhi, '寅', '甲', '甲', '子', '子');
        expect(hit, `${yearZhi}年 ${star}@${pos} 宫层应命中`).toContain(star);
        const miss = calculatePalaceShensha('子', yearZhi, '寅', '甲', '甲', '子', '子');
        expect(miss, `${yearZhi}年 ${star}@子 宫层不应命中`).not.toContain(star);
      }
    }
  });

  it('同表互锁：SANHE_TABLE 三表与新实现位表静态全等', () => {
    expect(SANHE_TABLE.tiansha).toEqual({ '申': '未', '寅': '丑', '巳': '辰', '亥': '戌' });
    expect(SANHE_TABLE.disha).toEqual({ '申': '戌', '寅': '辰', '巳': '未', '亥': '丑' });
    expect(SANHE_TABLE.suisui).toEqual({ '申': '申', '寅': '寅', '巳': '巳', '亥': '亥' });
  });

  it('三源静态锁：shensha_calc B272 注释锚（通会 @91151/大成 @12930）+ 马前天煞全合', () => {
    // 马前十二位表天煞（劫+2）与 B272 通会口径全合：申子辰→未、寅午戌→丑、巳酉丑→辰、亥卯未→戌
    expect(SANHE_TABLE.tiansha['申']).toBe('未');
    expect(SANHE_TABLE.tiansha['寅']).toBe('丑');
    expect(SANHE_TABLE.tiansha['巳']).toBe('辰');
    expect(SANHE_TABLE.tiansha['亥']).toBe('戌');
  });
});