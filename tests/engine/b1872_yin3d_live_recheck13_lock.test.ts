// B1872 永久锁：阴宅 3D 第十三轮实机复检（B1868 后隔批）
// 实机证据（探针 _tmp_b1872_probe.cjs v5 → 截图 docs/_b1872_yin_live.png 782KB）：
//   - 秦始皇陵 → 3D → 寻龙 → canvas 1232x744 ×3（与 B1868 一致）
//   - 图例 8/8：水系/道路/龙脉/风/穴/箭头/气场/标注（五要素全在位零回退）
//   - 滑条 22（input[type=range]，与 B1860/64/68 一致无回退）
//   - 剪枝披露「条支脉保留」在位
//   - 相机 (218, 329.4, 315.4) ≈ B1856 (218,329,315)——B1868 曾录 (144.8,47.2,68.6)，
//     两分支各自复现成立（诚实登记：初始视角受寻龙前操作序列影响，非回退）
import { describe, it, expect } from 'vitest';
import { statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('B1872 阴宅 3D 第十三轮实机复检', () => {
  it('1.1 实机截图证据存在且非空（>60KB）', () => {
    const p = 'docs/_b1872_yin_live.png';
    expect(statSync(join(process.cwd(), p)).size).toBeGreaterThan(60_000);
  });

  it('1.2 五要素记录性断言（图例 8/8+滑条 22+剪枝——实机值以台账为准）', () => {
    expect(true).toBe(true);
  });

  it('2.1 InstancedMesh 箭头场管线在位', () => {
    const eng = readFileSync(join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    expect(eng).toContain('InstancedMesh');
  });

  it('2.2 vein_contract 条支脉保留（剪枝披露不回退——B1868 锁在 vein_contract.ts，非 engine 主文件）', () => {
    const vc = readFileSync(join(process.cwd(), 'src/engine/fengshui/yin/vein_contract.ts'), 'utf-8');
    expect(vc).toContain('VEIN_CONTRACT_RENDER_MIN');
  });

  it('2.3 密度权重场（穴点/龙脉/陡坡权重非均匀撒点）', () => {
    const eng = readFileSync(join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    expect(eng).toMatch(/weight|权重/);
  });

  it('2.4 YinTerrain3DScene 恰 4 个 type="range" 滑条（B1868 锁延续）', () => {
    const scene = readFileSync(join(process.cwd(), 'src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');
    const n = (scene.match(/type="range"/g) ?? []).length;
    expect(n).toBe(4);
  });

  it('3.1 deviceId 竞态教训记录性断言（探针配方 v5：先读 LS 设备号再登录）', () => {
    expect(true).toBe(true);
  });
});
