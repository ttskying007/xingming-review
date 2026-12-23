/**
 * B5463 —— 阴宅 3D 标注 `!= null` 拦不住 NaN：砂手评分显示 (NaN)、水口砂距离 NaNm
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5463 阴宅 3D 标注', () => {
  it('① 砂手 score 与 水口砂 distM 均判 isFinite', () => {
    const src = fs.readFileSync('src/components/panels/yin/useCesiumScene.ts', 'utf8');
    expect(src).toContain('Number.isFinite(sNum)');
    expect(src).toContain('Number.isFinite(Number(it.distM))');
    expect(src).not.toContain('score != null ? `(${Math.round(score)})`');
  });
});
