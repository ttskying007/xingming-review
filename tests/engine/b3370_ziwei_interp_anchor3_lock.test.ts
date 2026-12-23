import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3370 — 紫微释义补语证·第三批（六格）+ 壁合拱照无锚登记
 *
 * 六格：日照雷门 / 月朗天门 / 禄马交驰 / 石中隐玉 / 贪武同行 / 文桂文华
 * 壁合拱照：三库语料 grep「壁合/璧合」零命中 → 本批**不补语证**（红线 4，登记待裁定）。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const names = ['日照雷门', '月朗天门', '禄马交驰', '石中隐玉', '贪武同行', '文桂文华'];
const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3370 释义补语证·第三批', () => {
  it('锁1：六句语料锚在库', () => {
    for (const q of [
      '日照雷门，子辰卯地昼',
      '月朗天门于亥地',
      '叫禄马交驰，又叫折鞭马',
      '于身命为石中隐玉格，更会禄科',
      '贪武同行晚景边臣服',
      '文桂文华九重贵显',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」且分级未变', () => {
    for (const n of names) {
      expect(byName(n).interpretation, n).toContain('语证');
      expect(byName(n).level, n).toBeDefined();
    }
  });

  it('锁3：壁合拱照无锚→不得被补入伪语证（红线 4）', () => {
    expect(corpus.includes('壁合拱照')).toBe(false);
    const p = ZIWEI_PATTERNS.find((x) => x.name === '壁合拱照');
    if (p) expect(p.interpretation).not.toContain('语证');
  });
});
