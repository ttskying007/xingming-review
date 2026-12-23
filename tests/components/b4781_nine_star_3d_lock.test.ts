/**
 * B4781 —— 九星水法扇形 / 黄泉方位上 3D 视图（MapLibre）。
 *
 * 现场：`Terrain3DView` 里 `nineStarData` / `huangQuan` 两个 prop **只声明不解构使用**（死 prop），
 * 而 2D 侧早已画出（B4771 / B4733）⇒ 用户切 3D 后"九星/黄泉就没了"。
 *
 * 判据三层：① 纯函数（角度约定、顶点数、半径、闭合）② 颜色与 2D/图例同值
 * ③ 接线（两个 prop 真的被消费 + 图层显隐并入「黄泉九星」组）。
 */
import { describe, it, expect } from 'vitest';
import { offsetLatLng, sectorPolygon, nineStarColor } from '../../src/components/visualizations/terrain_map/nine_star_sector';

const LAT = 34.38;
const LNG = 109.25;
const M_PER_DEG_LAT = 111000;

describe('B4781 九星扇形几何（3D 复用）', () => {
  it('① offsetLatLng：0° = 正北（+纬度），90° = 正东（+经度）', () => {
    const north = offsetLatLng([LAT, LNG], 0, 1000);
    expect(north[0]).toBeGreaterThan(LAT);
    expect(Math.abs(north[1] - LNG)).toBeLessThan(1e-9);
    expect((north[0] - LAT) * M_PER_DEG_LAT).toBeCloseTo(1000, 0);

    const east = offsetLatLng([LAT, LNG], 90, 1000);
    expect(east[1]).toBeGreaterThan(LNG);
    expect(Math.abs(east[0] - LAT)).toBeLessThan(1e-9);
    // 经度距离要按 cos(lat) 放大（否则高纬会短一截）
    const expectedDeg = 1000 / (M_PER_DEG_LAT * Math.cos((LAT * Math.PI) / 180));
    expect(east[1] - LNG).toBeCloseTo(expectedDeg, 6);
  });

  it('② sectorPolygon：含圆心 + 弧上 n+1 点 + 闭合；半径与半宽正确', () => {
    const ring = sectorPolygon([LAT, LNG], 30, 22.5, 500, 6);
    expect(ring).toHaveLength(9);                  // 1 + 7 + 1
    expect(ring[0]).toEqual([LAT, LNG]);
    expect(ring[ring.length - 1]).toEqual([LAT, LNG]);
    // 弧上每点距圆心 ≈ 500m
    for (const p of ring.slice(1, -1)) {
      const dLat = (p[0] - LAT) * M_PER_DEG_LAT;
      const dLng = (p[1] - LNG) * M_PER_DEG_LAT * Math.cos((LAT * Math.PI) / 180);
      expect(Math.hypot(dLat, dLng)).toBeCloseTo(500, -1);
    }
    // 中间那一点应在中心方位（30°）上：东偏北
    const mid = ring[1 + 3];
    expect(mid[0]).toBeGreaterThan(LAT);
    expect(mid[1]).toBeGreaterThan(LNG);
    // 扇形跨度 = 2×半宽 = 45°：首末弧点方位差约 45°
    const bearing = (p: number[]) => {
      const dLat = (p[0] - LAT) * M_PER_DEG_LAT;
      const dLng = (p[1] - LNG) * M_PER_DEG_LAT * Math.cos((LAT * Math.PI) / 180);
      return (Math.atan2(dLng, dLat) * 180) / Math.PI;
    };
    expect(Math.abs(bearing(ring[1]) - (30 - 22.5))).toBeLessThan(0.5);
    expect(Math.abs(bearing(ring[ring.length - 2]) - (30 + 22.5))).toBeLessThan(0.5);
  });

  it('③ 反证：steps 退化（0/负数）不得产生空多边形', () => {
    for (const n of [0, -3]) {
      const ring = sectorPolygon([LAT, LNG], 0, 22.5, 100, n);
      expect(ring.length).toBeGreaterThanOrEqual(4);   // 至少一个三角形
      expect(ring[0]).toEqual([LAT, LNG]);
    }
  });

  it('④ 颜色与 2D/图例同值（吉 #22c55e / 凶 #ef4444 / 其它灰）', () => {
    expect(nineStarColor('auspicious')).toBe('#22c55e');
    expect(nineStarColor('inauspicious')).toBe('#ef4444');
    expect(nineStarColor('neutral')).toBe('#94a3b8');
    expect(nineStarColor('whatever')).toBe('#94a3b8');
  });

  it('⑤ 接线：Terrain3DView 真的消费两个 prop，并并入「黄泉九星」组开关', () => {
    /**
     * B5099b —— **断言不许假设换行符**（B4877 已踩过三次：CRLF 假红）。
     * 本文件在工作区是 LF、`git checkout` 之后是 CRLF（`core.autocrlf=true`），
     * 而下面的判据含多行片段（`map.addLayer({
        id: …`）⇒ 必须先归一化。
     */
    // 换行符不写字面量（heredoc 会吃掉转义）⇒ String.fromCharCode
    const CRLF = String.fromCharCode(13, 10);
    const LF = String.fromCharCode(10);
    const s = (require('node:fs').readFileSync('src/components/visualizations/Terrain3DView.tsx', 'utf8') as string)
      .split(CRLF).join(LF);
    expect(s).toContain("import { sectorPolygon, nineStarColor, offsetLatLng } from './terrain_map/nine_star_sector'");
    // 两个死 prop 现在必须出现在 effect 里（不再只有 declare/destructure 两处）
    expect(s).toContain('if (Array.isArray(nineStarData) && nineStarData.length > 0)');
    expect(s).toContain('if (huangQuan && typeof huangQuan.angle === \'number\')');
    expect(s).toContain("map.addLayer({\n        id: sectorLayer, type: 'fill', source: sectorSource,");
    expect(s).toContain("id: hqLayer, type: 'line', source: hqSource,");
    // 图层显隐：与 2D 同组
    expect(s).toContain("'黄泉九星': ['ninestar-sectors-layer', 'ninestar-labels-layer', 'huangquan-layer']");
    // 自证面：图层 id 必须能读到（B4111「打印了 ≠ 存下来了」）
    expect(s).toContain('__yin3dViewDebug');
    expect(s).toContain('/ninestar|huangquan/');
    // 反证：扇形半径/半宽必须与 2D 同值（520m / 22.5°）
    expect(s).toContain('sectorPolygon(center, Number(ns.angle) || 0, 22.5, 520, 6)');
  });

  it('⑥ 探针的诚实边界：样式未就绪 ⇒ exit 3（不适用），不伪装成失败/通过', () => {
    const p = require('node:fs').readFileSync('scripts/probe_b4781_yin3d_ninestar_layer.mjs', 'utf8') as string;
    // 三种 NA：无报告 / 无 3D 按钮 / 样式未就绪（mapLoaded=false 或 stage=enter）
    expect(p).toContain("PROBE SKIP: 无报告");
    expect(p).toContain("PROBE SKIP: 无 3D 按钮");
    expect(p).toContain("if (dbg.mapLoaded === false)");
    expect(p).toContain("if (dbg.stage === 'enter')");
    expect(p).toContain('process.exit(3)');
    // 等 25s 而不是 8s（Terrain3DView 有 15s 初始化兜底，等太短会把慢读成"没接上"）
    expect(p).toContain('await page.waitForTimeout(25000)');
    // 正例判据：图层 id 必须读到
    expect(p).toContain("layers.includes('ninestar-sectors-layer')");
    expect(p).toContain("layers.includes('ninestar-labels-layer')");
  });
});
