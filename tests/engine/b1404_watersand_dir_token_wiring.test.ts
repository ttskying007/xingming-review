/**
 * B1404：水法/砂法二十四方位 token 接通锁（genWaterDir 48 条全接 + genSandDir sand_at 子集）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { produceWaterDirTokens, produceSandDirTokens } from '../../src/engine/fengshui/yin/water_sand_dir_tokens.ts';
import type { TerrainFeature } from '../../src/engine/fengshui/types.ts';

const ROOT = resolve(__dirname, '../..');

const mkTf = (over: Partial<TerrainFeature>): TerrainFeature => over as TerrainFeature;

describe('B1404 水法二十四方位（genWaterDir 48 条全接）', () => {
  it('来水/去水方向 → water_from_XX / water_exit_XX（二十四山单字）', () => {
    const t = produceWaterDirTokens(mkTf({
      waterEntry: { direction: '壬', distance: 300, flowType: '来水' },
      waterExit: { direction: '辰', distance: 800, flowType: '去水' },
    }));
    expect(t).toContain('water_from_壬');
    expect(t).toContain('water_exit_辰');
    expect(t).toHaveLength(2);
  });

  it('全部 24 山来去水枚举锁', () => {
    const S24 = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙',
      '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'];
    for (const shan of S24) {
      const t = produceWaterDirTokens(mkTf({
        waterEntry: { direction: shan, distance: 300, flowType: '来水' },
        waterExit: { direction: shan, distance: 800, flowType: '去水' },
      }));
      expect(t).toContain(`water_from_${shan}`);
      expect(t).toContain(`water_exit_${shan}`);
    }
  });

  it('无水占位（flowType=无）不产——防兜底假数据伪激活', () => {
    const t = produceWaterDirTokens(mkTf({
      waterEntry: { direction: '子', distance: 9999, flowType: '无' },
      waterExit: { direction: '午', distance: 9999, flowType: '无' },
    }));
    expect(t).toHaveLength(0);
  });

  it('非法方向/缺输入不产', () => {
    expect(produceWaterDirTokens(mkTf({
      waterEntry: { direction: '北方', distance: 100, flowType: '来水' },
    }))).toHaveLength(0);
    expect(produceWaterDirTokens(null)).toHaveLength(0);
    expect(produceWaterDirTokens(mkTf({}))).toHaveLength(0);
  });

  it('genWaterDir 生成器 48 条特征全量锁（24 from + 24 exit）', () => {
    const gen = readFileSync(resolve(ROOT, 'src/engine/fengshui/passages/generated/genWaterDir.ts'), 'utf-8');
    const feats = [...gen.matchAll(/features: \['([a-z_0-9\u4e00-\u9fa5]+)'\]/g)].map(m => m[1]);
    expect(feats).toHaveLength(48);
    expect(feats.filter(f => f.startsWith('water_from_'))).toHaveLength(24);
    expect(feats.filter(f => f.startsWith('water_exit_'))).toHaveLength(24);
    const S24 = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙',
      '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'];
    for (const shan of S24) {
      expect(feats).toContain(`water_from_${shan}`);
      expect(feats).toContain(`water_exit_${shan}`);
    }
  });
});

describe('B1404 砂法方位（genSandDir sand_at 子集）', () => {
  it('朝山/案山实测方向 → sand_at_XX', () => {
    const t = produceSandDirTokens(mkTf({
      facingMountain: { direction: '午', height: 60, distance: 500, shape: '尖' },
      tableMountain: { direction: '丙', height: 20, distance: 200, shape: '平' },
    }));
    expect(t).toContain('sand_at_午');
    expect(t).toContain('sand_at_丙');
    expect(t).toHaveLength(2);
  });

  it('朝案同山去重', () => {
    const t = produceSandDirTokens(mkTf({
      facingMountain: { direction: '午', height: 60, distance: 500, shape: '尖' },
      tableMountain: { direction: '午', height: 20, distance: 200, shape: '平' },
    }));
    expect(t).toEqual(['sand_at_午']);
  });

  it('无朝案山/非法方向不产', () => {
    expect(produceSandDirTokens(mkTf({}))).toHaveLength(0);
    expect(produceSandDirTokens(mkTf({
      facingMountain: { direction: '前方', height: 60, distance: 500, shape: '尖' },
    }))).toHaveLength(0);
    expect(produceSandDirTokens(null)).toHaveLength(0);
  });

  it('genSandDir 生成器 48 条特征锁（24 sand_at + 24 no_sand）', () => {
    const gen = readFileSync(resolve(ROOT, 'src/engine/fengshui/passages/generated/genSandDir.ts'), 'utf-8');
    const feats = [...gen.matchAll(/features: \['([a-z_0-9\u4e00-\u9fa5]+)'\]/g)].map(m => m[1]);
    expect(feats).toHaveLength(48);
    expect(feats.filter(f => f.startsWith('sand_at_'))).toHaveLength(24);
    // no_sand_XX 24 条诚实不产：无逐山砂体扫描数据，无砂判定=臆造（登记台账）
    expect(feats.filter(f => f.startsWith('no_sand_'))).toHaveLength(24);
  });

  it('yin/index.ts 接线锁', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/fengshui/yin/index.ts'), 'utf-8');
    // B1406 起 import 并入 produceNoSandTokens，调用合并入统一 try 块
    expect(src).toContain("from './water_sand_dir_tokens.ts'");
    expect(src).toMatch(/produceWaterDirTokens\(tf\), \.\.\.produceSandDirTokens\(tf\)/);
    expect(src).toContain('produceNoSandTokens(');
  });
});
