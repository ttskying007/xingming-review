/**
 * B1406：水砂方位 token 合并去重 + 无水占位 FP 修复锁
 * - 旧内联 water_from/exit 无 flowType 守卫：无水兜底占位 {direction:'子',flowType:'无'} 曾伪产 FP → 已移除，统一由生产器守卫
 * - 旧内联 sand_at（仅朝案山）与 B1404/B1405 生产器重复 → 合并；no_sand 补集提取为 produceNoSandTokens 纯函数（相对无砂口径不变）
 * - 台账更正：B1404 所记「no_sand 诚实不产」有误——旧内联块早已产出（相对无砂口径），本轮合并并保留口径
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { produceNoSandTokens, produceSandDirTokens, produceWaterDirTokens } from '../../src/engine/fengshui/yin/water_sand_dir_tokens.ts';
import type { TerrainFeature } from '../../src/engine/fengshui/types.ts';

const ROOT = resolve(__dirname, '../..');
const S24 = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙',
  '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'];

describe('B1406 produceNoSandTokens（相对无砂补集）', () => {
  it('有实测砂位时产出其余 23 山 no_sand（补集基数=24-|砂位|）', () => {
    const t = produceNoSandTokens(['午', '卯']);
    expect(t).toHaveLength(22);
    expect(t).toContain('no_sand_子');
    expect(t).not.toContain('no_sand_午');
    expect(t).not.toContain('no_sand_卯');
  });

  it('无任何实测砂位时不产（诚实缺省）', () => {
    expect(produceNoSandTokens([])).toHaveLength(0);
  });

  it('重复砂位输入归一（去重）', () => {
    const t = produceNoSandTokens(['午', '午']);
    expect(t).toHaveLength(23);
  });

  it('全 24 山有砂 → 补集为空', () => {
    expect(produceNoSandTokens(S24)).toHaveLength(0);
  });
});

describe('B1406 yin/index.ts 合并接线锁', () => {
  const src = readFileSync(resolve(ROOT, 'src/engine/fengshui/yin/index.ts'), 'utf-8');

  it('旧无守卫内联 water_from/exit 行已移除（无水占位 FP 源头）', () => {
    expect(src).not.toContain('water_from_${tf.waterEntry.direction}');
    expect(src).not.toContain('water_exit_${tf.waterExit.direction}');
  });

  it('统一由守卫生产器产出 + produceNoSandTokens 补集', () => {
    expect(src).toContain('produceWaterDirTokens(tf), ...produceSandDirTokens(tf)');
    expect(src).toContain("produceNoSandTokens(");
    expect(src).toContain(".startsWith('sand_at_')");
  });

  it('旧内联砂驻块（仅朝案山两源）已移除', () => {
    expect(src).not.toContain("sandDirs.add(mt.direction)");
  });
});

describe('B1406 端到端 token 集合不变量', () => {
  const mkTf = (over: Record<string, unknown>): TerrainFeature => over as TerrainFixture;
  type TerrainFixture = TerrainFeature;

  it('守卫生产器 + 补集：water/sand/no_sand 总量与构成', () => {
    const tf = mkTf({
      waterEntry: { direction: '壬', distance: 300, flowType: '来水' },
      waterExit: { direction: '辰', distance: 800, flowType: '去水' },
      facingMountain: { direction: '午', height: 60, distance: 500, shape: '尖' },
      fourSymbols: {
        qinglong: { height: 30, distance: 400, shape: '尖', score: 80, notes: '', direction: 90 },
        baihu: { height: 0, distance: 0, shape: '平', score: 40, notes: '' },
        zhuque: { height: 0, distance: 0, shape: '平', score: 50, notes: '' },
        xuanwu: { height: 0, distance: 0, shape: '平', score: 50, notes: '' },
      },
    });
    const water = produceWaterDirTokens(tf);
    const sand = produceSandDirTokens(tf);
    const noSand = produceNoSandTokens(sand.filter(t => t.startsWith('sand_at_')).map(t => t.slice('sand_at_'.length)));
    expect(water).toEqual(['water_from_壬', 'water_exit_辰']);
    expect(sand).toEqual(['sand_at_午', 'sand_at_卯']);
    expect(noSand).toHaveLength(22);
    // 不变量：no_sand 与 sand_at 互补且不重叠，合计恰为 24 山
    const sandShans = sand.map(t => t.slice('sand_at_'.length));
    const noSandShans = noSand.map(t => t.slice('no_sand_'.length));
    expect(new Set([...sandShans, ...noSandShans]).size).toBe(24);
  });

  it('无水占位（flowType=无）+ 无砂位 → 全零产出（FP 修复回归）', () => {
    const tf = mkTf({
      waterEntry: { direction: '子', distance: 9999, flowType: '无' },
      waterExit: { direction: '午', distance: 9999, flowType: '无' },
    });
    expect(produceWaterDirTokens(tf)).toHaveLength(0);
    expect(produceSandDirTokens(tf)).toHaveLength(0);
    expect(produceNoSandTokens([])).toHaveLength(0);
  });
});
