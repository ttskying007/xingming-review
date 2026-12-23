import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3380 — 紫微释义补语证·第十二批（女命组六格 + 桃花滚浪）
 * 桃花滚浪 / 女命廉贞清白反局 / 旺夫益子格 / 女命禄存守命 / 女命文昌文曲 / 女命廉贞守命
 *
 * 均为「原文已引但缺语证标记」的存量条目（女命骨髓赋/全书原句）。
 * 同时登记**无锚不可补**的两条：女命红鸾天喜、贞烈贤淑格（B224 已注明库中无逐字明文）。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;
const names = ['桃花滚浪', '女命廉贞清白反局', '旺夫益子格', '女命禄存守命', '女命文昌文曲', '女命廉贞守命'];

describe('B3380 释义补语证·第十二批（女命组）', () => {
  it('锁1：女命骨髓赋原句在库', () => {
    for (const q of [
      '红鸾与贪狼同宫则男女品行不端',
      '若辰戌丑未反贱',
      '端正紫微太阳星，早遇贤夫性可凭',
      '禄存厚重多衣食',
      '文昌文曲最荣华，值此须生富贵家',
      '廉贞清白能相守，更有天同理亦然',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：无逐字明文的两格维持 B224 诚实标注，未伪造语证', () => {
    for (const n of ['女命红鸾天喜', '贞烈贤淑格', '女命贪狼居陷地', '女命巨门夫宫', '女命天相右弼福临']) {
      const t = byName(n).interpretation;
      expect(t, n).toContain('B224');
      expect(t, n).not.toContain('语证');
    }
  });
});
