import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3379 — 紫微释义补语证·第十一批（定贫贱局六格 + 马头带箭）
 * 马落空亡 / 禄逢两杀 / 日月藏辉 / 财与囚仇 / 一生孤贫 / 两重华盖 / 马头带箭
 * 定贫贱局六格原已引「《定贫贱局》原文：…」但未打「语证：」标记，本批统一标记 + 加「」引文。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;
const names = ['马落空亡', '禄逢两杀', '日月藏辉', '财与囚仇', '一生孤贫', '两重华盖', '马头带箭'];

describe('B3379 释义补语证·第十一批（定贫贱局）', () => {
  it('锁1：语料锚在库（含维基文库定贫贱局七句）', () => {
    for (const q of [
      '马落空亡 马既落亡',
      '禄逢两杀 禄坐空亡',
      '日月藏辉 日月反背',
      '财与囚仇 武贞同守',
      '一生孤贫 谓破守命星陷地',
      '两重华盖 谓禄存化禄坐命',
      '马头带箭，镇卫边疆',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：七格释义含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：既有判义注记保留（安星互补/不同宫）', () => {
    expect(byName('财与囚仇').interpretation).toContain('永不同宫');
    expect(byName('日月藏辉').interpretation).toContain('互补');
    expect(byName('两重华盖').interpretation).toContain('双禄逢空');
  });
});
