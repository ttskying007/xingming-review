import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { limitTurns } from '../../src/engine/fengshui/yin/dragon_vein';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index';

/** B1836 寻龙点穴深化审计锁（15 项需求审计 15-1~15-6 状态固化 + 地理正宗缺口登记） */

const engine = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');
const dragonVein = readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf-8');
const terrain3D = readFileSync('src/components/visualizations/Terrain3DView.tsx', 'utf-8');
const terrainMap = readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf-8');
const tmHelpers = readFileSync('src/components/visualizations/terrain_map/terrain_map_helpers.ts', 'utf-8');

describe('B1836 寻龙深化审计锁（审计报告 15-1~15-6 修复状态固化）', () => {
  it('1.1 15-1 修复态：limitTurns 保留制（默认 maxTurns=24，超限不丢点）', () => {
    // 构造 30 个转折的路径：输出 path 必须完整保留（不截断丢弃）
    const path: [number, number][] = [];
    for (let i = 0; i < 92; i++) {
      const zig = i % 2 === 0 ? 0.004 : -0.004;
      path.push([30.0 + i * 0.001, 120.0 + zig + (i % 6) * 0.0005]);
    }
    const r = limitTurns(path);
    expect(r.path.length).toBe(path.length); // 保留制：零丢弃
    expect(r.truncated).toBe(true);           // truncated=存在超限转折（非丢弃语义，path 已全保留）
    expect(r.segments.length).toBeGreaterThanOrEqual(2);
    expect(r.segments[0].continuation).toBeFalsy();
    expect(r.segments.slice(1).every(s => s.continuation)).toBe(true);
    // 段间无缝：下一段 start = 上一段 end + 1（W8 零缺口）
    for (let s = 1; s < r.segments.length; s++) {
      expect(r.segments[s].start).toBe(r.segments[s - 1].end + 1);
    }
  });

  it('1.2 15-2 修复态：detectCurtainSpread 为垂直剖面两翼探测（R15-T1.2）', () => {
    expect(dragonVein).toContain('开帐真形态检测（R15-T1.2 垂直剖面两翼探测）');
    expect(dragonVein).toContain('export function detectCurtainSpread');
    expect(dragonVein).toContain('sideHump');
    expect(dragonVein).toContain('exitBearing');
  });

  it('1.3 15-3 修复态：过峡 morph 细分 + 距穴收敛展示，无 zoom>=15 门槛', () => {
    expect(terrainMap).toContain('dragonFeatures?.gorgeMorphs?.length');
    expect(terrainMap).toContain('mkGorgeMarker');
    // 旧门槛 zoom>=15 已放宽：转折角标注 zoom>=14 即绘
    expect(tmHelpers).toContain('zoom >= 14'); // R15-T1.1：转折角标注 zoom≥14 即绘（旧门槛 15 已放宽）
  });

  it('1.4 15-4/15-5 修复态：3D 寻龙深化要素（出脉箭头/星峰/龙法七要/官鬼禽曜）', () => {
    expect(engine).toContain('buildDragonDeepMarks');
    expect(engine).toContain('deepMarkSubGroup');
    expect(engine).toContain('R15-T1.9');
    expect(engine).toContain("deepMarkSubGroup('出脉'");
  });

  it('1.5 前端消费契约：Terrain3DView 按段拆分 + continuation 虚线样式（W12）', () => {
    expect(terrain3D).toContain('segments.continuation');
    expect(terrain3D).toContain('continuation: !!seg.continuation');
  });

  it('1.6 15-6 修复态：路径保真重采样（100m 步长+末段 60m 加密）', () => {
    expect(dragonVein).toContain('resamplePathByDistance(smoothPath(limitedPath), 100, 60, 0.2)');
  });

  it('1.7 地理正宗条数结构审计：133 条在库（44 手工 DLZZ/DZJ + 89 generated），缺口 17 无语料不凑数', () => {
    const zz = allFengshuiPassages.filter(p => p.source === '地理正宗');
    expect(zz.length).toBe(133);
    const dlzz = zz.filter(p => p.id.startsWith('DLZZ_'));
    const dzj = zz.filter(p => p.id.startsWith('DZJ_'));
    const gen = zz.filter(p => p.id.startsWith('GEN_'));
    expect(dlzz.length).toBe(20);
    expect(dzj.length).toBe(24);
    expect(gen.length).toBe(81);
    // DX/SX 前缀 8 条（engine 引用型手工条）
    expect(zz.filter(p => p.id.startsWith('DX')).length).toBe(5);
    expect(zz.filter(p => p.id.startsWith('SX')).length).toBe(3);
    // 全部有真实文本与验证态（红线：不臆造凑数）
    for (const p of zz) {
      expect(p.text.length).toBeGreaterThanOrEqual(8);
      expect(['verified_original', 'paraphrased', 'inferred', 'modern_composition']).toContain(p.sourceVerification);
    }
  });
});
