/**
 * B3395 — 紫微释义补语证·第十五批（女命骨髓赋六格，A 线穿插续批）
 * 府相朝垣女命 / 紫微天府女命 / 武曲孤克女命 / 太阴庙旺女命 / 女命七杀夫宫 / 女命天同太阴
 * 类型同 B3377/B3379/B3394：原文早已以「…」引用，仅缺「语证：」标记。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;
const names = ['府相朝垣女命', '紫微天府女命', '武曲孤克女命', '太阴庙旺女命', '女命七杀夫宫', '女命天同太阴'];

describe('B3395 释义补语证·第十五批（女命骨髓赋）', () => {
  it('锁1：六句原文在库（维基文库女命骨髓赋）', () => {
    for (const q of [
      '府相之星女命躔，必当子贵与夫贤',
      '紫府巳亥相互辅，左右扶持福必生',
      '武曲之宿为寡宿',
      '太阴入庙有光辉',
      '女命先看身命吉凶，如贪狼七杀擎羊则不美',
      '廉贞清白能相守，更有天同理亦然',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：女命断语未被改写（抽样）', () => {
    expect(byName('武曲孤克女命').interpretation).toContain('婚姻多波折');
    expect(byName('女命七杀夫宫').interpretation).toContain('宜晚婚');
  });
});
