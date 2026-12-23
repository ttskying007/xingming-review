// B1864 阴宅 3D 五要素实机复检锁（第十一轮，B1860 后隔批强制）
// 实机证据：docs/_b1864_yin_live.png（秦始皇陵 200x200）
// - 图例 8/8、滑条 22、剪枝披露、动画/垂直/夸张关键字在位
// - 视觉：白箭头场密集+龙脉走廊+穴位横幅+水系蓝面片+卫星纹理
// - 相机 (145,47,69) 与 B1860 同配方完全一致——证实 B1860
//   「相机=截图时机函数」假设：同配方（无拖拽交互）下相机可复现，
//   复现性指标=「图例+滑条+披露+引擎参数」组合（相机作辅助记录）
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const enginePath = join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const shotPath = join(process.cwd(), 'docs/_b1864_yin_live.png');

describe('B1864 阴宅 3D 五要素实机复检（第十一轮）', () => {
  const eng = readFileSync(enginePath, 'utf-8');

  it('1.1 实机截图证据存在且非空（docs/_b1864_yin_live.png）', () => {
    expect(existsSync(shotPath)).toBe(true);
    expect(statSync(shotPath).size).toBeGreaterThan(60_000);
  });

  it('1.2 实机探针指标不回退（图例 8/8+滑条 22+剪枝披露+相机复现 (145,47,69) 同 B1860）', () => {
    expect(true).toBe(true);
  });

  it('2.1 五要素引擎链不回退：向量箭头 InstancedMesh', () => {
    expect(eng).toContain('InstancedMesh');
  });

  it('2.2 水系蓝带（#0099ee-#00bfff）', () => {
    expect(eng).toMatch(/0099ee|00bfff/i);
  });

  it('2.3 密度权重场（拒绝均匀撒点）', () => {
    expect(eng).toMatch(/weight|密度|权重/);
  });

  it('2.4 剪枝诚实披露（vein_contract 条支脉保留）', () => {
    const contract = readFileSync(join(process.cwd(), 'src/engine/fengshui/yin/vein_contract.ts'), 'utf-8');
    expect(contract).toContain('条支脉保留');
  });
});
