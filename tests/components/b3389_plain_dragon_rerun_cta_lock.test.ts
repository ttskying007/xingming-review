/**
 * B3389：平洋判据「低分 DEM → 一键高精度复评」CTA 锁
 *
 * 背景：B3388 让面板可见「平洋龙法: 失踪迹·凶（低分DEM·仅供参考）」，
 * 但用户没有可执行出口——190m 有效分辨率下平洋微起伏本不可辨。
 * 处置：`onRerunWithRange` 此前是**声明未接线**的死 prop（FengshuiYinPanel 未传），
 * 本批接线并在 lowResCaveat 时渲染「↑ 30m 精度复评」按钮（半宽 2.5km ≈ 20-30m 有效分辨率）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B3389 平洋高精度复评 CTA', () => {
  it('锁1：面板侧接线（onRerunWithRange 不再是死 prop）', () => {
    const panel = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain('onRerunWithRange={(km) => { setSearchRadiusKm(km); void startAnalysis(km); }}');
  });

  it('锁2：仅 lowResCaveat 时出现，且点击传 2.5km 半宽', () => {
    const res = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(res).toContain('mainVein.plainDragon?.lowResCaveat && onRerunWithRange');
    expect(res).toContain('onClick={() => onRerunWithRange(2.5)}');
    expect(res).toContain('30m 精度复评');
  });

  it('锁3：提示文案说明机理（2.5km 半宽 ≈ 20-30m），不是只喊口号', () => {
    const res = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(res).toMatch(/2\.5km[^\n]{0,40}20-30m/);
  });
});
