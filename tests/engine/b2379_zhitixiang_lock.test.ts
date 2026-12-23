/** B2379 锁：渊海地支体象 6 判 */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiZhiTiXiang } from '../../src/engine/bazi/bazi_yuanhai_zhitixiang.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const vs = (r: ReturnType<typeof assessYuanhaiZhiTiXiang>) => r.map((x) => x.verse);

describe('B2379 渊海地支体象', () => {
  it('子合局：申辰子全', () => {
    expect(vs(assessYuanhaiZhiTiXiang(m('壬申,壬子,甲辰,丙辰')))).toContain('子合局');
  });
  it('子合局反例：缺辰不判', () => {
    expect(assessYuanhaiZhiTiXiang(m('壬子,壬子,甲午,丙辰')).length).toBe(0);
  });
  it('丑刑冲：丑与戌现', () => {
    expect(vs(assessYuanhaiZhiTiXiang(m('甲戌,乙丑,丙寅,丁卯')))).toContain('丑刑冲');
  });
  it('寅虑申：寅申同现', () => {
    expect(vs(assessYuanhaiZhiTiXiang(m('甲申,丙寅,戊子,庚申')))).toContain('寅虑申');
  });
  it('卯愁金：申酉现+庚辛透', () => {
    expect(vs(assessYuanhaiZhiTiXiang(m('庚申,辛巳,丁卯,戊申')))).toContain('卯愁金');
  });
  it('卯愁金反例：无庚辛透不判', () => {
    expect(assessYuanhaiZhiTiXiang(m('甲申,乙巳,丁卯,戊申')).length).toBe(0);
  });
  it('午光明：戌寅午全', () => {
    expect(vs(assessYuanhaiZhiTiXiang(m('甲戌,丙寅,戊午,庚辰')))).toContain('午光明');
  });
  it('申忌土重：土计≥3', () => {
    expect(vs(assessYuanhaiZhiTiXiang(m('戊戌,己未,甲申,戊戌')))).toContain('申忌土重');
  });
  it('申忌土重反例：土不足不判', () => {
    expect(assessYuanhaiZhiTiXiang(m('甲子,丁卯,甲申,丙午')).length).toBe(0);
  });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['柱内申辰来合局', '刑冲戌未非无用', '破禄伤提独虑申', '庚辛叠见愁申酉', '戌寅同见越光明', '土重埋金却有凶']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiZhiTiXiang');
  });
  it('台账含 B2379 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2379（九百三十四');
  });
});
