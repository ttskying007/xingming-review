/**
 * B2267 锁：兰台妙选下篇吉格十三格补收
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIAOXUAN_GEJU, getMiaoxuanGeju } from '../../src/engine/bazi/bazi_miaoxuan_geju';

const JI11 = ['人立画桥', '桃花滚浪', '桂影横波', '风生粉籁', '文星入河汉', '一声平地', '官禄会官星', '龙虎会风云', '斗牛见月露', '三刑逢木墓', '六合正逢'];
const NEG2 = ['水结池塘', '三奇逢戊辰'];

describe('B2267 下篇吉格十三格', () => {
  it('r1 十一格吉格存在且非负向', () => {
    for (const n of JI11) {
      const g = getMiaoxuanGeju(n);
      expect(g, n).not.toBeNull();
      expect(g!.negative, n).toBeFalsy();
    }
  });
  it('r2 两格负向', () => {
    for (const n of NEG2) {
      const g = getMiaoxuanGeju(n);
      expect(g, n).not.toBeNull();
      expect(g!.negative, n).toBe(true);
    }
  });
  it('r3 判据落锁', () => {
    expect(getMiaoxuanGeju('人立画桥')!.condition).toContain('己亥木逢壬寅金');
    expect(getMiaoxuanGeju('官禄会官星')!.condition).toContain('六癸生人见戊午');
    expect(getMiaoxuanGeju('桂影横波')!.inputDeps).toContain('月令');
    expect(getMiaoxuanGeju('水结池塘')!.condition).toContain('生春夏乃佳');
  });
  it('r4 总数 119 且前批不回退', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131); // B2454：B2269 后续批次增量同步漂移；B3205 补收四批 131 119→127
    expect(getMiaoxuanGeju('四干繁冗')!.negative).toBe(true);
    expect(getMiaoxuanGeju('日轮当表')).not.toBeNull();
  });
  it('r5 台账 B2267（八百二十二）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2267（八百二十二');
  });
  it('r6 语料原文对齐', () => {
    const raw = readFileSync('docs/gj/txt/lantai_miaoxuan.txt', 'utf-8');
    expect(raw).toContain('人立画桥，沉影不随流水去');
    expect(raw).toContain('一声平地，播四海之威名');
    expect(raw).toContain('丑为斗牛之星，如己丑遇己未');
  });
  it('r7 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2266_yin3d_live_recheck185_lock.test.ts', 'utf-8')).toContain('B2266');
    expect(readFileSync('tests/engine/b2265_miaoxuan_eshai2_lock.test.ts', 'utf-8')).toContain('B2265');
  });
});
