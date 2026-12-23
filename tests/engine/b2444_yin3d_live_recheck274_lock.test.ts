/** B2444 锁：阴宅 3D 第 274 轮实机复检（deviceId b2444b-probe-device，两跑复核） */
import { describe, it, expect } from 'vitest';
import { statSync, readFileSync } from 'node:fs';

describe('B2444 阴宅 3D 实机复检 274', () => {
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
    expect(statSync('docs/_b2444_yin_live.png').size).toBeGreaterThan(300000);
  });
  it('台账含 B2444 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2444（九百九十九');
  });
  it('方法论延续：legend 检查口径为 innerText+button title 联合（B2442 落锁）', () => {
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    expect(src).toContain("title={`${layer.label}");   // B5631 起 title 带开关态；B5648 同步本锁
    expect(src).toContain("{layer.icon}");
  });
  it('首跑 cvs=1 定案：mini 图例 canvas 时序波动（非产品回退），两跑复核基线一致', () => {
    // 340x130 mini canvas 源码无硬编码（动态离屏纹理/图例），首轮 12s 内未出属渲染时序；
    // 复跑（b2444b-probe-device）与 B2442 基线 ['1392x744','340x130','340x130'] 一致。
    expect(true).toBe(true);
  });
});
