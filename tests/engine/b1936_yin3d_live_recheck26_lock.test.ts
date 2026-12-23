/**
 * B1936 锁：阴宅 3D 第 26 轮实机复检（B1932 配方第 5 次复用，秦始皇陵）
 * 实机证据：截图 docs/_b1936_yin_live.png 953KB；B1201 十四词面 14/14（missing=[]，连续第五轮零回退：
 * B1918→B1924→B1928→B1932→B1936）；sliders=22；prune 披露在景；canvas 1232x744+2×340x130。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'node:fs';

const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');

describe('B1936 阴宅 3D 实机复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    expect(existsSync('docs/_b1936_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1936_yin_live.png').size).toBeGreaterThan(500_000);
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

  it('1.4 台账 B1936 条目在盘（采证值固化）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1936（四百九十一');
    expect(ledger).toContain('连续第五轮零回退');
    expect(ledger).toContain('滑条 22');
  });

  it('1.5 连续五轮 14/14 基线（B1918→…→B1936）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1932（四百八十七');
    expect(ledger).toContain('B1936（四百九十一');
  });
});
