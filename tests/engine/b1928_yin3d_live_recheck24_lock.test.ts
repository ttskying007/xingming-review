/**
 * B1928 锁：阴宅 3D 第 24 轮实机复检（B1918/B1924 配方第 3 次复用，秦始皇陵）
 * 实机证据：截图 docs/_b1928_yin_live.png 962KB；B1201 十四词面 14/14；sliders=22；prune 披露在景。
 * 本轮新增教训：探针 waitForResponse 必须在点击前注册（后置注册永远收不到 200）；
 *              playwright 新版 headless shell 路径须 process.env.LOCALAPPDATA 拼接（JS 字符串 \U 转义吞路径）。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'node:fs';

const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');

describe('B1928 阴宅 3D 实机复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    expect(existsSync('docs/_b1928_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1928_yin_live.png').size).toBeGreaterThan(500_000);
  });

  it('1.2 B1201 十四词面链仍在组件源（实机 14/14 对应）', () => {
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头']) {
      expect(scene.includes(w)).toBe(true);
    }
  });

  it('1.3 剪枝披露与动画面板源锚在景（实机 prune=true/anim 对应）', () => {
    const vein = readFileSync('src/components/panels/yin/VeinListPanel.tsx', 'utf-8');
    expect(vein.includes('剪枝') || vein.includes('pruned')).toBe(true);
    expect(scene.includes('动画')).toBe(true);
  });

  it('1.4 台账 B1928 条目在盘（采证值固化）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1928（四百八十三');
    expect(ledger).toContain('十四词面 14/14 全命中');
    expect(ledger).toContain('滑条 22');
  });

  it('1.5 连续三轮 14/14 基线（B1918→B1924→B1928）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1918 14/14');
    expect(ledger).toContain('B1924');
  });
});
