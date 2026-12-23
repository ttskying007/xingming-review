/**
 * B2183 锁：琴堂百煞经四柱分域煞断（A 方向·命海卷四语证）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessQintangBaisha } from '../../src/engine/bazi/bazi_qintang_baisha.ts';

describe('B2183 琴堂百煞经四柱分域', () => {
  // 年支子(申子辰)：劫煞巳/亡神亥/咸池酉；年干甲：羊刃卯
  it('1.1 月柱劫煞+火支加重', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '子' }, { gan: '己', zhi: '巳' }, { gan: '癸', zhi: '酉' }, { gan: '乙', zhi: '亥' }]);
    const m = r.hits.find((x) => x.rule === '月柱带煞')!;
    expect(m.verdict).toContain('父兄');
    expect(m.verdict).toContain('劫煞最忌火加临');
  });
  it('1.2 日时并带煞→断弦；咸池/亡神分域', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '子' }, { gan: '己', zhi: '巳' }, { gan: '癸', zhi: '酉' }, { gan: '乙', zhi: '亥' }]);
    const rules = r.hits.map((x) => x.rule);
    expect(rules).toContain('日时并带煞');
    expect(rules).toContain('亡神性情');
    expect(r.shaByPillar[2].shas).toContain('咸池');
  });
  it('1.3 孤辰寡宿双全（年支亥：孤辰寅/寡宿戌）', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '亥' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '戌' }, { gan: '庚', zhi: '午' }]);
    expect(r.hits.map((x) => x.rule)).toContain('孤辰寡宿双全');
  });
  it('1.4 六害重见（年支子，两柱见未）', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '未' }, { gan: '戊', zhi: '未' }, { gan: '庚', zhi: '寅' }]);
    const hai = r.hits.find((x) => x.rule === '六害重见')!;
    expect(hai.verdict).toContain('2见');
  });
  it('1.5a 年柱羊刃（甲卯）→自身域（年干甲非金无加重）', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '卯' }, { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '辰' }, { gan: '丁', zhi: '丑' }]);
    const y = r.hits.find((x) => x.rule === '年柱带煞')!;
    expect(y.verdict).toContain('自身');
    expect(y.verdict).not.toContain('加重');
  });
  it('1.5b 日柱羊刃+金干（庚卯）→加重', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }, { gan: '庚', zhi: '卯' }, { gan: '丁', zhi: '丑' }]);
    const d = r.hits.find((x) => x.rule === '日柱带煞')!;
    expect(d.verdict).toContain('羊刃怕逢金');
  });
  it('1.6 干净命盘零命中（防跨判据共振）', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '辰' }, { gan: '丁', zhi: '丑' }]);
    expect(r.hits.length).toBe(0);
  });
  it('1.7 引语照录（含「必损父兄」）', () => {
    const r = assessQintangBaisha([{ gan: '甲', zhi: '子' }, { gan: '己', zhi: '巳' }, { gan: '癸', zhi: '酉' }, { gan: '乙', zhi: '亥' }]);
    expect(r.hits.find((x) => x.rule === '月柱带煞')!.quote).toContain('必损父兄');
  });
  it('2.1 接线存续（bazi_comprehensive_report）', () => {
    const p = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(p).toContain('assessQintangBaisha');
    expect(p).toContain('琴堂百煞经');
  });
  it('2.2 台账 B2183（七百三十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2183（七百三十八');
  });
});
