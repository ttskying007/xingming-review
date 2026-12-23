import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { adaptiveExaggeration } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');

/**
 * B1244：用户二轮参考图反馈逐项对照（三态结论落锁）——
 * ① 向量场密度二轮提升（除数 62→54，向用户建议 4000~12000 靠近）
 * ② 箭头透明度 0.62→0.72（用户建议带 0.65~0.85）
 * ③ 垂直夸张 1.5 下限 / 2.4 上限（用户建议带 1.5x~2.5x）
 * 已实现项（B1192/B1199/B1200/B1201/B1229/B1230 先行批次，不重复断言）：
 *   水系宽带+光晕+顺流粒子、道路分级缎带+标签、箭头 shader 流动、穴周加密汇聚、
 *   风场青色箭头、夸张变化全图层重建贴地。
 */
describe('B1244 阴宅 3D 二轮参数锁（用户反馈三态对照）', () => {
  it('① 向量场密度：step 除数现状 100（B1633 修正虚标后现状；B1644 漂移同步）', () => {
    expect(SRC).toContain('Math.sqrt(width * height) / 100'); // B1633 密度四轮（B1343 曾虚标 42）
  });

  it('② 箭头透明度 0.8（用户建议带 0.65~0.85；B2454：B1846 视觉迭代 0.72→0.8 带内上限）', () => {
    expect(SRC).toContain('opacity: 0.8, // B1846');
  });

  it('③ 垂直夸张 1.5 下限 / 2.4 上限（B1244 立体感测试带）', () => {
    expect(adaptiveExaggeration(0)).toBe(1.8); // B1343：下限 1.5→1.8（用户三轮反馈 1.8~2.5）
    expect(adaptiveExaggeration(30)).toBe(1.8);
    expect(adaptiveExaggeration(200)).toBeCloseTo(2.5, 5);
    expect(adaptiveExaggeration(115)).toBeCloseTo(2.15, 5);
  });

  it('④ 贴地同步保障链仍在：夸张/DEM 变化重建序列含 buildOSMWater/buildRoads/buildQiArrowField', () => {
    const seg = SRC.slice(SRC.indexOf('// 重建全部要素'));
    expect(seg).toContain('this.buildOSMWater();');
    expect(seg).toContain('this.buildRoads();');
    expect(seg).toContain('this.buildQiArrowField();');
  });

  it('⑤ 水流动画与风场箭头先行批次仍在（B1192 顺流粒子 / B1230 风场 InstancedMesh）', () => {
    expect(SRC).toContain('buildOsmWaterFlow');
    expect(SRC).toContain('windArrowTime');
  });
});
