/** B2327 锁：渊海子平·论疾病 5 判实装（bazi_lun_jibing.ts），夹具 + 引语 + 接线 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLunJiBing } from '../../src/engine/bazi/bazi_lun_jibing.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const keys = (s: string, dg: string) => assessLunJiBing(P(s), dg).map((x) => x.key);

describe('B2327 论疾病', () => {
  it('木被金伤：甲日庚辛申酉≥3', () => {
    expect(keys('庚申,辛酉,甲子,庚午', '甲')).toContain('muJinShang');
  });
  it('火遭水克：丙日壬癸亥子≥3', () => {
    expect(keys('壬子,癸亥,丙午,壬辰', '丙')).toContain('huoShuiShang');
  });
  it('土虚木旺：戊日甲乙寅卯≥3', () => {
    expect(keys('甲寅,乙卯,戊戌,乙卯', '戊')).toContain('tuMuShang');
  });
  it('金弱火炎：庚日丙丁巳午≥3', () => {
    expect(keys('丙午,丁巳,庚申,丙戌', '庚')).toContain('jinHuoShang');
  });
  it('水值土伤：壬日戊己辰戌丑未≥3', () => {
    expect(keys('戊戌,己未,壬子,戊午', '壬')).toContain('shuiTuShang');
  });
  it('负例：甲日无金 → 空判', () => {
    expect(keys('甲寅,丙寅,甲午,丙寅', '甲')).toEqual([]);
  });
  it('引语 5 条在渊海子平语料存在（「金弱遇火炎」语料重复 2 处，断言 ≥1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    const eq = (q: string, n: number) => expect(t.split(q).length - 1).toBe(n);
    eq('筋骨疼痛，盖因木被金伤', 1);
    eq('眼暗目昏，多是火遭水剋', 1);
    eq('土虚乘木旺之乡，脾伤定论', 1);
    expect(t.split('金弱遇火炎之地，血疾无疑').length - 1).toBeGreaterThanOrEqual(1);
    eq('下元冷疾，只缘水值土伤', 1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain("assessLunJiBing(shidiPillars, chart.day.gan)");
    expect(s).toContain('渊海子平·论疾病');
  });
});
