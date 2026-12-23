/**
 * B2269 锁：minghai 段甄别批+四孤域格补收
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIAOXUAN_GEJU, getMiaoxuanGeju } from '../../src/engine/bazi/bazi_miaoxuan_geju';

const NAMES4 = ['贵人在玉堂', '文星入词馆', '水人火局', '甲人巳午'];

describe('B2269 四孤域格', () => {
  it('r1 四格存在', () => {
    for (const n of NAMES4) expect(getMiaoxuanGeju(n), n).not.toBeNull();
  });
  it('r2 判据落锁', () => {
    expect(getMiaoxuanGeju('贵人在玉堂')!.condition).toContain('须得癸卯');
    expect(getMiaoxuanGeju('文星入词馆')!.condition).toContain('乙亥丁巳为文星');
    expect(getMiaoxuanGeju('水人火局')!.condition).toContain('寅午戌火局');
    expect(getMiaoxuanGeju('甲人巳午')!.condition).toContain('甲见己，为大财合');
  });
  it('r3 总数 131 且前批不回退', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131);
    expect(getMiaoxuanGeju('魁星入垣')).not.toBeNull();
    expect(getMiaoxuanGeju('天地中分')).not.toBeNull();
    expect(getMiaoxuanGeju('人立画桥')).not.toBeNull();
    expect(getMiaoxuanGeju('三奇逢戊辰')!.negative).toBe(true);
  });
  it('r4 台账 B2269（八百二十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2269（八百二十四');
  });
  it('r5 语料原文对齐', () => {
    const raw = readFileSync('docs/gj/txt/lantai_miaoxuan.txt', 'utf-8');
    expect(raw).toContain('贵人在玉堂之上，咫尺龙颜');
    expect(raw).toContain('文星入词馆之中，从容凤阙');
    expect(raw).toContain('水人火局，当招六路之财');
    expect(raw).toContain('甲人巳午，必达钧衡之任');
  });
  it('r6 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2268_yin3d_live_recheck186_lock.test.ts', 'utf-8')).toContain('B2268');
    expect(readFileSync('tests/engine/b2267_miaoxuan_xiapian_lock.test.ts', 'utf-8')).toContain('B2267');
  });
});
