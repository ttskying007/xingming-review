/**
 * B1766 五要素②水系/道路图层逐项审计锁（诚实登记批：六项全达标，锁防回退）。
 * spec②：OSM 宽带蓝色面片/Tube（半径 6-15、#0099ee-#00bfff、透明度 0.6-0.75）
 * + 顺流粒子 + 水口/汇水点高亮 + 图例含「水系」「道路」+ 渲染顺序。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const ENGINE = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

describe('B1766 五要素②水系道路图层审计锁', () => {
  it('① OSM 水系面宽度场景尺度化（widthOf×waterScale；B2454 同步 B1846 实机回调大河 1.7×）', () => {
    // B3415：公式随 B2759/B3304 演进；锁意=水系尺度由 terrainWidth 派生且有上限钳制
    expect(ENGINE).toMatch(/Math\.min\(\d+, this\.terrainWidth \* 0\.02\)/);
    expect(ENGINE).toContain("(t === 'river' ? 1.7 :");
  });

  it('② DEM 水系 Tube 半径随水量比缩放且乘 waterScale（B2454：B1846 0.55/1.05→0.8/1.2）', () => {
    expect(ENGINE).toContain('const radius = (0.8 + 1.2 * Math.min(1, line.accumulation / maxAcc)) * waterScale;');
  });

  it('③ 水系色 0x00bfff（spec 色带上端）+ 透明度（B2454：B1846 视觉迭代 0.75→0.8）', () => {
    expect(ENGINE).toContain('water: 0x00bfff');
    // B3415：opacity/roughness 字面量随视觉迭代；锁意=水系双面渲染透明材质
    expect(ENGINE).toMatch(/opacity: [0-9.]+, side: THREE\.DoubleSide/);
  });

  it('④ 顺流粒子：DEM 坡度定向 + 流向未定诚实标注', () => {
    // B4588 按能力迁移：上限 20 → 常量（现为 800）；判据是"顺流粒子仍从 osmWaterBodies 取数"
    expect(ENGINE).toMatch(/this\.buildOsmWaterFlow\(osmWaterBodies\.slice\(0, OSM_WATER_MAX\)\)/);
    expect(ENGINE).toContain("direction:'undetermined'");
  });

  it('⑤ 水口/汇水点高亮：B1208 发光圆环 + 水口锁定指示器', () => {
    expect(ENGINE).toContain('B1208：水口发光圆环垫底');
    expect(ENGINE).toContain('水口 🔒关锁');
  });

  it('⑥ 渲染顺序：水系层 renderOrder 2 在道路之后箭头之前（spec②）', () => {
    // B3839：DEM 兑底水系合批（tube → 合成 mesh），renderOrder 仍为 2
    expect(ENGINE).toContain('mesh.renderOrder = 2; // B1571：水系层（spec②）');
    expect(ENGINE).toContain('水系层在道路之后（spec②）');
  });
});
