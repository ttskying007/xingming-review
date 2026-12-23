import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3369 — 紫微释义补语证·第二批（B3335 队列，次高曝光七格）
 *
 * 七格：金舆扶驾 / 辅弼拱主 / 坐贵向贵 / 日月夹命 / 左右同宫 / 魁钺夹命 / 科权禄拱
 * 判据与分级零改动，仅 interpretation 追加「语证：」原文。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const names = ['金舆扶驾', '辅弼拱主', '坐贵向贵', '日月夹命', '左右同宫', '魁钺夹命', '科权禄拱'];
const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3369 紫微释义补语证·第二批', () => {
  it('锁1：七句语料锚在库', () => {
    for (const q of [
      '金舆扶驾 紫微守命前后有',
      '辅弼拱主 紫微守命二星来',
      '坐贵向贵 谓魁钺在命迭相',
      '有日月夹命，有昌曲夹命',
      '左右同宫披绯衣紫，辰戌',
      '魁钺夹命为奇格',
      '科权禄拱，定为扳桂之高',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：七格释义均含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：分级与既有修正注记未被删改', () => {
    for (const n of names) expect(byName(n).level).toBeDefined();
    expect(byName('日月夹命').interpretation).toContain('B290 修正');
    expect(byName('魁钺夹命').interpretation).toContain('B290 修正');
  });
});
