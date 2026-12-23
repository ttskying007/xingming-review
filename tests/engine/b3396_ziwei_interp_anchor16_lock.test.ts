/**
 * B3396 — 紫微释义补语证·第十六批（四等诀六格，A 线穿插续批）
 * 紫府加会 / 仰面朝斗 / 甲第登庸 / 对面朝斗 / 科权禄主格 / 左右朝垣格
 * 这些条目原文已注明「四等诀原文：…」，仅缺「语证：」前缀，本批统一补前缀（不改判义）。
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
const names = ['紫府加会', '仰面朝斗', '甲第登庸', '对面朝斗', '科权禄主格', '左右朝垣格'];

describe('B3396 释义补语证·第十六批（四等诀）', () => {
  it('锁1：四等诀语料锚在库', () => {
    for (const q of ['紫府加会格', '仰面朝斗格', '甲第登庸格', '对面朝斗格', '禄权周勃命中逢', '天星左右最高明']) {
      expect(corpus.includes(q), q).toBe(true);
    }
  });

  it('锁2：六格释义含「语证」且仍标注四等诀出处', () => {
    for (const n of names) {
      const t = byName(n).interpretation;
      expect(t, n).toContain('语证');
      expect(t, n).toContain('四等诀');
    }
  });

  it('锁3：判义未被改写（抽样）', () => {
    expect(byName('甲第登庸').interpretation).toContain('金榜题名');
    expect(byName('科权禄主格').interpretation).toContain('主大贵');
  });
});
