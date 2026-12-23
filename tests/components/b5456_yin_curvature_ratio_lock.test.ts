/**
 * B5456 —— 坡面凸/凹/直比例缺失显示 NaN%
 *
 * curvatureStatsData 对象存在但某个 ratio 缺失时，`undefined*100` → NaN%。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5456 坡面比例守卫', () => {
  it('① 三个比例都判 isFinite，缺失写 —', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    for (const k of ['convexRatio', 'concaveRatio', 'straightRatio']) {
      expect(src).toContain(`Number.isFinite(Number(curvatureStatsData.${k}))`);
    }
    expect(src).not.toContain('Math.round(curvatureStatsData.convexRatio * 100)');
  });
});
