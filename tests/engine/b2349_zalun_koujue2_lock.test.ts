/** B2349 锁：渊海子平杂论口诀尾段 4 判（bazi_zalun_koujue2.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZalunKoujue2 } from '../../src/engine/bazi/bazi_zalun_koujue2.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const vs = (s: string, dg: string) => assessZalunKoujue2(P(s), dg).map((x) => x.verse);

describe('B2349 杂论口诀尾段 4 判', () => {
  it('交驰驿马', () => {
    expect(vs('甲午,庚巳,甲申,壬申', '甲')).toContain('交驰驿马');
  });
  it('受气（甲日申支绝位）', () => {
    expect(vs('甲子,丙寅,甲申,丁卯', '甲')).toContain('受气');
  });
  it('时逢丙寅', () => {
    expect(vs('甲子,丙寅,己卯,丙寅', '己')).toContain('时逢丙寅');
  });
  it('化气十日', () => {
    expect(vs('甲子,丙寅,甲申,丁卯', '甲')).toContain('化气十日');
  });
  it('无中盘不误报', () => {
    expect(vs('甲子,丙寅,甲午,丁卯', '甲')).toEqual([]);
  });
  it('引语在语料（受气句两处同文注记）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('交驰驛马，别土离乡').length - 1).toBe(1);
    expect(t.split('五行绝处，即是『胎元』；生日逢之，名曰『受气』').length - 1).toBe(2); // 喜忌篇域尾 24061 与杂论口诀 27285 同文重出
    expect(t.split('时逢丙寅，则冠带簪缨').length - 1).toBe(1);
    expect(t.split('化之真者，名公巨卿；化之假者，孤儿异姓').length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessZalunKoujue2(shidiPillars, chart.day.gan)');
  });
});
