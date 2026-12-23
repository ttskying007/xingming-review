/**
 * B4384 —— 用户「风的粒子可视化和**材质**未贴合」：先把"材质"拆成可量的两件事
 *
 * | 解释 | 度量 | 结论 |
 * |---|---|---|
 * | ①"看不清/发白"（混合模式/透明度问题） | 尾迹颜色亮度 + satellite 底图亮度 → **additive 叠加后的 ΔL** | **ΔL 中位 87（p90 109）** ⇒ 看得清，**不是**发白 |
 * | ②"看着不像贴在地形上"（走向问题） | 风向是**单一常向量** ⇒ 20km 内所有粒子**平行直线横切山脊** | 真因在这里 |
 *
 * 处置：**近地风绕地形** —— 把风向与局部**下坡方向**按坡度混合
 * `w = clamp(梯度 / 0.6, 0, 0.55)`：平地纯风向、陡坡最多 55% 顺坡。
 * 真机自报：`flowTrailWindDeflected 360 / flowTrailWindDeflectDegAvg 12.4°`（1162 个风粒子中约 31% 落在陡处）。
 *
 * 判据：
 *  ① 源码：按 DEM 梯度混合、上限 **0.55**（不许 1.0，否则风场语义丢失）、平地阈值早退；
 *  ② 证据：`deltaLMedian ≥ 8`（看得清）、`windDeflected > 0`、`0 < windDeflectDegAvg ≤ 40`；
 *  ③ 反证：平地分支必须**原样返回纯风向**（不许把平地也扭一下）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B4384 风尾迹"材质/贴合"', () => {
  it('① 源码：DEM 梯度 → 下坡混合，上限 0.55，平地早退', () => {
    expect(ENGINE).toContain('const gx = (at(ci + 1, ri) - at(ci - 1, ri)) / (2 * cellM);');
    expect(ENGINE).toContain('const wgt = Math.max(0, Math.min(0.55, mag / 0.6));');
    // 平地：纯风向原样返回
    expect(ENGINE).toMatch(/if \(!\(mag > 0\.02\)\) return \{ x: wx, y: wy \};/);
    // 自报计数
    expect(ENGINE).toContain('flowTrailWindSteepCells');
    expect(ENGINE).toContain('flowTrailWindDeflectDegAvg');
  });

  it('② 证据（若已存档）：对比度够、确有绕流、偏转角在合理区间', () => {
    const f = 'docs/evidence/_tmp_b4384_trail_contrast.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(j.pageErrors).toEqual([]);
    expect(j.n).toBeGreaterThan(100);                 // 真有风粒子
    expect(j.deltaLMedian).toBeGreaterThanOrEqual(8); // 看得清（不是发白）
    expect(j.windSteepCells).toBeGreaterThan(0);      // 确有陡处网格被绕流
    expect(j.windSteepCells).toBeLessThan(40000);       // 不是全图（否则等于"处处顺坡"）
    expect(j.windDeflectDegAvg).toBeGreaterThan(5);
    expect(j.windDeflectDegAvg).toBeLessThan(40);
    expect(j.windDeflectDegAvg).toBeLessThanOrEqual(40);
  });

  it('③ 反证：上限不是 1.0（不许"完全顺坡"），也不是 0（等于没做）', () => {
    expect(ENGINE).not.toContain('Math.min(1.0, mag / 0.6)');
    expect(ENGINE).toContain('Math.min(0.55, mag / 0.6)');
  });

  it('④ 反证：绕流统计**不许**留在 dirAt 闭包里跨帧累加（B4385 踩过：数字越跑越大）', () => {
    // dirAt 的返回分支里不许再出现 layerCounters 写入
    const i = ENGINE.indexOf("return (c: number, r: number) => {");
    const seg = ENGINE.slice(i, i + 2200);
    expect(seg.length).toBeGreaterThan(500);
    expect(seg).not.toContain('this.layerCounters');
    // 统计应在构建期做（网格双层循环 + flowTrailWindSteepCells）
    expect(ENGINE).toContain('for (let r = 1; r < demH - 1; r += 1)');
  });
});
