import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3381 — 紫微释义补语证·第十三批（化禄六格）
 * 贪狼化禄 / 武曲化禄 / 太阳化禄 / 太阴化禄 / 天梁化禄 / 破军化禄
 * 语证取自《全书》论四化段落原句；判据（化禄在命）与分级零改动。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;
const names = ['贪狼化禄', '武曲化禄', '太阳化禄', '太阴化禄', '天梁化禄', '破军化禄'];

describe('B3381 释义补语证·第十三批（化禄六格）', () => {
  it('锁1：六条四化语料锚在库', () => {
    for (const q of [
      '贪狼化禄居四墓',
      '己年生人武曲化禄，以贵论',
      '命太阳化禄在午宫，合此格',
      '丁年生人太阴化禄',
      '天梁化禄，乐善好施',
      '破军化禄则跌宕起伏',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义含「语证」且保留原断语', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
    expect(byName('贪狼化禄').interpretation).toContain('桃花得财');
    expect(byName('破军化禄').interpretation).toContain('破旧立新');
  });

  it('锁3：化禄格判据仍为「化禄在命」（未被语证改写为宫位限定）', () => {
    for (const n of names) {
      const p = byName(n);
      expect(p.conditions.some((c: any) => c.type === 'hua_in_palace' && c.huaType === '化禄'), n).toBe(true);
    }
  });
});
