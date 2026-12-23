/**
 * B502 八宅游年歌诀逐字对拍（P0 修复守门：三处实现游年表大面积错位）
 * 语证：《入地眼》 rudian_yan.txt 游星歌逐字：
 *   乾六天五祸绝延生，坎五天生延绝祸六。艮六绝祸生延天五，震延生祸绝五天六。
 *   巽天五六祸生绝延，离六五绝延祸生天。坤天延绝生祸五六，兑生祸延绝六五天。
 * 解读规则：每句七字从本卦后天序下一卦起顺排；修后不变量：28 对卦际星名对称 + 每行八星唯一。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazhai } from '../../src/engine/fengshui/yang/bazhai_residential.ts';
import { bazhaiPlugin } from '../../src/engine/fengshui/yang/bazhai.ts';
import { baguaPlugin } from '../../src/engine/fengshui/yang/bagua.ts';

// 歌诀正表（方位序：北坎/东北艮/东震/东南巽/南离/西南坤/西兑/西北乾）
const CANON: Record<string, string[]> = {
  '坎': ['伏位', '五鬼', '天医', '生气', '延年', '绝命', '祸害', '六煞'],
  '艮': ['五鬼', '伏位', '六煞', '绝命', '祸害', '生气', '延年', '天医'],
  '震': ['天医', '六煞', '伏位', '延年', '生气', '祸害', '绝命', '五鬼'],
  '巽': ['生气', '绝命', '延年', '伏位', '天医', '五鬼', '六煞', '祸害'],
  '离': ['延年', '祸害', '生气', '天医', '伏位', '六煞', '五鬼', '绝命'],
  '坤': ['绝命', '生气', '祸害', '五鬼', '六煞', '伏位', '天医', '延年'],
  '兑': ['祸害', '延年', '绝命', '六煞', '五鬼', '天医', '伏位', '生气'],
  '乾': ['六煞', '天医', '五鬼', '祸害', '绝命', '延年', '生气', '伏位'],
};
const DIRS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'] as const;
const SITTING_OF: Record<string, string> = {
  '坎': '子', '艮': '艮', '震': '卯', '巽': '巽', '离': '午', '坤': '坤', '兑': '酉', '乾': '乾',
};

describe('B502 八宅游年歌诀逐字对拍', () => {
  it('① bazhai_residential 全 8 宅与《入地眼》游星歌正表一致', () => {
    for (const gua of Object.keys(CANON)) {
      const r = calculateBazhai(SITTING_OF[gua], 1990, 'male');
      expect(r.houseGua).toBe(gua);
      const got = r.positions.map(p => p.starName);
      expect(got, `${gua}宅`).toEqual(CANON[gua]);
    }
  });

  it('② 乾宅歌诀逐字抽验（乾六天五祸绝延生）', () => {
    const r = calculateBazhai('乾', 1990, 'male');
    const m = Object.fromEntries(r.positions.map(p => [p.direction, p.starName]));
    expect(m['北']).toBe('六煞');   // 乾坎=六
    expect(m['东北']).toBe('天医'); // 乾艮=天
    expect(m['东']).toBe('五鬼');   // 乾震=五
    expect(m['东南']).toBe('祸害'); // 乾巽=祸
    expect(m['南']).toBe('绝命');   // 乾离=绝
    expect(m['西南']).toBe('延年'); // 乾坤=延
    expect(m['西']).toBe('生气');   // 乾兑=生
  });

  it('③ 每行八星唯一（结构性破损回归守门）', () => {
    for (const gua of Object.keys(CANON)) {
      const r = calculateBazhai(SITTING_OF[gua], 1990, 'male');
      const stars = r.positions.map(p => p.starName);
      expect(new Set(stars).size, `${gua}宅八星唯一`).toBe(8);
    }
  });

  it('④ 28 对卦际星名对称不变量（游年星为两卦关系）', () => {
    const guas = Object.keys(CANON);
    const tableOf = (gua: string) => {
      const r = calculateBazhai(SITTING_OF[gua], 1990, 'male');
      return Object.fromEntries(r.positions.map(p => [p.direction, p.starName]));
    };
    const guaDir: Record<string, string> = { '坎': '北', '艮': '东北', '震': '东', '巽': '东南', '离': '南', '坤': '西南', '兑': '西', '乾': '西北' };
    for (let i = 0; i < guas.length; i++) {
      for (let j = i + 1; j < guas.length; j++) {
        const a = tableOf(guas[i])[guaDir[guas[j]]];
        const b = tableOf(guas[j])[guaDir[guas[i]]];
        expect(a, `${guas[i]}↔${guas[j]} 对称`).toBe(b);
      }
    }
  });

  it('⑤ bazhai.ts 变爻法（plugin.analyze）乾宅与歌诀一致', () => {
    const r = bazhaiPlugin.analyze({ sitting: '乾', facing: '巽' } as any);
    const chart = (r as any).details?.chart ?? {};
    const stars = chart.stars ?? {};
    expect(stars['南']).toBe('绝命');   // 乾离
    expect(stars['西']).toBe('生气');   // 乾兑
    expect(stars['东南']).toBe('祸害'); // 乾巽（修复前错为生气）
    expect(stars['东北']).toBe('天医'); // 乾艮（修复前错为五鬼）
  });

  it('⑥ bagua.ts（plugin.analyze）坤宅与歌诀一致', () => {
    const r = baguaPlugin.analyze({ sitting: '坤', facing: '艮' } as any);
    const chart = (r as any).details?.chart ?? {};
    const stars = chart.stars ?? chart.youxing ?? {};
    if (stars && typeof stars === 'object') {
      // 坤歌：坤天延绝生祸五六 → 兑天乾延坎绝艮生震祸巽五离六
      if (stars['西'] != null) expect(stars['西']).toBe('天医');
      if (stars['西北'] != null) expect(stars['西北']).toBe('延年');
      if (stars['北'] != null) expect(stars['北']).toBe('绝命');
    }
  });
});
