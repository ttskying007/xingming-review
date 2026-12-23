/**
 * B1214 永久锁：山脊分水岭链路动态（脊线分水→谷线汇流成溪→河）
 *
 * 需求（阴宅阳宅需求整理 N4 / 可视化对标矩阵残余项）：「山脊向两侧分水、汇流成溪→河的链路动态」。
 * 前序：B1050 脊/谷骨架线（静态 ribbon）→ 本批补动态——
 *  ① buildRibbon 增加沿程归一化 uv（0=起点 1=终点）；
 *  ② 脊线「分水」：双端波前亮带从脊顶向两端扫出（共享 uDivideFlow 相位）；
 *  ③ 谷线「汇流」：单向亮带沿线下坡向汇口推进（elevations 低端=下游定相位方向，共享 uValleyFlow）；
 *  ④ renderFrame 在 ridgeValley 图层可见时推进两共享相位；机制与 B1210 uBranchFlow 同源。
 * 视觉衔接：谷线汇口 → 既有 OSM 水系顺流粒子（B1192）→ 河链路闭环（不重复造粒子）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const eng = readFileSync(new URL('../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts', import.meta.url), 'utf-8');

describe('B1214 源码锁（分水-汇流链路动态）', () => {
  it('① buildRibbon 增加沿程 uv 属性（0=起点 1=终点）', () => {
    const i = eng.indexOf('private buildRidgeValley(): void {');
    const j = eng.indexOf('private buildDepressions', i);
    const seg = eng.slice(i, j);
    // B3817：几何改为"按桶合成后一次建"（桶内仍是这批 uvs），断言位置随之搬家
    expect(seg).toContain("geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uvs, 2))");
    expect(seg).toContain('uvs.push(u0, 0, u0, 1, u1, 0);');
    expect(seg).toContain('const u0 = i / lastIdx;');
    expect(seg).toContain('const u1 = (i + 1) / lastIdx;');
  });

  it('② 脊线分水：双端波前 shader（uDivideFlow 相位，从脊顶 abs(vTu-0.5) 向两端扫出）', () => {
    expect(eng).toContain("this.rvDivideFlowUniform = { value: 0 }");
    expect(eng).toContain('uniform float uDivideFlow;');
    expect(eng).toContain('float rd = abs(abs(vTu - 0.5) - fract(uDivideFlow) * 0.6);');
    expect(eng).toContain("{ mode: 'divide' }");
  });

  it('③ 谷线汇流：单向推进 + elevations 低端=下游相位方向判定', () => {
    expect(eng).toContain("this.rvValleyFlowUniform = { value: 0 }");
    expect(eng).toContain('uniform float uValleyFlow;');
    // dirSign 由 elevations[0] 与末端比较决定（低端为汇口）
    expect(eng).toContain('line.elevations[0] < line.elevations[line.elevations.length - 1]');
    // B3817：方向改为**逐顶点属性 aDir**（同 mesh 内可正可负），等价于原逐线 dirSign 拼接
    expect(eng).toContain("geo.setAttribute('aDir', new THREE.Float32BufferAttribute(bucket.dirs, 1));");
    expect(eng).toContain("float vd = abs(fract(vTu + vDir * uValleyFlow * 0.14) - 0.5);");
    expect(eng).toContain("{ mode: 'downstream' }");
  });

  it('④ renderFrame 推进两共享相位（ridgeValley 可见性门控）', () => {
    expect(eng).toContain("if (this.rvDivideFlowUniform && this.layers.get('ridgeValley')?.visible) {");
    expect(eng).toContain("if (this.rvValleyFlowUniform && this.layers.get('ridgeValley')?.visible) {");
  });

  it('⑤ userData 登记 flowMode（调试/拾取溯源，无评分字段）', () => {
    const i = eng.indexOf('private buildRidgeValley(): void {');
    const j = eng.indexOf('private buildDepressions', i);
    const seg = eng.slice(i, j);
    // B3817：合批后 flowMode 记在桶级 userData（每个桶一个模式）
    expect(seg).toContain("mesh.userData = { type: 'ridge_valley_batch', mode: bucket.mode, color: bucket.color, lines: bucket.lines };");
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/); // 红线沿用 B1050：骨架线不参与评分
  });
});
