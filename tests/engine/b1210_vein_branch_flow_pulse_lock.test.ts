/**
 * B1210 永久锁：龙气支脉/砂脉流动脉冲（用户参考图「红色龙气支流路径会有脉冲或流动感」对标）
 * - getVeinMaterial('branch'/'sand') 注入 uBranchFlow uniform + 沿管长 uv.x 飞线（弱幅 branch 0.50 / sand 0.28）
 * - 主脉 uFlowTime 飞线（B1201 既有行为）不被破坏
 * - renderFrame 推进两个 uniform（dragonVeins 可见时）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B1210 龙气支脉流动脉冲', () => {
  it('① 支脉/砂脉注入 uBranchFlow uniform 与飞线着色', () => {
    expect(SRC).toContain('uBranchFlow');
    expect(SRC).toContain("const amp = level === 'branch' ? 0.5 : 0.28;");
    expect(SRC).toContain('totalEmissiveRadiance += vec3(1.0, 0.8, 0.5) * exp(-bfd * bfd * 60.0)');
  });

  it('② 主脉飞线（B1201 锚点）原样保留', () => {
    expect(SRC).toContain('float fd = abs(fract(vTu - uFlowTime * 0.22) - 0.5);');
    expect(SRC).toContain('totalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * exp(-fd * fd * 90.0) * 1.6;');
    expect(SRC).toContain('uFlowTime = this.veinFlowUniform');
  });

  it('③ renderFrame 同步推进主脉与支脉 uniform（同一可见性门控）', () => {
    // B1342 同步：uniform 推进改用 animClock 乘性累积（与主脉同一可见性门控语义不变）
    expect(SRC).toContain('this.veinBranchFlowUniform.value = this.animClock;');
    // B1342 同步：主脉同改 animClock（与支脉同一推进源）
    expect(SRC).toContain('this.veinFlowUniform.value = this.dragonClock;'); // B1626 同步：B1570 起龙脉层独立时钟
    expect(SRC).toContain('private veinBranchFlowUniform: { value: number } | null = null;');
  });
});
