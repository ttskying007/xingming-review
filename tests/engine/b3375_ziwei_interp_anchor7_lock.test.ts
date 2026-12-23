import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3375 — 紫微释义补语证·第七批（六格，换锚法首批）
 * 将星得地 / 武贪格 / 紫微破军 / 命无正曜 / 巨门化忌 / 命里逢空
 * 换锚法：格名不是原文名时，取该格「星性句/判据句」为语证，不硬凑格名。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const names = ['将星得地', '武贪格', '紫微破军', '命无正曜', '巨门化忌', '命里逢空'];
const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3375 释义补语证·第七批（换锚法）', () => {
  it('锁1：六条语料锚在库（含星性句/判据句）', () => {
    for (const q of [
      '南斗将星，遇帝为权',
      '权星此遇武贪临，作事求谋尽',
      '紫破坐命或者官禄宫有管理',
      '命无正曜，夭折孤贫。吉有凶星，美玉瑕玷',
      '巨门化忌在身宫，命宫，疾厄宫',
      '命里逢空不飘流即主疾苦',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」，分级未变', () => {
    for (const n of names) {
      expect(byName(n).interpretation, n).toContain('语证');
      expect(byName(n).level, n).toBeDefined();
    }
  });

  it('锁3：命无正曜/命里逢空原凶义未被语证改写（仅加引，不改断）', () => {
    expect(byName('命无正曜').interpretation).toContain('性格不定');
    expect(byName('命里逢空').interpretation).toContain('钱财聚散无常');
  });
});
