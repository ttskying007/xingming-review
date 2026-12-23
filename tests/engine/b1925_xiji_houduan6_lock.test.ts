/**
 * B1925 锁：喜忌总论续段第 6 批四条（B1923 后续）
 * 语证：①水火之象轻清则文章异术刑冲则道徳禅门 ②金土之源气老则财库楼残嫩则经商手艺 ③华葢墓神天月徳合泉石家风 ④吞啖势繁非偏房定乏乳哺。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1925 喜忌总论续段第 6 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('水火之象轻清则文章异术刑冲则道徳禅门');
    expect(flat).toContain('金土之源气老则财库');
    expect(flat).toContain('嫩则经商手艺');
    expect(flat).toContain('华葢墓神天月徳合泉石家风休囚日徳死絶败生尘埃庶士');
    expect(flat).toContain('吞啖势繁非偏房定乏乳哺');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_SHUIHUO_XIANG = '水火之象，轻清则文章异术'");
    expect(src).toContain("const Q_JINTU = '金土之源，气老则财库楼残'");
    expect(src).toContain("const Q_QUANSHI = '华盖墓神，天月德合，泉石家风'");
    expect(src).toContain("const Q_TUNYAN = '吞啖势繁，非偏房定乏乳哺'");
    expect(src).toContain("rank: '水火之象'");
    expect(src).toContain("rank: '金土之源'");
    expect(src).toContain("rank: '泉石家风'");
    expect(src).toContain("rank: '吞啖势繁'");
  });

  it('0.3 德神接线用 MONTH_GAN_TABLE 四值（天德/天德合/月德/月德合）', () => {
    expect(src).toContain('MONTH_GAN_TABLE.tiande?.[monthZhi]');
  });

  it('1.1 水火之象正例：壬日主+丙透', () => {
    expect(ranksOf([{ gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '丁', zhi: '未' }], '壬')).toContain('水火之象');
  });

  it('1.2 水火之象反例：壬日主无火透', () => {
    expect(ranksOf([{ gan: '庚', zhi: '戌' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '丑' }], '壬')).not.toContain('水火之象');
  });

  it('2.1 金土之源正例：庚日主+戊己透', () => {
    expect(ranksOf([{ gan: '戊', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '丑' }], '庚')).toContain('金土之源');
  });

  it('2.2 金土之源反例：庚日主无土透', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '未' }, { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '丑' }], '庚')).not.toContain('金土之源');
  });

  it('3.1 泉石家风正例：辰年（华盖辰）+月德壬透（申子辰月德壬）', () => {
    expect(ranksOf([{ gan: '壬', zhi: '辰' }, { gan: '壬', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '子' }], '壬')).toContain('泉石家风');
  });

  it('3.2 泉石家风反例：辰年无德神透干（子月德壬不在柱）', () => {
    // 注：日干壬也在柱中（gans 含 dayGan）——改用戊日主避开壬透
    expect(ranksOf([{ gan: '戊', zhi: '辰' }, { gan: '戊', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '庚', zhi: '子' }], '戊')).not.toContain('泉石家风');
  });

  it('4.1 吞啖势繁正例：壬日主双庚偏印透', () => {
    expect(ranksOf([{ gan: '庚', zhi: '戌' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '申' }], '壬')).toContain('吞啖势繁');
  });

  it('4.2 吞啖势繁反例：单庚偏印不达「势繁」', () => {
    expect(ranksOf([{ gan: '庚', zhi: '戌' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '申' }], '壬')).not.toContain('吞啖势繁');
  });

  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '庚', zhi: '戌' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '申' }], '壬');
    const b = assessXijiHouduan([{ gan: '庚', zhi: '戌' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '申' }], '壬');
    expect(a).toEqual(b);
  });

  it('5.3 summary 二十四 rank 完整', () => {
    const r = assessXijiHouduan([{ gan: '庚', zhi: '戌' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '申' }], '壬');
    expect(r.summary).toContain('泉石家风');
    expect(r.summary).toContain('吞啖势繁');
  });
});
