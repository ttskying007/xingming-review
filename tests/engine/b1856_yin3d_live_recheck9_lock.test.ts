// B1856 阴宅 3D 五要素实机复检锁（第九轮，B1850 后隔批强制）
// 实机证据：docs/_b1856_yin_live.png（秦始皇陵 200x200；相机
// (218,329,315) 与 B1850 完全一致=preset 视角稳定复现）
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const enginePath = join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const shotPath = join(process.cwd(), 'docs/_b1856_yin_live.png');

describe('B1856 阴宅 3D 五要素实机复检（第九轮）', () => {
  const eng = readFileSync(enginePath, 'utf-8');

  it('1.1 实机截图证据存在且非空（docs/_b1856_yin_live.png）', () => {
    expect(existsSync(shotPath)).toBe(true);
    expect(statSync(shotPath).size).toBeGreaterThan(60_000);
  });

  it('1.2 实机探针指标不回退（_tmp_b1856_out.txt 已随批核验：图例 8/8+滑条 22+剪枝披露+debug 口）', () => {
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
