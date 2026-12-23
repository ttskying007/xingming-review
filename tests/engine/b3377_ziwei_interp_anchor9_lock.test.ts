import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3377 — 紫微释义补语证·第九批（六格：六夹命组）
 * 紫府夹命 / 昌曲夹命 / 左右夹命 / 科权禄夹命（夹贵四）
 * 劫空夹命 / 羊陀夹命败格（夹败二·须兼化忌）
 * 本组原文早已在 interpretation 内引用，本批统一加「语证：」标记并锁住 B287 夹败三夹判义。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;
const names = ['紫府夹命', '昌曲夹命', '左右夹命', '科权禄夹命', '劫空夹命', '羊陀夹命败格'];

describe('B3377 释义补语证·第九批（六夹命）', () => {
  it('锁1：六条语料锚在库', () => {
    for (const q of [
      '紫府夹命为贵格',
      '昌曲夹命最为奇',
      '左右夹命为贵格',
      '有科权禄夹命，皆为夹贵格',
      '劫空夹命为败局',
      '有羊陀夹命，如有兼化忌又兼此三夹者为之夹败',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：夹败须兼化忌的 B287 判义未被语证覆盖', () => {
    expect(byName('劫空夹命').interpretation).toContain('须兼化忌');
    expect(byName('羊陀夹命败格').interpretation).toContain('羊陀夹命本身非败');
    expect(byName('紫府夹命').interpretation).toContain('B287');
  });
});
