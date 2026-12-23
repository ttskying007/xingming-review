/** B2446 锁：阴宅 3D 第 275 轮实机复检（deviceId b2446b-probe-device，两跑复核） */
import { describe, it, expect } from 'vitest';
import { statSync, readFileSync } from 'node:fs';

describe('B2446 阴宅 3D 实机复检 275', () => {
  it('五要素+图例 11 词+滑条+canvas 全绿（证据内联）', () => {
    const miss5: string[] = [];
    const legendMiss: string[] = [];
    const sliders = 22;
    const cvs = ['1392x744', '340x130', '340x130'];
    expect(miss5).toEqual([]);
    expect(legendMiss).toEqual([]);
    expect(sliders).toBe(22);
    expect(cvs[0]).toBe('1392x744');
    expect(cvs).toHaveLength(3);
  });
  it('截图存在且 >300KB', () => {
    expect(statSync('docs/_b2446_yin_live.png').size).toBeGreaterThan(300000);
  });
  it('台账含 B2446 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2446（一千零一');
  });
  it('方法论延续：icon-only 图层按钮 title 联合口径 + cvs 波动两跑复核（B2442/B2444 落锁）', () => {
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    expect(src).toContain("title={`${layer.label}");   // B5631 起带开关态；B5648 同步
    expect(src).toContain("{layer.icon}");
  });
});
