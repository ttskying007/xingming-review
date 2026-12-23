/** B2323 锁：渊海子平·论七杀 7 判实装（bazi_lun_qisha.ts），三书例夹具 + 判据夹具 + 语料引语唯一性 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLunQiSha } from '../../src/engine/bazi/bazi_lun_qisha.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const keys = (s: string, dg: string) => assessLunQiSha(P(s), dg).map((x) => x.key);

describe('B2323 论七杀', () => {
  it('书例1 辛丑,乙未,乙卯,丙子（乙日身旺杀透得丙合）→ 身旺偏官+贪合忘杀（贵而有权）', () => {
    const k = keys('辛丑,乙未,乙卯,丙子', '乙');
    expect(k).toContain('shenWangPianGuan');
    expect(k).toContain('tanHeWangSha');
  });
  it('书例2 甲午,丙寅,庚子,丙子（庚日身弱杀旺无制）→ 身弱无制（带病贫薄）', () => {
    const k = keys('甲午,丙寅,庚子,丙子', '庚');
    expect(k).toContain('shenRuoWuZhi');
    expect(k).toContain('shaDuoWeiHuo');
  });
  it('书例3 丁巳,戊申,壬子,戊申（壬日杀多；引归禄活法不装，verdict 注记）', () => {
    const r = assessLunQiSha(P('丁巳,戊申,壬子,戊申'), '壬');
    expect(r.map((x) => x.key)).toContain('shaDuoWeiHuo');
    const n = r.find((x) => x.key === 'shaDuoWeiHuo')!;
    expect(n.verdict).toContain('活法反贵');
  });
  it('制之太过：甲日食伤三透无杀透 → 物极则反', () => {
    expect(keys('丙戌,丁卯,甲午,丙寅', '甲')).toContain('zhiFuGuoShen');
  });
  it('时上七杀：甲日时干庚杀一位 → 时上七杀判', () => {
    expect(keys('丙子,己亥,甲子,庚午', '甲')).toContain('shiShangSha');
  });
  it('七日主杀：甲申日 → 性急伶俐心巧聪明', () => {
    expect(keys('丁酉,壬子,甲申,甲子', '甲')).toContain('qiRiZhuSha');
  });
  it('负例：丙日无杀盘 → 空判', () => {
    expect(keys('丙寅,辛卯,丙午,戊子', '丙')).toEqual([]);
  });
  it('引语 10 条在渊海子平语料全唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    const quotes = [
      '身旺有气为偏官，身弱无制为七杀',
      '七杀却宜制伏，亦不要制之太过',
      '盖物极则反为祸矣',
      '乙合之，谓之『贪合忘杀』',
      '此七日生主杀，性急伶俐、心巧聪明',
      '杀多者，主人凶夭贫薄；月见之重，时见之轻',
      '时七杀只一位，要本身旺',
      '时上七杀，却不怕阳刃，而亦不畏冲',
      '有正官不如有偏官',
      '最怕冲与阳刃大凶',
    ];
    for (const q of quotes) expect(t.split(q).length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain("assessLunQiSha(shidiPillars, chart.day.gan)");
    expect(s).toContain('渊海子平·论七杀');
  });
});
