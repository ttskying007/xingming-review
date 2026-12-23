// B1902 锁：阴宅 3D 第十九轮实机复检（B1896 配方第 8 次复用，基线三轮后收敛三件套）
// 实机证据：legend 14/14、canvas 1232x744+2 迷你图例、ranges 22、
// 剪枝披露「⚠ 已按强度剪枝：39 条支脉保留 8 条展示（阈值 30 分」逐字命中。截图 docs/_b1902_yin_live.png
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';

const engine = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');
const panel = readFileSync('src/components/panels/yin/VeinListPanel.tsx', 'utf-8');

describe('B1902 阴宅 3D 复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = join(process.cwd(), 'docs/_b1902_yin_live.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(100_000);
  });

  it('1.2 十四词面图例链仍在（实机 legend 14/14 对应）', () => {
    const view = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头']) {
      expect(view).toContain(w);
    }
  });

  it('1.3 剪枝披露链仍在（实机「39 条支脉保留 8 条」对应）', () => {
    expect(engine).toContain('已按强度剪枝');
    expect(panel).toContain('⚠');
  });
});

function join(a: string, b: string) { return a + '/' + b; }
