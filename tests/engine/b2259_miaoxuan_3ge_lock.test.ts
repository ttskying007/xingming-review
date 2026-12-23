/**
 * B2259 锁：兰台妙选三格补收（马骤天廷/风雨作霖/地天交泰）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIAOXUAN_GEJU, MIAOXUAN_COUPLETS, getMiaoxuanGeju, listMiaoxuanGejuByDeps } from '../../src/engine/bazi/bazi_miaoxuan_geju';

describe('B2259 兰台妙选三格补收', () => {
  it('r1 马骤天廷（异体「天廷」）', () => {
    const g = getMiaoxuanGeju('马骤天廷');
    expect(g).not.toBeNull();
    expect(g!.couplet).toBe('马骤天廷，而官封万钟');
    expect(g!.condition).toContain('巳酉丑生人马在亥，而得辛亥');
    expect(g!.condition).toContain('余亥主福则轻');
    expect(g!.variantNotes).toContain('天庭');
  });
  it('r2 风雨作霖（月令依赖明示）', () => {
    const g = getMiaoxuanGeju('风雨作霖');
    expect(g).not.toBeNull();
    expect(g!.condition).toContain('丙午丁未是雨');
    expect(g!.inputDeps).toContain('月令');
    expect(listMiaoxuanGejuByDeps('月令').map((x) => x.name)).toContain('风雨作霖');
  });
  it('r3 地天交泰（妙选止义理，通会纳音转引登记）', () => {
    const g = getMiaoxuanGeju('地天交泰');
    expect(g).not.toBeNull();
    expect(g!.condition).toContain('必地在上，天在下');
    expect(g!.variantNotes).toContain('戊申见癸亥');
    expect(g!.variantNotes).toContain('钗钏得壬寅');
  });
  it('r4 总数 63 且前批格不回退', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131); // B2454：B2265/67/69 后续批次增量未同步前批锁；B3205 补收四批 131，漂移 61→127
    expect(getMiaoxuanGeju('驾海长虹')).not.toBeNull();
    expect(getMiaoxuanGeju('虎卧凤阙')).not.toBeNull();
  });
  it('r5 MIAOXUAN_COUPLETS 含三格', () => {
    expect(MIAOXUAN_COUPLETS).toContain('马骤天廷，而官封万钟');
    expect(MIAOXUAN_COUPLETS).toContain('风雨作霖，有尊主庇民之德');
    expect(MIAOXUAN_COUPLETS).toContain('地天交泰，负经邦论道之才');
  });
  it('r6 台账 B2259（八百一十四）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2259（八百一十四');
    expect(led).toContain('解释型数据本体不计分');
  });
  it('r7 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2258_yin3d_live_recheck181_lock.test.ts', 'utf-8')).toContain('B2258');
    expect(readFileSync('tests/engine/b2257_wangdou_zhongxia3_lock.test.ts', 'utf-8')).toContain('B2257');
  });
  it('r8 语料原文对齐（lantai_miaoxuan.txt）', () => {
    const raw = readFileSync('docs/gj/txt/lantai_miaoxuan.txt', 'utf-8');
    expect(raw).toContain('马骤天廷');
    expect(raw).toContain('余亥主福则轻，辛亥得金气故也');
    expect(raw).toContain('必地在上，天在下');
  });
});
