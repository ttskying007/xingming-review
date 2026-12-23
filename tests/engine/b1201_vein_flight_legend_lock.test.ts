/**
 * B1201 永久锁：对标收敛——主脉降权重+飞线扫尾 + 图例扩充
 * （用户参考图对比表 #6「龙气支流脉冲」/ #9「左下角图例」/ ④「降低彩色路径视觉权重」）
 */
import { describe, it, expect } from 'vitest';

const ENGINE = require('fs').readFileSync(
  'src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8',
).replace(/\r\n/g, '\n');
const SCENE = require('fs').readFileSync(
  'src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8',
).replace(/\r\n/g, '\n');

describe('B1201 源码锁（主脉飞线 + 图例）', () => {
  it('① 主脉透明度降低（白箭头场为主角）+ 支砂脉同步降权', () => {
    expect(ENGINE).toContain("opacity: level === 'main' ? 0.68 : level === 'branch' ? 0.4 : 0.22,");
  });

  it('② 主脉飞线扫尾 shader（uv.x 高亮带循环）+ renderFrame 推进', () => {
    expect(ENGINE).toContain('uFlowTime');
    expect(ENGINE).toContain('float fd = abs(fract(vTu - uFlowTime * 0.22) - 0.5);');
    expect(ENGINE).toContain('totalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * exp(-fd * fd * 90.0) * 1.6;');
    // B1342 同步：uniform 推进改用 animClock 乘性累积（语义等价，时钟源统一）
    expect(ENGINE).toContain('this.veinFlowUniform.value = this.dragonClock;'); // B1626 同步：B1570 起龙脉层独立时钟
  });

  it('③ 图例扩充：寻龙引擎标题 + 气场箭头/候选穴脉冲环/道路/径流热力/风场/砂龙', () => {
    expect(SCENE).toContain('寻龙引擎');
    expect(SCENE).toContain('气场流动(白箭头)');
    expect(SCENE).toContain('候选穴(脉冲环)');
    expect(SCENE).toContain('径流热力');
    expect(SCENE).toContain('风场流线');
    expect(SCENE).toContain('砂龙');
  });

  it('④ 穴周箭头加密汇聚：半步长采样 + 55/45 向心混合', () => {
    expect(ENGINE).toContain('B1201 后半：穴周箭头加密汇聚');
    expect(ENGINE).toContain('const halfStep = Math.max(1, Math.floor(step / 2));');
    expect(ENGINE).toContain('let mx = dx0 * 0.55 + tx * 0.45;');
  });
});
