/** B2381 锁：渊海六亲总篇 6 判 */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiLiuQin } from '../../src/engine/bazi/bazi_yuanhai_liuqin.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const vs = (r: ReturnType<typeof assessYuanhaiLiuQin>) => r.map((x) => x.verse);

describe('B2381 渊海六亲总篇', () => {
  it('金火水空：甲子日空戌酉，酉金', () => {
    expect(vs(assessYuanhaiLiuQin(m('丙寅,丁卯,甲子,庚午')))).toContain('金火水空');
  });
  it('木土空：甲辰日空寅卯，纯木', () => {
    expect(vs(assessYuanhaiLiuQin(m('丙寅,丁卯,甲辰,庚午')))).toContain('木土空');
  });
  it('印见财克母：甲日水印透+土财透', () => {
    expect(vs(assessYuanhaiLiuQin(m('壬子,戊戌,甲子,己巳')))).toContain('印见财克母');
  });
  it('官杀多难兄弟：甲日金计≥3', () => {
    expect(vs(assessYuanhaiLiuQin(m('庚午,辛未,甲申,庚午')))).toContain('官杀多难兄弟');
  });
  it('食伤多难子息：甲日火计≥3', () => {
    expect(vs(assessYuanhaiLiuQin(m('丙寅,丁卯,甲午,丙寅')))).toContain('食伤多难子息');
  });
  it('比劫克父：偏财现+比劫透+无官杀', () => {
    expect(vs(assessYuanhaiLiuQin(m('甲戌,戊辰,甲午,乙丑')))).toContain('比劫克父');
  });
  it('比劫克父反例：官杀透有救不判', () => {
    expect(assessYuanhaiLiuQin(m('甲戌,庚午,甲午,戊辰')).map((x) => x.verse)).not.toContain('比劫克父');
  });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['金空则鸣', '木空则朽', '剋母及祖母也', '难为兄弟', '主剋父也']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiLiuQin');
  });
  it('台账含 B2381 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2381（九百三十六');
  });
});
