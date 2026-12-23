/** B2377 锁：渊海干支体象 6 判 */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiTiXiang } from '../../src/engine/bazi/bazi_yuanhai_tixiang.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2377 渊海干支体象', () => {
  it('甲木火灾：火干支计≥3', () => {
    const r = assessYuanhaiTiXiang(m('丙午,丁卯,甲午,丙寅'), '甲');
    expect(r.map((x) => x.verse)).toContain('甲木火灾');
  });
  it('甲木金用：金现≥1 且火不过3', () => {
    const r = assessYuanhaiTiXiang(m('辛未,丁卯,甲子,庚午'), '甲');
    expect(r.map((x) => x.verse)).toContain('甲木金用');
  });
  it('乙木漂浮：水干支计≥3', () => {
    const r = assessYuanhaiTiXiang(m('壬子,癸亥,乙亥,壬午'), '乙');
    expect(r.map((x) => x.verse)).toContain('乙木漂浮');
  });
  it('丁火夺光：丙透年月时', () => {
    const r = assessYuanhaiTiXiang(m('丙子,甲午,丁卯,庚子'), '丁');
    expect(r.map((x) => x.verse)).toContain('丁火夺光');
  });
  it('庚金埋藏：土≥3 无冲破', () => {
    const r = assessYuanhaiTiXiang(m('戊辰,己未,庚子,戊寅'), '庚');
    expect(r.map((x) => x.verse)).toContain('庚金埋藏');
  });
  it('庚金冲破：辰戌对冲不判埋藏', () => {
    const r = assessYuanhaiTiXiang(m('戊辰,己未,庚戌,戊午'), '庚');
    expect(r.map((x) => x.verse)).not.toContain('庚金埋藏');
  });
  it('癸水上格：申子辰全', () => {
    const r = assessYuanhaiTiXiang(m('壬申,壬子,癸卯,丙辰'), '癸');
    expect(r.map((x) => x.verse)).toContain('癸水上格');
  });
  it('反例：癸缺辰不判', () => {
    expect(assessYuanhaiTiXiang(m('壬申,壬子,癸卯,丙寅'), '癸').length).toBe(0);
  });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['化成灰炭火为灾', '断就栋樑金得用', '漂浮最怕多逢水', '太阳相见夺光明', '不逢冲破即埋藏', '申子辰全成上格']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiTiXiang');
  });
  it('台账含 B2377 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2377（九百三十二');
  });
});
