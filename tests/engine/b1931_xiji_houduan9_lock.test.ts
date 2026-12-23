/**
 * B1931 锁：喜忌总论续段第 9 批四条（B1929 后续）
 * 语证：①三位竒寳用官神流芳英烈四干天乙临华葢旷世清高（天乙乘华盖位+干神≥2）②四面宣明旺相内廷食禄（青龙/朱雀/玄武/勾陈干临本方禄位≥2 柱）③金水文华而防萃土金阜富以成高（金水清无火木混浊→文采英华；金土相生无偏倚→阜富）④登金歩玉贵人头上带官星（官杀干显露于天乙支位）。
 * 判据口径：四面宣明=干临本方禄位（甲寅乙卯丙巳丁午庚申辛酉壬亥癸子）≥2 柱；华盖=年支三合局库位。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1931 喜忌总论续段第 9 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('四干天乙临华葢旷世清高');
    expect(flat).toContain('四面宣明旺相内廷食禄');
    expect(flat).toContain('登金歩玉贵人头上带官星');
    expect(flat).toContain('金水文华而防萃土金阜富以成高');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_SIGAN_TIANYI = '四干天乙临华葢旷世清高'");
    expect(src).toContain("const Q_SIMIAN = '四面宣明旺相内廷食禄'");
    expect(src).toContain("const Q_JINSHUI = '金水文华而防萃土金阜富以成高'");
    expect(src).toContain("const Q_DENGJIN = '登金歩玉贵人头上带官星'");
    expect(src).toContain("rank: '四干天乙'");
    expect(src).toContain("rank: '四面宣明'");
    expect(src).toContain("rank: '金水文华'");
    expect(src).toContain("rank: '登金歩玉'");
  });

  it('0.3 判据口径锚（天乙表单源 GAN_MAP.tianyi / 四面禄位表 / 金水混浊排除）', () => {
    expect(src).toContain('const TIANYI_1931 = GAN_MAP.tianyi ?? {}');
    expect(src).toContain('const SIMIAN_1931: Record<string, string[]>');
    expect(src).toContain("mixed1931 = gans.some((g) => ['火', '木'].includes(GAN_WUXING[g]))");
    expect(src).toContain('const guanOnTianyi = guanGans1931.length >= 1 && tianyiZhis1931.some((tz) => zhis[1] === tz || zhis[3] === tz)');
  });

  it('1.1 四干天乙正例：甲庚戊乘未（亥卯未局华盖=未临月支）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '未' }, { gan: '庚', zhi: '未' }, { gan: '戊', zhi: '戌' }, { gan: '丙', zhi: '寅' }], '戊')).toContain('四干天乙');
  });

  it('1.2 四干天乙反例：华盖支不在月时', () => {
    expect(ranksOf([{ gan: '甲', zhi: '未' }, { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '戌' }, { gan: '丙', zhi: '寅' }], '戊')).not.toContain('四干天乙');
  });

  it('2.1 四面宣明正例：甲寅+丙巳+庚申三柱临方', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).toContain('四面宣明');
  });

  it('2.2 四面宣明反例：仅一柱临方', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '卯' }], '戊')).not.toContain('四面宣明');
  });

  it('3.1 金水文华正例：金水清无火木', () => {
    expect(ranksOf([{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '辰' }, { gan: '癸', zhi: '丑' }], '辛')).toContain('金水文华');
  });

  it('3.2 金水文华反例：木混浊', () => {
    expect(ranksOf([{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '辰' }, { gan: '癸', zhi: '丑' }], '辛')).not.toContain('金水文华');
  });

  it('4.1 登金歩玉正例：戊日官杀甲乙+天乙丑临月支', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).toContain('登金歩玉');
  });

  it('4.2 登金歩玉反例：天乙支不在月时', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).not.toContain('登金歩玉');
  });

  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '甲', zhi: '未' }, { gan: '庚', zhi: '未' }, { gan: '戊', zhi: '戌' }, { gan: '丙', zhi: '寅' }], '戊');
    const b = assessXijiHouduan([{ gan: '甲', zhi: '未' }, { gan: '庚', zhi: '未' }, { gan: '戊', zhi: '戌' }, { gan: '丙', zhi: '寅' }], '戊');
    expect(a).toEqual(b);
  });

  it('5.3 summary 三十六 rank 完整', () => {
    const r = assessXijiHouduan([{ gan: '甲', zhi: '未' }, { gan: '庚', zhi: '未' }, { gan: '戊', zhi: '戌' }, { gan: '丙', zhi: '寅' }], '戊');
    expect(r.summary).toContain('四干天乙');
    expect(r.summary).toContain('登金歩玉');
  });
});
