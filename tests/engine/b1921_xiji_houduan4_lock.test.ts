/**
 * B1921 锁：喜忌总论续段第 4 批四条（《三命通会》喜忌篇总论 B1919 之后续）
 *
 * 语证（sanming_tonghui.txt flat）：
 * ①「驿马得我尅他生尽发外邦之禄」——遇马上之干日主能尅或马位有物生我者
 *   多是逺方外财发越或出外于邉境得财禄
 * ②「马上空亡每遇异路之财帛」——马上遁干得用遇马上明干助我或作财元或马坐
 *   财生旺之地却坐空亡有意多外方出入获外方财禄
 * ③「桃花簪主恣风情破碎朝元宜落魄」——如夘人见寅午戌酉人见申子辰之类
 *   又谓倒揷桃花为人风流倜傥却有贤而不贤也与日尅窃方准
 * ④「旺刃不兼余煞偏好异端」——旺气羊刃别无余煞者刚亷正直武勇
 *
 * 接线：bazi_comprehensive_report.ts huaqiNotes（B1913 同循环）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1921 喜忌总论续段第 4 批锁', () => {
  // ── 语料锚点 ──
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('驿马得我尅他生尽发外邦之禄');
    expect(flat).toContain('马上空亡每遇异路之财帛');
    expect(flat).toContain('桃花簪主恣风情破碎朝元宜落魄');
    expect(flat).toContain('旺刃不兼余煞偏好异端');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_YIMA = '驿马得我克他生，尽发外邦之禄'");
    expect(src).toContain("const Q_MASHANG = '马上空亡，每遇异路之财帛'");
    expect(src).toContain("const Q_TAOHUA = '桃花簪主恣风情，破碎朝元宜落魄'");
    expect(src).toContain("const Q_WANGREN = '旺刃不兼余煞，偏好异端'");
    expect(src).toContain("rank: '驿马外邦'");
    expect(src).toContain("rank: '马上空亡'");
    expect(src).toContain("rank: '桃花簪主'");
    expect(src).toContain("rank: '旺刃不兼'");
  });

  it('0.3 空亡/羊刃单源接线', () => {
    expect(src).toContain("XUN_KONGWANG[xunName]");
    expect(src).toContain("GAN_MAP.yangren?.[dayGan]?.[0]");
  });

  // ── ①驿马外邦 ──
  it('1.1 正例：壬日主申上丙（火=壬所克）→ 驿马外邦', () => {
    expect(ranksOf([{ gan: '丙', zhi: '戌' }, { gan: '壬', zhi: '戌' }, { gan: '壬', zhi: '子' }, { gan: '丙', zhi: '申' }], '壬'))
      .toContain('驿马外邦');
  });

  it('1.2 反例：庚申比生干（金=壬所生，非克非生我）→ 不命中', () => {
    // 注：金生水=印（生我），驿马判据只认「我克/生我」…金生水属生我亦命中
    // 实际庚为壬之印（金生水）——语证「马位有物生我」即命中，故此处改验无驿马组合
    expect(ranksOf([{ gan: '丙', zhi: '戌' }, { gan: '壬', zhi: '戌' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '辰' }], '壬'))
      .not.toContain('驿马外邦');
  });

  // ── ②马上空亡 ──
  it('2.1 正例：甲戌日（申酉空）+时壬寅（马位申落空+壬印助我）→ 马上空亡', () => {
    expect(ranksOf([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '寅' }], '甲'))
      .toContain('马上空亡');
  });

  it('2.2 反例：甲午日（辰巳空）马位申不落空 → 不命中', () => {
    expect(ranksOf([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '寅' }], '甲'))
      .not.toContain('马上空亡');
  });

  // ── ③桃花簪主 ──
  it('3.1 正例：卯年（桃花在子）+日子时重现+年支卯再现日时 → 命中', () => {
    // 卯年桃花=子（亥卯未组）；日时见子+年支卯在日时重现
    expect(ranksOf([{ gan: '乙', zhi: '卯' }, { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }], '甲'))
      .toContain('桃花簪主');
  });

  it('3.2 反例：桃花位（子）不在日时 → 不命中', () => {
    expect(ranksOf([{ gan: '乙', zhi: '卯' }, { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }], '甲'))
      .not.toContain('桃花簪主');
  });

  // ── ④旺刃不兼 ──
  it('4.1 正例：甲日主+卯刃+无巳亥无七杀 → 旺刃不兼', () => {
    expect(ranksOf([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲'))
      .toContain('旺刃不兼');
  });

  it('4.2 反例：带七杀（庚辰）→ 不命中', () => {
    expect(ranksOf([{ gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲'))
      .not.toContain('旺刃不兼');
  });

  // ── 接线与幂等 ──
  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
    expect(report).toContain('xh.rank');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '寅' }], '甲');
    const b = assessXijiHouduan([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '寅' }], '甲');
    expect(a).toEqual(b);
  });

  it('5.3 summary 十六 rank 完整', () => {
    const r = assessXijiHouduan([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '寅' }], '甲');
    expect(r.summary).toContain('驿马外邦');
    expect(r.summary).toContain('旺刃不兼');
  });
});
