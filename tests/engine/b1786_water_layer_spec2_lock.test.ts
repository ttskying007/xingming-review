/**
 * B1786 ②水系图层专项审计锁（B 方向）：
 * 渲染链：OSM 宽带 Tube（0x00bfff/0x0099ee，opacity 0.7，B1569 对齐规格②）
 * + DEM 提取兜底 Tube（accumulation 汇流半径加权）
 * + 顺流粒子（DEM 坡度定向，雨强倍率 B1195）
 * + 水口锥标+发光圆环+双口径标签（B1031/B1208/B1032）
 * + 渲染顺序 renderOrder=2（水系层，B1571 spec②）。
 * 诚实差距：OSM 出站依赖 TILE_OUTBOUND_PROXY_URL（未配时空态提示 b1231）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const ENG = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

describe('B1786 ②水系图层专项锁', () => {
  it('锁1 规格色带参数在位（#00bfff 主带 + #0099ee 泛光 + opacity 0.7）', () => {
    expect(ENG).toContain('water: 0x00bfff');
    expect(ENG).toContain('waterGlow: 0x0099ee');
    expect(ENG).toContain('opacity: 0.7');
  });

  it('锁2 TubeGeometry 宽带渲染（OSM + DEM 兜底双管线）+ renderOrder=2', () => {
    expect(ENG.match(/TubeGeometry/g)?.length).toBeGreaterThanOrEqual(2);
    expect(ENG).toContain("renderOrder = 2; // B1571：水系层（spec②）");
  });

  it('锁3 顺流粒子定向 + 雨强倍率 + 水口高亮全链在位', () => {
    expect(ENG).toContain('osm_water_flow');
    expect(ENG).toContain('rainScale');
    expect(ENG).toContain('water_gate_marker');
    expect(ENG).toContain('TorusGeometry'); // B1208 发光圆环
  });

  it('锁4 诚实标注：流向为 DEM 坡度推定（OSM 无流向属性）', () => {
    expect(ENG).toContain('OSM 矢量不含流向属性，方向为 DEM 坡度推定');
  });
});
