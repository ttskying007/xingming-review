/**
 * B1924 锁：阴宅 3D 第 23 轮实机复检（B1918 配方第 2 次复用，秦始皇陵）
 * 实机证据：截图 docs/_b1924_yin_live.png 1.06MB；B1201 十四词面 14/14；sliders=22；canvas 1392x744+2×340x130；剪枝披露在景。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'node:fs';

const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');

describe('B1924 阴宅 3D 实机复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    expect(existsSync('docs/_b1924_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1924_yin_live.png').size).toBeGreaterThan(500_000);
  });

  it('1.2 B1201 十四词面链仍在组件源（实机 14/14 对应）', () => {
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头']) {
      expect(scene.includes(w)).toBe(true);
    }
  });

  it('1.3 剪枝披露与动画面板源锚在景（实机 prune=true/anim 对应）', () => {
    // 剪枝披露消费端=VeinListPanel（B1882 锁同源）；动画面板=YinTerrain3DScene
    const vein = readFileSync('src/components/panels/yin/VeinListPanel.tsx', 'utf-8');
    expect(vein.includes('剪枝') || vein.includes('pruned')).toBe(true);
    expect(scene.includes('动画')).toBe(true);
  });

  it('1.4 台账 B1924 条目在盘（采证值固化）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1924（四百七十九');
    expect(ledger).toContain('十四词面 14/14 全命中');
    expect(ledger).toContain('滑条 22');
  });

  it('1.5 B1918 基线引用存续（连续两批 14/14）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1908 11/14→B1912 修复→B1918 14/14→本轮 14/14');
  });
});
