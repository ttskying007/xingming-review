import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3374 — 紫微释义补语证·第六批（六格）
 * 廉贞清白 / 日月同临 / 火铃夹命 / 羊陀夹忌 / 马头带剑 / 铃昌陀武
 * 注：铃昌陀武原本已引原文但未加「语证：」标记，本批统一标记（不新增判据）。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const names = ['廉贞清白', '日月同临', '火铃夹命', '羊陀夹忌', '马头带剑', '铃昌陀武'];
const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3374 释义补语证·第六批', () => {
  it('锁1：六条语料锚在库', () => {
    for (const q of [
      '廉贞清白能相守',
      '日月同临官居侯伯',
      '火铃夹命为败局',
      '羊陀夹忌为败局',
      '马头带剑，吉多勿论',
      '铃昌罗武限至投河',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：既有修正/判义注记保留（B287/B290/B3335）', () => {
    expect(byName('火铃夹命').interpretation).toContain('B287');
    expect(byName('火铃夹命').interpretation).toContain('B290');
    expect(byName('铃昌陀武').interpretation).toContain('B2761');
    expect(byName('铃昌陀武').interpretation).toContain('限运逢之');
  });
});
