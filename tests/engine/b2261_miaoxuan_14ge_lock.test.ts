/**
 * B2261 锁：兰台妙选十四格补收（全文余段查重批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIAOXUAN_GEJU, getMiaoxuanGeju, MIAOXUAN_COUPLETS } from '../../src/engine/bazi/bazi_miaoxuan_geju';

const NEW14 = ['腾身云汉', '龙跃天门', '桂林一枝', '龙虎包承', '凤凰恋禄', '雷雨迎春', '扶桑出日', '毕乌登日宫', '箕豹隐山谷', '真武当权', '蚌珠吸月华', '天泽生仲夏', '月华生仲秋', '五福集祥'];

describe('B2261 兰台妙选十四格补收', () => {
  it('r1-r2 十四格全部存在且判据落锁', () => {
    expect(getMiaoxuanGeju('龙跃天门')!.condition).toContain('取壬辰为水龙之正');
    expect(getMiaoxuanGeju('毕乌登日宫')!.condition).toContain('乙酉丁酉则非');
    expect(getMiaoxuanGeju('箕豹隐山谷')!.condition).toContain('庚寅喜甲寅丙寅');
    expect(getMiaoxuanGeju('真武当权')!.condition).toContain('子巳丑');
    expect(getMiaoxuanGeju('蚌珠吸月华')!.condition).toContain('甲戌为蚌珠');
    expect(getMiaoxuanGeju('月华生仲秋')!.inputDeps).toContain('昼夜');
    expect(getMiaoxuanGeju('五福集祥')!.condition).toContain('各出一旬');
    expect(getMiaoxuanGeju('扶桑出日')!.condition).toContain('午生人于卯月');
    expect(getMiaoxuanGeju('雷雨迎春')!.condition).toContain('寅卯辰在日时');
    expect(getMiaoxuanGeju('桂林一枝')!.condition).toContain('二木三木者非');
    expect(getMiaoxuanGeju('龙虎包承')!.condition).toContain('中藏寅辰');
    expect(getMiaoxuanGeju('凤凰恋禄')!.condition).toContain('三甲一乙');
    expect(getMiaoxuanGeju('腾身云汉')!.condition).toContain('得壬辰时');
    expect(getMiaoxuanGeju('天泽生仲夏')!.inputDeps).toContain('月令');
  });
  it('r3 总数 75 且与已收格不冲突', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131); // B2454：后续批次增量同步漂移；B3205 补收四批 131 75→127
    expect(new Set(MIAOXUAN_GEJU.map((g) => g.name)).size).toBe(131); // B2454 同步
    expect(getMiaoxuanGeju('地天交泰')).not.toBeNull();
    expect(getMiaoxuanGeju('马骤天廷')).not.toBeNull();
  });
  it('r4 蚌珠吸月华与蚌珠照月两格并录辨析', () => {
    expect(getMiaoxuanGeju('蚌珠吸月华')!.variantNotes).toContain('蚌珠照月');
    expect(getMiaoxuanGeju('蚌珠照月')).not.toBeNull();
  });
  it('r5 MIAOXUAN_COUPLETS 含新纲句', () => {
    expect(MIAOXUAN_COUPLETS).toContain('壬辰逢癸亥而龙跃天门');
    expect(MIAOXUAN_COUPLETS).toContain('毕乌登于日宫，贵邻五府');
  });
  it('r6 台账 B2261（八百一十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2261（八百一十六');
  });
  it('r7 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2260_yin3d_live_recheck182_lock.test.ts', 'utf-8')).toContain('B2260');
    expect(readFileSync('tests/engine/b2259_miaoxuan_3ge_lock.test.ts', 'utf-8')).toContain('B2259');
  });
  it('r8 语料原文对齐（lantai_miaoxuan.txt）', () => {
    const raw = readFileSync('docs/gj/txt/lantai_miaoxuan.txt', 'utf-8');
    expect(raw).toContain('壬辰逢癸亥而龙跃天门');
    expect(raw).toContain('箕豹隐于山谷');
    expect(raw).toContain('各出一旬者，止有四旬者则非');
  });
});
