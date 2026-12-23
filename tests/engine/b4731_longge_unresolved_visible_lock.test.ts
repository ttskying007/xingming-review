/**
 * B4731 —— 龙格"未定"也要有图（否则「龙格」开关打开一片空白）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';

describe('B4731 龙格未定可见', () => {
  it('① 未定分支画主脉中点小方块 + 标签，并写出判据', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('B4731');
    expect(s).toContain('龙格：未定');
    expect(s).toContain('枝脚样本 ≥2');
    expect(s).toContain('不代表龙格范围');
  });

  it('② 必须挂在共享渲染函数里（主重建链 + 增量链各一处调用）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    const calls = s.match(/renderDragonDeepFeatures\(L, getGroup, dragonFeatures, dragonVeins, xuePoints\);/g) ?? [];
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });

  it('③ 反证：已判定出龙格时不得画"未定"块', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('if (!dragonFeatures?.dragonPattern && Array.isArray(dragonVeins)');
  });
});
