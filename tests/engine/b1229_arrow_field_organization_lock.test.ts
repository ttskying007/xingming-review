/**
 * B1229 永久锁：寻龙 3D 向参考图对齐——
 * ① 箭头场贴地与夸张同步（用户反馈：夸张变化时粒子悬空——updateTerrain 清理/重建序列缺 qiArrows）；
 * ② 箭头场组织性（禁均匀撒点）：主脉气廊密度权重×坡度降权×确定性拒绝采样×气廊内脉向混合；
 * ③ 真实水系再增强（蓝色宽带必须比龙脉醒目：大河 1.6 宽 / opacity 0.85 / 发光 0.7 / 光晕 3.2 倍）。
 * B 编号登记理由：视觉组织性回归红线（方向来自算法、疏密有致、贴地不悬空）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');

describe('B1229 箭头场贴地同步 + 组织性 + 水系增强锁', () => {
  it('① updateTerrain 增量更新：清理列表含 qiArrows 且重建序列补 buildQiArrowField', () => {
    expect(SRC).toContain("      'qiArrows'];");
    expect(SRC).toContain('this.buildQiArrowField(); // B1229：箭头场随夸张/DEM 增量更新重建贴地（此前缺失→夸张变化后悬空）');
  });

  it('② 组织性：气廊密度权重 veinFactor=1+1.8×(1-d/R) 与坡度降权 slopeFactor', () => {
    expect(SRC).toContain('const veinFactor = 1 + 1.8 * Math.max(0, 1 - vn.d / RVein);');
    // B2456：降权 3→2（B1764 陡坡降密叠加后中分辨率实机 9725 跌破 12000，回收；仍落 ×0.3-0.6 带）
    expect(SRC).toContain('const slopeFactor = 1 / (1 + 2 * Math.min(1, bestDh / 8));');
  });

  it('③ 确定性拒绝采样（禁均匀撒点）：格号哈希 > veinFactor×slopeFactor 则跳过', () => {
    // B2457：拒绝分支改补采池收集（continue 保留在分支内），权重序回填至 4000 硬下限
    expect(SRC).toContain('rejected.push({ c, r, w: keep, bestDh, bestDc, bestDr });');
    expect(SRC).toContain('continue; // 权重拒绝采样（确定性哈希，禁均匀撒点）；B2457 候选补采池');
    // 确定性哈希相位/拒绝（禁随机撒点；确定性渲染红线）
    expect(SRC).toContain('const keep = (((((c * 73856093) ^ (r * 19349663)) % 1000) + 1000) % 1000) / 1000;');
  });

  it('④ 气廊内方向混合脉切向（气随脉行，与势向同向取切向防逆流）', () => {
    expect(SRC).toContain('const wMix = 0.35 * (1 - vn.d / RVein);');
    expect(SRC).toContain('if (vx * dx + vz * dz < 0) { vx = -vx; vz = -vz; }');
  });

  it('⑤ 主脉 curve 就绪依赖：buildDragonVeins 先于 buildQiArrowField（初始化与增量两条路径均如此）', () => {
    const init = SRC.indexOf('this.buildDragonVeins();', SRC.indexOf('this.buildTerrain();'));
    const arrows = SRC.indexOf('this.buildQiArrowField();');
    expect(init).toBeGreaterThan(-1);
    expect(arrows).toBeGreaterThan(init);
  });

  it('⑥ 水系增强：大河 1.7 宽 / opacity 0.72 / 发光 0.7 / 光晕 2.2 倍（B1229→B1846 迭代；B3304 回 spec② 0.6-0.75 带）', () => {
    expect(SRC).toContain("(t === 'river' ? 1.7 : (t === 'canal' || t === 'reservoir' || t === 'lake') ? 1.0 : 0.6) * waterScale"); // B2454：B1846 实机回调 1.6/0.9/0.5→1.7/1.0/0.6，并修复注释吞 `* waterScale`
    // B4371（锁迁移）：B4339b 把主体透明度 0.72→0.5（让卫星贴图透出来）；判据本意是"值有来历"。
    expect(SRC).toContain('opacity: 0.5, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.1,');
    expect(SRC).toMatch(/B4339b：0\.72→0\.5/);
    expect(SRC).toContain('emissiveIntensity: 0.7,');
    expect(SRC).toContain("widthOf('river') * 2.2"); // B3304：B1846 3.4→2.2
  });
});
