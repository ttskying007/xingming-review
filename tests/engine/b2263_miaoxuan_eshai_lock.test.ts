/**
 * B2263 锁：兰台妙选中篇恶煞负向格十二格补收
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIAOXUAN_GEJU, getMiaoxuanGeju, MIAOXUAN_COUPLETS } from '../../src/engine/bazi/bazi_miaoxuan_geju';

const NEG12 = ['刺面悬针', '分尸锋剑', '白虎衔尸', '元武披发', '阴鬼蹑足', '干鬼临头', '雷公煞', '仇雠金煞', '火煨骷髅', '金寒水冷', '白虎焚身', '青龙退鳞'];

describe('B2263 恶煞负向格十二格', () => {
  it('r1 十二格存在且 negative:true', () => {
    for (const n of NEG12) {
      const g = getMiaoxuanGeju(n);
      expect(g, n).not.toBeNull();
      expect(g!.negative, n).toBe(true);
    }
  });
  it('r2 判据落锁', () => {
    expect(getMiaoxuanGeju('刺面悬针')!.condition).toContain('巳酉二字');
    expect(getMiaoxuanGeju('阴鬼蹑足')!.condition).toContain('胎克时，时克日');
    expect(getMiaoxuanGeju('雷公煞')!.condition).toContain('七八九月在申');
    expect(getMiaoxuanGeju('火煨骷髅')!.condition).toContain('一木四火');
    expect(getMiaoxuanGeju('金寒水冷')!.inputDeps).toContain('月令');
    expect(getMiaoxuanGeju('青龙退鳞')!.condition).toContain('壬申癸酉');
    expect(getMiaoxuanGeju('白虎焚身')!.condition).toContain('一庚三丙');
  });
  it('r3 总数 87 且吉格不带 negative', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131); // B2454：后续批次增量同步漂移 87→123；B3205 补收四批 131
    expect(getMiaoxuanGeju('龙跃天门')!.negative).toBeFalsy();
    expect(getMiaoxuanGeju('蚌珠照月')!.negative).toBeFalsy();
  });
  it('r4 前批十四格不回退', () => {
    expect(getMiaoxuanGeju('五福集祥')).not.toBeNull();
    expect(getMiaoxuanGeju('月华生仲秋')).not.toBeNull();
    expect(MIAOXUAN_COUPLETS).toContain('蚌珠吸月华兮见水，位极公卿');
  });
  it('r5 台账 B2263（八百一十八）落账+negative schema 登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2263（八百一十八');
    expect(led).toContain('negative?: boolean');
  });
  it('r6 语料原文对齐', () => {
    const raw = readFileSync('docs/gj/txt/lantai_miaoxuan.txt', 'utf-8');
    expect(raw).toContain('白虎衔尸则殒身涂炭');
    expect(raw).toContain('雷公煞者，正二三月在寅');
    expect(raw).toContain('一木四火，乃火煨骷髅');
  });
  it('r7 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2262_yin3d_live_recheck183_lock.test.ts', 'utf-8')).toContain('B2262');
    expect(readFileSync('tests/engine/b2261_miaoxuan_14ge_lock.test.ts', 'utf-8')).toContain('B2261');
  });
});
