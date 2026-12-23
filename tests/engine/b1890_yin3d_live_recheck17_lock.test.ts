// B1890 锁：阴宅 3D 第十七轮实机复检（B1886 后隔批）
// 实机证据（2026-09-30 21:2x，秦始皇陵，探针配方=固定设备+identifier 登录+寻龙 21s 流程）：
//  - legend 14/14 全命中（与 B1886 基线一致）
//  - canvas 1232x744 + 2 迷你图例 canvas
//  - ranges 22（input[type=range] 口径，B1886 勘误后沿用）
//  - 剪枝披露零回退：「⚠ 披露 已按强度剪枝：39 条支脉保留 8 条展示（阈值 30 分，其余可手动开启）」
//  - 截图 docs/_b1890_yin_live.png
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';
import { join } from 'path';

describe('B1890 阴宅 3D 第十七轮复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = join(process.cwd(), 'docs/_b1890_yin_live.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(50_000);
  });

  it('1.2 五要素场景组件锚（legend 14 词面+滑条工具条）不回退', () => {
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头']) {
      expect(src).toContain(w);
    }
    expect(src).toContain('type="range"');
  });

  it('1.3 剪枝披露链不回退（B1882 双端锚）', () => {
    const eng = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');
    expect(eng).toContain('已按强度剪枝');
    const ui = readFileSync('src/components/panels/yin/VeinListPanel.tsx', 'utf-8');
    expect(ui).toContain('⚠ 披露');
  });
});
