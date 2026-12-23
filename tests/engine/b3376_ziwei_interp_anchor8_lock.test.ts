import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3376 — 紫微释义补语证·第八批（六格，换锚法续）
 * 财荫夹印 / 荫印拱身 / 科明暗禄 / 阳梁昌禄 / 杀破狼格(会吉) / 日月反背
 * 其中财荫夹印、荫印拱身为「安星几何不可成」的理论格，保留语证但明示不入实操统计（B2972/B2974 注记）。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3376 释义补语证·第八批', () => {
  it('锁1：六条语料锚在库', () => {
    for (const q of [
      '财荫夹印 相守命武梁来夹',
      '荫印拱身 身临田宅梁相拱',
      '科明暗禄 见前批注',
      '阳梁昌禄格，利于学业',
      '只恐三方杀破狼',
      '日月反背，指太阳在戌',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」', () => {
    for (const n of ['财荫夹印', '荫印拱身', '科明暗禄', '阳梁昌禄', '杀破狼格(会吉)', '日月反背']) {
      expect(byName(n).interpretation, n).toContain('语证');
    }
  });

  it('锁3：几何不可成注记与理论格声明未被覆盖', () => {
    expect(byName('财荫夹印').interpretation).toContain('恒不可成');
    expect(byName('荫印拱身').interpretation).toContain('恒不可成');
    expect(byName('阳梁昌禄').interpretation).toContain('四吉汇合');
  });
});
