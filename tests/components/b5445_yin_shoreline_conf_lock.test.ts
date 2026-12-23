/**
 * B5445 —— 卫星岸线形态 confidence 缺失时显示 NaN%
 *
 * 面板直接 `(satelliteShorelineShape.confidence * 100).toFixed(0)`；
 * 若形态对象存在但 confidence 缺失（旧/条件产出），纸上出现「置信 NaN%」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5445 岸线置信', () => {
  it('① 面板先判数值有限，缺失写「未定」', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain("Number.isFinite(Number(satelliteShorelineShape.confidence))");
    expect(src).toContain(": '未定'");
    expect(src).not.toContain('(satelliteShorelineShape.confidence * 100).toFixed(0)');
  });
});
