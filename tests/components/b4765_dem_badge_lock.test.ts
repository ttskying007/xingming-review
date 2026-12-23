/**
 * B4765 —— 3D/2D 图面要有"合成/降级地形"徽标（合成山包看起来就是真山）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'src/components/panels/yin/YinMapView.tsx';

describe('B4765 地形来源徽标', () => {
  it('① 组件层：data-testid 存在，文案来自纯函数模块', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('data-testid="yin_dem_badge"');
    expect(s).toContain("from './yin_dem_badge'");
    expect(s).toContain('buildDemBadge(');
  });

  it('② 纯函数模块承载三态（细节见 b4765_dem_badge_fn_lock）', () => {
    const f = fs.readFileSync('src/components/panels/yin/yin_dem_badge.ts', 'utf8');
    expect(f).toContain('仅供演示');
    expect(f).toContain('DEM 降级：');
    expect(f).toContain('return null;');
  });

  it('③ 反证：正常 DEM 不显示徽标（组件按 null 早退）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('{demBadge && (');
  });
});
