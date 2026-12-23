import { describe, it, expect } from 'vitest';
import {
  resolveAnnualInCentralStar,
  resolveAnnualCuiPosition,
  resolveZuoShanShift,
  getJianChuIndex,
  resolveJianChu,
  resolveAuspiciousPositions,
  resolveWuGuiYunCai,
} from '../../src/engine/fengshui/yang/cui_position_resolver';

const JIANCHU_NAMES = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'];

describe('cui_position_resolver 年紫白入中星（三元分元，逐年逆数）', () => {
  it('甲子年入中：1864 一白 / 1924 四绿 / 1984 七赤', () => {
    expect(resolveAnnualInCentralStar(1864)).toBe(1);
    expect(resolveAnnualInCentralStar(1924)).toBe(4);
    expect(resolveAnnualInCentralStar(1984)).toBe(7);
  });

  it('年星元内逆行（B560 正锚，协纪辨方书）：1985 六白、2003 六白、2024 三碧、2026 一白', () => {
    expect(resolveAnnualInCentralStar(1985)).toBe(6);  // 下元乙丑六白（协纪明文）
    expect(resolveAnnualInCentralStar(2003)).toBe(6);
    expect(resolveAnnualInCentralStar(2024)).toBe(3);  // 下元甲辰三碧
    expect(resolveAnnualInCentralStar(2026)).toBe(1);
  });
});

describe('cui_position_resolver 流年紫白吉位（入中后洛书顺飞）', () => {
  it('2026 一白入中 → 八白财位在震（东）', () => {
    const pos = resolveAnnualCuiPosition(2026, '八白');
    expect(pos.palace).toBe('震');
    expect(pos.direction).toBe('东');
    expect(pos.centralStar).toBe('一白');
  });

  it('2026 一白入中 → 五黄煞在离（南）、四绿文昌在艮（东北）', () => {
    expect(resolveAnnualCuiPosition(2026, '五黄').direction).toBe('南');
    const wc = resolveAnnualCuiPosition(2026, '四绿');
    expect(wc.palace).toBe('艮');
    expect(wc.direction).toBe('东北');
  });

  it('2024 三碧入中 → 八白财位在坎（北）', () => {
    const pos = resolveAnnualCuiPosition(2024, '八白');
    expect(pos.palace).toBe('坎');
    expect(pos.direction).toBe('北');
  });

  it('支持数字星数与中文星名，返回吉凶评估', () => {
    const pos = resolveAnnualCuiPosition(2026, 8);
    expect(pos.direction).toBe('东');
    expect(pos.assessment).toContain('财');
    expect(resolveAnnualCuiPosition(2026, '二黑').assessment).toContain('凶');
    expect(resolveAnnualCuiPosition(2026, '五黄').assessment).toContain('大凶');
  });
});

describe('cui_position_resolver 坐山偏移', () => {
  it('子山（北）偏移 0；卯山（东）偏移 -90；午山（南）偏移 -180', () => {
    expect(resolveZuoShanShift('子').shift).toBe(0);
    expect(resolveZuoShanShift('卯').shift).toBe(-90);
    expect(resolveZuoShanShift('午').shift).toBe(-180);
    expect(resolveZuoShanShift('卯').angle).toBe(90);
  });

  it('24 山方位角锚点：子0/癸15/寅60/卯90/午180/酉270/亥330/壬345，每山15°', () => {
    expect(resolveZuoShanShift('子').angle).toBe(0);
    expect(resolveZuoShanShift('癸').angle).toBe(15);
    expect(resolveZuoShanShift('寅').angle).toBe(60);
    expect(resolveZuoShanShift('卯').angle).toBe(90);
    expect(resolveZuoShanShift('午').angle).toBe(180);
    expect(resolveZuoShanShift('酉').angle).toBe(270);
    expect(resolveZuoShanShift('亥').angle).toBe(330);
    expect(resolveZuoShanShift('壬').angle).toBe(345);
  });

  it('非法坐山输入抛错（与 parseStar 错误策略一致）', () => {
    expect(() => resolveZuoShanShift('北')).toThrow(/无效坐山/);
    expect(() => resolveWuGuiYunCai('中')).toThrow(/无效坐山/);
  });
});

describe('cui_position_resolver 十二建除', () => {
  it('纯函数：月支起建、日支推神', () => {
    // 寅月（序2）寅日 → 建；寅月卯日 → 除；卯月寅日 → 闭
    expect(JIANCHU_NAMES[getJianChuIndex(2, 2)]).toBe('建');
    expect(JIANCHU_NAMES[getJianChuIndex(2, 3)]).toBe('除');
    expect(JIANCHU_NAMES[getJianChuIndex(3, 2)]).toBe('闭');
    // 子月子日 → 建；子月午日 → 破
    expect(JIANCHU_NAMES[getJianChuIndex(0, 0)]).toBe('建');
    expect(JIANCHU_NAMES[getJianChuIndex(0, 6)]).toBe('破');
  });

  it('resolveJianChu：2026-08-13 己未日（B555 修正，旧错锚值己卯）值闭，黑道凶，文案无重复字', () => {
    const jc = resolveJianChu('2026-08-13');
    expect(jc.dayPillar).toBe('己未'); // B555 修复后锚点：1949-10-01 甲子 → 2026-08-13 = 己未（旧锚差 20 天误为己卯）
    expect(jc.name).toBe('闭'); // 未月建未：未日 = 月建后一位 = 闭
    expect(jc.auspicious).toBe(false);
    expect(jc.explanation).toContain('黑道');
    // 评审修复：原文案恒为「X月建建」，应为「X月建X」（建神恒为月支）
    expect(jc.explanation).toContain('申月建申');
    expect(jc.explanation).not.toContain('建建');
  });

  it('吉凶判定：建/破/闭为黑道凶，除/危/定/执/成/开为黄道吉', () => {
    const AUSP = ['除', '危', '定', '执', '成', '开'];
    // 寅月寅日→建（凶）、子月午日→破（凶）、寅月卯日→除（吉）、寅月午日→定（吉）
    expect(JIANCHU_NAMES[getJianChuIndex(2, 2)]).toBe('建');
    expect(JIANCHU_NAMES[getJianChuIndex(0, 6)]).toBe('破');
    expect(JIANCHU_NAMES[getJianChuIndex(2, 3)]).toBe('除');
    expect(JIANCHU_NAMES[getJianChuIndex(2, 6)]).toBe('定');
    expect(AUSP).not.toContain(JIANCHU_NAMES[getJianChuIndex(2, 2)]);
    expect(AUSP).toContain(JIANCHU_NAMES[getJianChuIndex(2, 3)]);
    expect(AUSP).toContain(JIANCHU_NAMES[getJianChuIndex(2, 6)]);
  });
});

describe('cui_position_resolver 吉神方位（2026 丙午年）', () => {
  const pos = resolveAuspiciousPositions(2026);

  it('年干支：丙午', () => {
    expect(pos.yearGanZhi).toBe('丙午');
  });

  it('禄神：丙禄在巳（东南）', () => {
    expect(pos.luShen?.direction).toBe('东南');
  });

  it('驿马：寅午戌马在申（西南）', () => {
    expect(pos.yiMa?.direction).toBe('西南');
  });

  it('天德（午年近似五月乾亥）：西北；月德（寅午戌年丙）：南', () => {
    expect(pos.tianDe?.direction).toBe('西北');
    expect(pos.yueDe?.direction).toBe('南');
  });

  it('红鸾：午年退至酉（西），天喜对冲在卯（东）', () => {
    expect(pos.hongLuan?.direction).toBe('西');
    expect(pos.tianXi?.direction).toBe('东');
  });

  it('文昌：丙年文昌在申（西南）', () => {
    expect(pos.wenchang?.direction).toBe('西南');
  });

  it('五鬼运财：无坐山时缺省并说明，提供坐山按八宅翻卦', () => {
    expect(pos.wuGuiYunCai).toBeUndefined();
    const withZuoShan = resolveAuspiciousPositions(2026, '子');
    expect(withZuoShan.wuGuiYunCai?.direction).toBe('东北'); // 坎宅五鬼在艮
  });
});

describe('cui_position_resolver 五鬼运财（八宅翻卦）', () => {
  it('八宅五鬼映射：乾宅震、兑宅离、巽宅离、坎宅艮、离宅震、坤宅巽、艮宅巽、震宅乾', () => {
    expect(resolveWuGuiYunCai('乾')).toEqual({ palace: '震', direction: '东' });
    expect(resolveWuGuiYunCai('兑')).toEqual({ palace: '离', direction: '南' });
    expect(resolveWuGuiYunCai('巽')).toEqual({ palace: '离', direction: '南' });
    expect(resolveWuGuiYunCai('子')).toEqual({ palace: '艮', direction: '东北' });
    expect(resolveWuGuiYunCai('离')).toEqual({ palace: '震', direction: '东' });
    expect(resolveWuGuiYunCai('坤')).toEqual({ palace: '巽', direction: '东南' });
    expect(resolveWuGuiYunCai('艮')).toEqual({ palace: '巽', direction: '东南' });
    expect(resolveWuGuiYunCai('震')).toEqual({ palace: '乾', direction: '西北' });
  });
});

describe('cui_position_resolver 吉神方位（2024 甲辰年对照）', () => {
  const pos = resolveAuspiciousPositions(2024);
  it('禄神甲寅（东北）、驿马辰年（申子辰）在寅（东北）', () => {
    expect(pos.luShen?.direction).toBe('东北');
    expect(pos.yiMa?.direction).toBe('东北');
  });
  it('红鸾辰年退至亥（西北）、天喜在巳（东南）', () => {
    expect(pos.hongLuan?.direction).toBe('西北');
    expect(pos.tianXi?.direction).toBe('东南');
  });
});
