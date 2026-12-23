import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3378 — 紫微释义补语证·第十批（六格）
 * 刑囚夹印 / 昌贪同宫 / 武破同临 / 巨机居卯 / 紫微天府在寅 / 紫微天府在申
 * 特别诚实项：昌贪同宫的原句「粉骨碎尸」为凶断，与本格现行「才艺中性义」并存，不据原句改判，差异登记待裁定。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;
const names = ['刑囚夹印', '昌贪同宫', '武破同临', '巨机居卯', '紫微天府在寅', '紫微天府在申'];

describe('B3378 释义补语证·第十批', () => {
  it('锁1：六条语料锚在库', () => {
    for (const q of [
      '刑囚夹印，刑杖惟司',
      '刑囚夹印 天刑廉贞同临身命',
      '昌贪居命粉骨碎尸',
      '天相之星武破同，羊陀火铃更为凶',
      '巨机居卯，乙辛己丙至',
      '紫府同宫在寅申加天马',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：昌贪「凶断 vs 中性义」差异被诚实标注，且未据原句改判', () => {
    const t = byName('昌贪同宫').interpretation;
    expect(t).toContain('粉骨碎尸');
    expect(t).toContain('并存');
    expect(t).toContain('待裁定');
    expect(t).toContain('宜艺术、演艺'); // 原释义未删
  });
});
