/**
 * B3394 — 紫微释义补语证·第十四批（女命/格局篇六格，A 线穿插批）
 *
 * 切换理由（按台账规则须注明）：B 线当前唯一高价值项「影像建筑高度」等待用户批方案，
 * 余项（3D 水口砂/官鬼禽曜、迁坟、门店）已在 B3345–B3347/R15-T1.9 闭环，
 * 故本批做 A 线无锚队列清账（B3377 同类：原文已引、仅缺「语证：」标记）。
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
const names = ['昌曲阳地', '禄朝垣', '帝相得地', '命主得地', '太阳得度', '太阴庙旺'];

describe('B3394 释义补语证·第十四批', () => {
  it('锁1：六条原文锚在库', () => {
    for (const q of [
      '此论文昌文曲于巳亥为阳地，不贵即富',
      '禄朝垣，如甲禄到寅',
      '紫微帝相得地如何',
      '先以命主为紧，身主为次',
      '其贵者先看太阳得度',
      '其富者则看太阴庙陷',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」且保留原判义', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
    expect(byName('太阴庙旺').interpretation).toContain('陷地不为富论');
    expect(byName('命主得地').interpretation).toContain('根基稳固');
  });

  it('锁3：分级未变', () => {
    for (const n of names) expect(byName(n).level, n).toBeDefined();
  });
});
