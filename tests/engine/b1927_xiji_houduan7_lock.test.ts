/**
 * B1927 锁：喜忌总论续段第 7 批四条（B1925 后续）
 * 语证：①论文学业特精英长生徳秀（长生帝旺四贵处德秀二神→文学精英）②妻遇比肩旺夺非是良人（比肩占妻位）③娶婚却因服讼类明六干（十二日柱表）④犯此日多因孝服官讼二事临逼结婚（六干柱中多者尤滥即阴错阳差）。
 * 关键教训：otherGans 排除比肩（g!==dayGan）——妻遇比肩判据须用 gans 全柱干。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1927 喜忌总论续段第 7 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('论文学业特精英长生徳秀');
    expect(flat).toContain('妻遇比肩旺夺非是良人财因沐浴强争难辞淫浊');
    expect(flat).toContain('娶婚却因服讼类明六干生子欲别贤愚体有五法');
    expect(flat).toContain('犯此日多因孝服官讼二事临逼结婚');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_WENXUE = '论文学业特精英，长生德秀'");
    expect(src).toContain("const Q_QI_BIJIAN = '妻遇比肩旺夺，非是良人'");
    expect(src).toContain("const Q_LIUJIA = '娶婚却因服讼类，明六干'");
    expect(src).toContain("rank: '论文学业'");
    expect(src).toContain("rank: '妻遇比肩'");
    expect(src).toContain("rank: '娶婚服讼'");
    expect(src).toContain("rank: '阴错阳差'");
  });

  it('0.3 比肩须从全柱干 gans 取（otherGans 排除比肩的教训固化）', () => {
    expect(src).toContain('const biJianB1927 = gans.filter((g, i) => i !== 2 && g === dayGan);');
  });

  it('1.1 论文学业正例：甲日主德秀+亥长生在柱', () => {
    expect(ranksOf([{ gan: '丁', zhi: '亥' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '辛', zhi: '未' }], '甲')).toContain('论文学业');
  });

  it('1.2 论文学业反例：无长生帝旺', () => {
    expect(ranksOf([{ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '辛', zhi: '未' }], '甲')).not.toContain('论文学业');
  });

  it('2.1 妻遇比肩正例：甲比肩年柱+己正财月柱紧邻', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '辰' }, { gan: '辛', zhi: '未' }], '甲')).toContain('妻遇比肩');
  });

  it('2.2 妻遇比肩反例：有财无比肩', () => {
    expect(ranksOf([{ gan: '丁', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '辰' }, { gan: '辛', zhi: '未' }], '甲')).not.toContain('妻遇比肩');
  });

  it('3.1 娶婚服讼正例：丙子日', () => {
    expect(ranksOf([{ gan: '戊', zhi: '戌' }, { gan: '癸', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' }], '丙')).toContain('娶婚服讼');
  });

  it('3.2 娶婚服讼反例：丙寅日不在表', () => {
    expect(ranksOf([{ gan: '戊', zhi: '戌' }, { gan: '癸', zhi: '亥' }, { gan: '丙', zhi: '寅' }, { gan: '辛', zhi: '卯' }], '丙')).not.toContain('娶婚服讼');
  });

  it('4.1 阴错阳差正例：余柱辛卯+壬辰两位犯', () => {
    expect(ranksOf([{ gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '辰' }, { gan: '丙', zhi: '寅' }, { gan: '辛', zhi: '卯' }], '丙')).toContain('阴错阳差');
  });

  it('4.2 阴错阳差反例：余柱无犯', () => {
    expect(ranksOf([{ gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '寅' }, { gan: '乙', zhi: '亥' }], '丙')).not.toContain('阴错阳差');
  });

  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '戊', zhi: '戌' }, { gan: '癸', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' }], '丙');
    const b = assessXijiHouduan([{ gan: '戊', zhi: '戌' }, { gan: '癸', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' }], '丙');
    expect(a).toEqual(b);
  });

  it('5.3 summary 二十八 rank 完整', () => {
    const r = assessXijiHouduan([{ gan: '戊', zhi: '戌' }, { gan: '癸', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' }], '丙');
    expect(r.summary).toContain('娶婚服讼');
    expect(r.summary).toContain('阴错阳差');
  });
});
