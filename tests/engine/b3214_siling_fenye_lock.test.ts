/**
 * B3214 命海卷六「论天地干支暗藏总诀」人元司令分野月支 30 日表——装机锁
 *
 * 装机：12 支分段查表机判（司令干 = 月内第 N 日所在段）；引擎 hoursSincePrevJie 精确输入；
 * 综合报告 dayMaster.huaqiNotes 注记级接线。
 * OCR 定谳：巳「午」=「五」讹→戊5；午脱「一」→丁11；戌「二丁」疑「三」→丁3（合计 30 铁律）；
 * 申己/戊次序存疑照录。
 * 登记不装：「〇又論節氣」版（渊海同源、两本自相矛盾+需中气管线）；「干支造化」碎片段（OCR 不可正字）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assessSilingFenye,
  SILING_TABLE,
  SILING_QUOTES,
  SILING_OCR_NOTES,
} from '../../src/engine/bazi/bazi_siling_fenye.ts';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine.ts';

const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function mockChart(monthZhi: string, hours: number): BaziChart {
  return {
    year: { gan: '甲', zhi: '子', ganzhi: '甲子' },
    month: { gan: '丙', zhi: monthZhi, ganzhi: `丙${monthZhi}` },
    day: { gan: '戊', zhi: '寅', ganzhi: '戊寅' },
    hour: { gan: '庚', zhi: '申', ganzhi: '庚申' },
    luckDirection: '顺',
    luckStartAge: 3,
    luckStartDetails: {
      luckStartMethod: 'solar_longitude_iterative',
      previousJieQi: '大雪',
      nextJieQi: '小寒',
      diffHours: 100,
      hoursSincePrevJie: hours,
      luckStartAge: 3,
    },
  } as unknown as BaziChart;
}

describe('B3214 人元司令分野月支30日表装机锁', () => {
  it('锁1: 12 支合计 30 日铁律（OCR 定谳后的表完整性）', () => {
    for (const z of ZHIS) {
      const segs = SILING_TABLE[z];
      expect(segs, `${z} 支缺段`).toBeTruthy();
      const sum = segs!.reduce((a, s) => a + s.days, 0);
      expect(sum, `${z} 支合计=${sum}≠30`).toBe(30);
    }
  });

  it('锁2: 子月分段——前10日壬/中下旬癸', () => {
    expect(assessSilingFenye(mockChart('子', 0))!.commandGan).toBe('壬');
    expect(assessSilingFenye(mockChart('子', 239.5))!.commandGan).toBe('壬'); // 第10日
    expect(assessSilingFenye(mockChart('子', 240))!.commandGan).toBe('癸'); // 第11日
    expect(assessSilingFenye(mockChart('子', 700))!.commandGan).toBe('癸');
  });

  it('锁3: 寅月三段——戊7→丙7→甲16（「寅宫戊丙各七朝，十六甲木方堪器」）', () => {
    expect(assessSilingFenye(mockChart('寅', 144))!.commandGan).toBe('戊'); // 第7日
    expect(assessSilingFenye(mockChart('寅', 168))!.commandGan).toBe('丙'); // 第8日
    expect(assessSilingFenye(mockChart('寅', 312))!.commandGan).toBe('丙'); // 第14日
    expect(assessSilingFenye(mockChart('寅', 336))!.commandGan).toBe('甲'); // 第15日
    const r = assessSilingFenye(mockChart('寅', 0))!;
    expect(r.segmentNote).toBe('戊7日→丙7日→甲16日');
    expect(SILING_QUOTES['寅']).toContain('寅宫戊丙各七朝');
    expect(r.ocrNotes.length).toBe(0); // 寅月文本完整无 OCR 注
  });

  it('锁4: 巳月 OCR 定谳——庚9→丙16→戊5（「十六丙火午戊時」「午」=「五」讹）', () => {
    const r = assessSilingFenye(mockChart('巳', 576))!; // 第25日→丙尾
    expect(r.commandGan).toBe('丙');
    expect(assessSilingFenye(mockChart('巳', 600))!.commandGan).toBe('戊'); // 第26日→戊段
    expect(r.segmentNote).toBe('庚9日→丙16日→戊5日');
    expect(r.ocrNotes.join('')).toContain('「午」=「五」形讹');
    expect(SILING_QUOTES['巳']).toContain('十六丙火午戊時'); // 讹字照录
  });

  it('锁5: 午月 OCR 定谳——丙10→丁11→己9（「丁火十日」脱「一」）', () => {
    expect(assessSilingFenye(mockChart('午', 240))!.commandGan).toBe('丁'); // 第11日
    expect(assessSilingFenye(mockChart('午', 480))!.commandGan).toBe('丁'); // 第21日
    expect(assessSilingFenye(mockChart('午', 504))!.commandGan).toBe('己'); // 第22日
    const r = assessSilingFenye(mockChart('午', 0))!;
    expect(r.ocrNotes.join('')).toContain('脱「一」');
  });

  it('锁6: 申月照录——己7→戊3→壬3→庚17（己/戊次序存疑不调和）', () => {
    expect(assessSilingFenye(mockChart('申', 168))!.commandGan).toBe('戊'); // 第8日
    expect(assessSilingFenye(mockChart('申', 240))!.commandGan).toBe('壬'); // 第11日
    expect(assessSilingFenye(mockChart('申', 312))!.commandGan).toBe('庚'); // 第14日
    const r = assessSilingFenye(mockChart('申', 0))!;
    expect(r.ocrNotes.join('')).toContain('次序存疑');
    expect(r.segmentNote).toBe('己7日→戊3日→壬3日→庚17日');
  });

  it('锁7: 戌月 OCR 定谳——辛9→丁3→戊18（「二丁」疑「三」讹）+丑/亥补样', () => {
    expect(assessSilingFenye(mockChart('戌', 264))!.commandGan).toBe('丁'); // 第12日
    expect(assessSilingFenye(mockChart('戌', 288))!.commandGan).toBe('戊'); // 第13日
    const r = assessSilingFenye(mockChart('戌', 0))!;
    expect(r.ocrNotes.join('')).toContain('「二」疑「三」讹');
    expect(assessSilingFenye(mockChart('丑', 264))!.commandGan).toBe('辛'); // 丑第12日
    expect(assessSilingFenye(mockChart('丑', 288))!.commandGan).toBe('己'); // 丑第13日
    expect(assessSilingFenye(mockChart('亥', 144))!.commandGan).toBe('戊'); // 亥第7日
    expect(assessSilingFenye(mockChart('亥', 168))!.commandGan).toBe('甲'); // 亥第8日
    expect(assessSilingFenye(mockChart('亥', 288))!.commandGan).toBe('壬'); // 亥第13日
  });

  it('锁8: 防御与容错——无 hoursSincePrevJie→null；越界尾段兜底', () => {
    const noH = mockChart('子', 100);
    (noH as { luckStartDetails?: unknown }).luckStartDetails = undefined;
    expect(assessSilingFenye(noH)).toBeNull();
    expect(assessSilingFenye(mockChart('子', NaN))).toBeNull();
    expect(assessSilingFenye(mockChart('子', 720))!.commandGan).toBe('癸'); // 第31日→尾段兜底
  });

  it('锁9: 接线锚+引擎输入锚+语证锚+登记不装负断言', () => {
    // 综合报告接线（dayMaster.huaqiNotes 注记级）
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessSilingFenye');
    expect(rep).toContain('bazi_siling_fenye.ts');
    expect(rep).toContain('司令分野');
    // 引擎精确输入（B3214 增量字段）
    const eng = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_engine.ts'), 'utf-8');
    expect(eng).toContain('hoursSincePrevJie');
    expect(eng).toContain('B3214');
    // 语料锚
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/minghai_quanbian_juan6.txt'), 'utf-8');
    expect(corpus).toContain('子上十日壬');
    expect(corpus).toContain('須知得一擬三分，此訣先賢與驗秘');
    // 登记不装负断言：节气版与碎片段未进机判表（模块头登记块文字提及但不入判据）
    const mod = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_siling_fenye.ts'), 'utf-8');
    expect(mod).not.toContain("gan: '立'"); // 节气版未装机（表键仅月支）
    expect(mod).not.toContain("'又論節氣'："); // 节气版非独立判据域
    expect(Object.values(SILING_QUOTES).join('')).not.toContain('二分三'); // 碎片段未入机判引文表
    expect([...Object.keys(SILING_TABLE)].sort((a, b) => ZHIS.indexOf(a) - ZHIS.indexOf(b)).join('')).toBe(ZHIS.join('')); // 表键=12 支，无额外判据域
    expect(mod).toContain('登记不装'); // 登记块在册
  });
});
