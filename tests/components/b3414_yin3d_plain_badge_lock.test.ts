/**
 * B3414：阴宅 3D 侧消费平洋判据（2D/3D 一致性）
 *
 * 2D 结果面板早有「平洋龙法: 藕断丝连·中」行与「平洋兜底脉（低置信）」警示（B3383/B3385/B3388），
 * 但 3D 场景（YinTerrain3DScene / yin_terrain_3d_engine）**零消费** —— 同一份报告在 2D 能看到
 * 平洋判据，切到 3D 却什么都没有。本批补徽标，并锁住该一致性。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B3414 阴宅 3D 平洋徽标', () => {
  it('锁1：3D 场景消费 plainDragon / plainFallback', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain('plainDragonInfo');
    expect(s).toContain('mainVein?.plainFallback');
    expect(s).toContain('mainVein.plainDragon');
  });

  it('锁2：三种状态文案（兜底脉 / 路径过短 / 平洋龙法）齐备', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain('兜底脉（低置信）');
    expect(s).toContain('平洋判据不适用（路径过短）');
    expect(s).toContain('平洋龙法：');
    expect(s).toContain('insufficientSpan');
    expect(s).toContain('lowResCaveat');
  });

  it('锁3：诚实标注不可省（低置信/仅供参考 进 title）', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain('不作主龙判据');
    expect(s).toContain('DEM 分辨率 >60m');
  });
});
