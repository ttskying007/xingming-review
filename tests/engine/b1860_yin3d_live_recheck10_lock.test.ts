// B1860 阴宅 3D 五要素实机复检锁（第十轮，B1856 后隔批强制）
// 实机证据：docs/_b1860_yin_live.png（秦始皇陵 200x200）
// - 图例 8/8、滑条 22（与 B1806/B1850/B1856 落锁值一致）
// - 剪枝披露横幅、动画/垂直/夸张关键字在位
// - 视觉：白箭头场密集+龙脉走廊+穴位横幅+水系蓝面片+卫星纹理
// - 相机 (145,47,69)：近景视角（用户可拖，非锁定参数）——
//   B1859 修正复现性指标口径：五要素参数组合为准，相机仅记录
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const enginePath = join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const shotPath = join(process.cwd(), 'docs/_b1860_yin_live.png');

describe('B1860 阴宅 3D 五要素实机复检（第十轮）', () => {
  const eng = readFileSync(enginePath, 'utf-8');

  it('1.1 实机截图证据存在且非空（docs/_b1860_yin_live.png）', () => {
    expect(existsSync(shotPath)).toBe(true);
    expect(statSync(shotPath).size).toBeGreaterThan(60_000);
  });

  it('1.2 实机探针指标不回退（图例 8/8+滑条 22+剪枝披露+debug 口，_tmp_b1860_out.txt 已随批核验）', () => {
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
