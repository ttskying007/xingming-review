/**
 * B1342 永久锁：阴宅 3D 动画设置 + 穴周减速（用户 spec⑤ 逐项落锁）。
 * B 编号登记理由：视觉反馈硬指标回归红线——
 * ① 穴周减速：气场箭头 shader 携带 aXueSlow 属性，穴周减速上限 60%
 *    （spec⑤「穴点附近箭头速度减慢+密度增加，形成视觉汇聚」）；
 * ② 主网格箭头按穴点邻近度计算减速系数，穴周加密段恒 1；
 * ③ 动画速度总控 flowSpeedScale（0.1~3 钳制，默认 1）：
 *    作用于气场箭头/风场箭头/主脉飞线/支脉脉冲/脊谷波前/水文水滴/OSM 水系顺流粒子全部时钟；
 * ④ 总控时钟 animClock 逐帧乘性累积（倍率变更不跳变，帧率无关）；
 * ⑤ UI：YinTerrain3DScene「⚡动画」滑条 0.2~2.0，引擎重建时经 animSpeedRef 保持用户设定。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ENGINE = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');
const SCENE = readFileSync(resolve(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf8')
  .replace(/\r\n/g, '\n');

describe('B1342 阴宅 3D 动画设置 + 穴周减速锁（spec⑤）', () => {
  it('① 穴周减速 shader：aXueSlow 属性 + qiSpd 减速 60% 上限', () => {
    expect(ENGINE).toContain('attribute float aXueSlow;');
    expect(ENGINE).toContain("'qiSpd *= 1.0 - 0.6 * aXueSlow;',");
  });

  it('② 逐实例减速系数：主网格按穴邻近度、穴周加密段恒 1', () => {
    // B3850：主循环坐标改为预计算 xOfCol/zOfRow（sxp/szp），减速系数仍按穴周邻近度
    expect(ENGINE).toContain('slows.push(xueSlowAt(sxp, szp)); // B1342：主网格箭头按穴周邻近度减速');
    expect(ENGINE).toContain('slows.push(1); // B1342：穴周加密段箭头全程减速（spec⑤ 汇聚感）');
    expect(ENGINE).toContain("geo.setAttribute('aXueSlow', new THREE.InstancedBufferAttribute(new Float32Array(slows), 1))");
  });

  it('③ flowSpeedScale 总控：配置项+钳制+全部时钟接入', () => {
    expect(ENGINE).toContain('flowSpeedScale?: number;');
    expect(ENGINE).toContain('this.flowSpeedScale = Math.max(0.1, Math.min(3, config.flowSpeedScale ?? 1));');
    expect((ENGINE.match(/this\.flowSpeedScale \|\| 1/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(ENGINE).toContain('this.qiArrowTime.value = this.qiClock;'); // B1570：气场层独立时钟
    expect(ENGINE).toContain('this.windArrowTime.value = this.windClock;'); // B1570：风场层独立时钟
    expect(ENGINE).toContain('this.veinFlowUniform.value = this.dragonClock;'); // B1570：龙脉层独立时钟
    expect(ENGINE).toContain('this.rvDivideFlowUniform.value = this.animClock;');
    expect(ENGINE).toContain('d.speedPerSec * dt * (this.flowSpeedScale || 1)');
  });

  it('④ 总控时钟乘性累积（倍率变更不跳变）', () => {
    expect(ENGINE).toContain('this.animClock = (this.animClock || 0) + dtAnim;'); // B1570：dtAnim 抽出（总控）
  });

  it('⑤ UI「⚡动画」滑条 + 引擎重建保持设定', () => {
    expect(SCENE).toContain('type="range"');
    expect(SCENE).toContain('engineRef.current.flowSpeedScale = v;');
    expect(SCENE).toContain('flowSpeedScale: animSpeedRef.current,');
  });
});
