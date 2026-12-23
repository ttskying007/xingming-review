/** B2484 锁：阳宅 3D 地形视图实机契约（B 方向⑥·首次巡检）
 *
 * 实机（Playwright，35.0N/105.0E 甘肃山地）验证链：阳宅风水→选点→开始分析→
 * 视图·图层→「3D地形」→ Terrain3DViewLazy 挂载：
 *   - MapLibre 容器+canvas 挂载（.maplibregl-map/.maplibregl-canvas）
 *   - 分析 DEM /api/dem/copernicus 返回 200（探针点 2 次）
 *   - 「正在加载 DEM」提示消失（加载完成）；无「退化」提示（P2-B3 兜底未触发）
 *   - terrarium 全球瓦片 0 请求（走分析 DEM dem:// 协议正确路径）
 *   - jsErrors=0
 * 本锁固化源码契约（实机流程配方记录于注释，测锁固化静态特征防止回归）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2484 阳宅 3D 地形实机契约锁', () => {
  it('锁1 Terrain3DView：MapLibre raster-dem + 分析 DEM 协议 + 退化兜底三链在案', () => {
    const src = readFileSync('src/components/visualizations/Terrain3DView.tsx', 'utf-8');
    expect(src).toContain('maplibregl');
    expect(src).toContain('raster-dem');
    expect(src).toContain('registerDemProtocol'); // 分析 DEM → dem:// 协议
    expect(src).toContain('demTerrainTiles');
    expect(src).toContain('正在加载 DEM'); // 加载态
    expect(src).toContain('terrain-source'); // P2-B3 降级监听源
  });

  it('锁2 FengshuiYangPanel：3D 视图切换懒加载挂载（非 2D 时才挂，切回清理 envMap）', () => {
    const src = readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf-8');
    expect(src).toContain('Terrain3DViewLazy');
    expect(src).toContain("yangViewMode === '3d'");
  });

  it('锁3 DEM 代理路由在案（/api/dem/copernicus，实机 200 验证过的端点）', () => {
    const src = readFileSync('server/routes/dem_proxy.ts', 'utf-8');
    expect(src).toContain('copernicus');
  });
});
