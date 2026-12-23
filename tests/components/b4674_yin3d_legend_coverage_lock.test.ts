/**
 * B4674 —— 3D 图例必须覆盖**新上线图层**（与 B4673 的 2D 版同一条铁律：可视化+图例+开关三件套）。
 *
 * 由来：B4337（流动尾迹）、B4372（形家圆环）、B4647/4648 对应的 3D `ridgeValley` / `depressions`
 * 都在画，但底部图例里**一条都没有** ⇒ 用户看到橙虚线/青线/蓝面/紫环，无从判断是什么。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/visualizations/YinTerrain3DScene.tsx';
const src = () => fs.readFileSync(SRC, 'utf8');

describe('B4674 3D 图例覆盖新图层', () => {
  it('① 图例含「山脊骨架 / 山谷骨架 / 洼地积水 / 形家圆环 / 流动尾迹」', () => {
    const s = src();
    for (const label of ['山脊骨架', '山谷骨架', '洼地积水', '形家圆环', '流动尾迹']) {
      expect(s).toContain(label);
    }
  });

  it('② 颜色与引擎常量一致（`0xd97706` 脊 / `0x22d3ee` 谷 / `0x38bdf8` 尾迹·水）', () => {
    const s = src();
    expect(s).toContain('bg-[#d97706]');  // 引擎 ridge strong=0xd97706
    expect(s).toContain('bg-[#22d3ee]');  // 引擎 valley strong=0x22d3ee
    expect(s).toContain('bg-[#38bdf8]');  // 引擎 water trail=0x38bdf8
    const engine = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(engine).toContain('0xd97706');
    expect(engine).toContain('0x22d3ee');
    expect(engine).toContain('0x38bdf8');
  });

  it('③ 反证：只删图例里那一处（图层开关的 label 还在，说明必须精确到图例元素）', () => {
    const s = src();
    // 图例里是 `/> 洼地积水</span>`，图层配置里是 `label: '洼地积水(溢流水位面…)'`
    const legendOnly = s.replace('/> 洼地积水</span>', '/> </span>');
    expect(legendOnly).toContain("label: '洼地积水");   // 配置仍在
    expect(legendOnly).not.toContain('/> 洼地积水</span>'); // 图例项被删
  });
});
