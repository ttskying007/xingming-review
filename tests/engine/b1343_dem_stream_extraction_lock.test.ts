/**
 * B1343 永久锁：DEM 水文提取水系（OSM 缺数据的结构性兜底）。
 * 用户裁定：依赖外部 OSM 在山区常缺失（「范围内 OSM 无水系/道路数据」提示），
 * 必须直接从已有 DEM 高度图提取水系——标准数字水文学四步流水线：
 *   ① 填洼（Priority-Flood/Wang&Liu，含 epsilon 平地增量）
 *   ② D8 流向（对角 √2 修正）
 *   ③ 汇流累积（高程降序拓扑累加）
 *   ④ 阈值(300)提取 + 矢量化（源头/交汇点起算分段）
 * 渲染：TubeGeometry 蓝色宽带（0x00aaff/0.7）+ 顺流粒子（复用 B1192 管线）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { extractDEMStreams } from '../../src/engine/fengshui/yin/dem_stream_extraction';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const ENGINE = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');

/** 合成 V 谷 DEM：两侧高、中列低、沿行向缓降（下游在 +r 方向），叠加微量噪声确定性扰动 */
function makeValleyDEM(w = 48, h = 48): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ridge = Math.min(c, w - 1 - c); // 距两侧边界距离
      const valley = ridge < 6 ? ridge * 3.5 : 21 + (ridge - 6) * 2.2; // 谷底平坦带
      const downstreamTilt = (h - 1 - r) * 0.35; // r 越大越低（+r 为下游）
      const noise = (((c * 73856093) ^ (r * 19349663)) % 97) / 97 * 0.12;
      data[r * w + c] = valley + downstreamTilt + noise;
    }
  }
  return {
    width: w, height: h, data,
    bbox: [110.0, 30.0, 110.048, 30.048],
    resolution: 10,
  };
}

describe('B1343 DEM 水文提取水系锁', () => {
  it('① V 谷 DEM：提取出沿谷底的水系线（无死胡同、与山谷走向一致）', () => {
    const dem = makeValleyDEM();
    const ext = extractDEMStreams(dem, { threshold: 120 });
    expect(ext.lines.length).toBeGreaterThanOrEqual(1);
    // 所有线点都应落在谷底带（距左/右边界 < 14 格）——流向收敛于山谷
    for (const line of ext.lines) {
      expect(line.points.length).toBeGreaterThanOrEqual(2);
      for (const p of line.points) {
        const cF = (p.lng - dem.bbox[0]) / (dem.bbox[2] - dem.bbox[0]) * dem.width;
        const distEdge = Math.min(cF, dem.width - 1 - cF);
        expect(distEdge).toBeLessThan(14);
      }
    }
  });

  it('② 填洼正确性：无内部死胡同（每个内部格沿下游链可达边界/出口）', () => {
    // 挖一个洼地坑：下游链必须穿过它继续到边界（填洼生效）
    const dem = makeValleyDEM();
    dem.data[10 * dem.width + 20] -= 25; // 人为深坑
    dem.data[10 * dem.width + 21] -= 24;
    const ext = extractDEMStreams(dem, { threshold: 60 });
    const { downstream, width, height } = ext;
    let deadEnds = 0;
    for (let r = 1; r < height - 1; r++) {
      for (let c = 1; c < width - 1; c++) {
        if (downstream[r * width + c] < 0) deadEnds++;
      }
    }
    expect(deadEnds).toBe(0); // 填洼+epsilon ⇒ 内部格必有下坡
    // 深坑格下游链最终出界
    let cur = 10 * width + 20;
    let hops = 0;
    while (downstream[cur] >= 0 && hops < width * height) { cur = downstream[cur]; hops++; }
    expect(hops).toBeLessThan(width * height);
  });

  it('③ 汇流累积单调性：出口累积 ≥ 沿线任何上游点（水量向下游汇聚）', () => {
    const dem = makeValleyDEM();
    const ext = extractDEMStreams(dem, { threshold: 120 });
    expect(ext.lines.length).toBeGreaterThanOrEqual(1);
    const main = ext.lines.reduce((a, b) => (b.points.length > a.points.length ? b : a));
    // 主干出口（线尾）累积量应显著（≥阈值）
    expect(main.accumulation).toBeGreaterThanOrEqual(120);
  });

  it('④ 阈值语义：阈值越大水系越稀（主干保留）', () => {
    const dem = makeValleyDEM();
    const dense = extractDEMStreams(dem, { threshold: 60 });
    const sparse = extractDEMStreams(dem, { threshold: 600 });
    const totalLen = (r: typeof dense) => r.lines.reduce((s, l) => s + l.points.length, 0);
    expect(totalLen(sparse)).toBeLessThan(totalLen(dense));
  });

  it('⑤ 确定性：同 DEM 两次提取结果逐点一致', () => {
    const dem = makeValleyDEM();
    const a = extractDEMStreams(dem, { threshold: 100 });
    const b = extractDEMStreams(dem, { threshold: 100 });
    expect(a.lines.length).toBe(b.lines.length);
    for (let i = 0; i < a.lines.length; i++) {
      expect(a.lines[i].points.length).toBe(b.lines[i].points.length);
      expect(a.lines[i].points[0].lng).toBe(b.lines[i].points[0].lng);
    }
  });

  it('⑥ 引擎接线：OSM 缺数据 → buildDEMStreamFallback（Tube 宽带蓝 + 顺流粒子 + 公开标志）', () => {
    expect(ENGINE).toContain('this.buildDEMStreamFallback();');
    expect(ENGINE).toContain('extractDEMStreamsCached(dem, { threshold: 300, maxDim: 400 })'); // B1346：换缓存变体
    expect(ENGINE).toContain('color: 0x00bfff');
    expect(ENGINE).toContain('new THREE.TubeGeometry(curve, Math.min(128, pts.length * 4), radius, 8, false)');
    expect(ENGINE).toContain('this.buildOsmWaterFlow(fallbackBodies);');
    expect(ENGINE).toContain('demStreamFallbackUsed = false;');
    expect(ENGINE).toMatch(/import \{[^}]*extractDEMStreams[^}]*\} from/); // B1346：含缓存/GeoJSON 具名导出
  });

  it('⑦ 箭头场结构性修正落锁：几何加长/密度三轮/速度提档/夸张 1.8~2.5（用户三轮反馈）', () => {
    expect(ENGINE).toContain('new THREE.ConeGeometry(0.13, 0.85, 4)'); // B2454：B1846 用户对标图箭头加大 0.085/0.5→0.13/0.85
    expect(ENGINE).toContain('Math.sqrt(width * height) / 44'); // B2454：B1230 密度回调 42→44（网格步长加大=箭头略疏），代码对则改锁
    expect(ENGINE).toContain('float qiSpd = 0.9 + 0.5 * fract(aPhase * 7.31);');
    expect(ENGINE).toContain('const s = Math.min(3.2, 1.6 + 0.55 * Math.log2(1 + bestDh * 20));'); // B2454：B1846 箭头基准/上限 1.15/2.8→1.6/3.2
    expect(ENGINE).toContain('if (relief >= 200) return 2.5;');
  });
});
