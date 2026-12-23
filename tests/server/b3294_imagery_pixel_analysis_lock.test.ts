/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3294 锁：影像像素分析（天地图影像瓦片 → 服务端分类）
 *
 * 用户 2026-10-19：「天地图已经接进去了」——此前影像识别只走 GeoTIFF 波段指数
 *   （10m/px、64×64 降采样，窄河/单体建筑不可辨）。天地图影像瓦片 `img_w` 已在服务端
 *   瓦片代理链（18 级 ≈ 0.57m/px），本批新增**像素级识别**能力。
 * 实现：
 *   - `server/imagery_analysis.ts`（纯函数）：RGB→HSV 启发式分类（水/植被/建成裸地/其他）
 *     + 水体掩膜 + 岸线像元 + 瓦片拼贴 + 水缘距离方位 + 环带命中率；
 *   - `GET /api/imagery/analyze`：服务端取瓦片（复用 tile_proxy.getTile 缓存与天地图节流）
 *     → PNG/JPEG 解码 → 分类 → 结构化结果。
 * 红线：①影像出站全部服务端（红线 6）；②分类为**可见光启发式**（method=rgb_heuristic），
 *   置信低于 NDWI 波段指数，注记明示；③不臆造建筑单体识别（分类只到「建成/裸地」）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  rgbToHsv,
  classifyTilePixels,
  buildMosaic,
  waterEdgeFromMask,
  ringWaterRatiosFromMask,
  PIXEL_THRESHOLDS,
  detectBlobs,
  builtUpMask,
  vegetationMask,
  erodeMask,
  dilateMask,
  openMask,
  extractRoadSegments,
} from '../../server/imagery_analysis.ts';

/** 构造 w×h RGBA，像素由 fn(x,y) 决定 */
function makeRgba(w: number, h: number, fn: (x: number, y: number) => [number, number, number]) {
  const buf = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      const o = (y * w + x) * 4;
      buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; buf[o + 3] = 255;
    }
  }
  return buf;
}

describe('B3294 影像像素分析', () => {
  it('锁1：RGB→HSV 基础正确性（红/绿/蓝/灰）', () => {
    expect(rgbToHsv(255, 0, 0).h).toBeCloseTo(0, 1);
    expect(rgbToHsv(0, 255, 0).h).toBeCloseTo(120, 1);
    expect(rgbToHsv(0, 0, 255).h).toBeCloseTo(240, 1);
    const gray = rgbToHsv(128, 128, 128);
    expect(gray.s).toBeCloseTo(0, 3);
  });

  it('锁2：分类——水（蓝青）/植被（绿）/建成（灰）/无效（近黑近白）', () => {
    const rgba = makeRgba(4, 1, (x) => {
      if (x === 0) return [40, 90, 160];   // 水体（蓝，H≈213）
      if (x === 1) return [60, 140, 70];   // 植被（绿，H≈128）
      if (x === 2) return [150, 150, 150]; // 建成（灰，S≈0）
      return [250, 250, 250];              // 近白（无效）
    });
    const s = classifyTilePixels(rgba, 4, 1);
    expect(s.counts.water).toBe(1);
    expect(s.counts.vegetation).toBe(1);
    expect(s.counts.builtUp).toBe(1);
    expect(s.counts.other).toBe(1); // 近白归 other
    expect(s.method).toBe('rgb_heuristic');
    expect(s.note).toContain('置信低于 NDWI');
    expect(s.ratios.water).toBeCloseTo(0.25, 2);
  });

  it('锁3：水体掩膜与岸线像元（3×3 水块中心非岸线）', () => {
    const rgba = makeRgba(10, 10, (x, y) => {
      const inWater = x >= 4 && x <= 6 && y >= 4 && y <= 6;
      return inWater ? [30, 80, 150] : [110, 150, 90];
    });
    const s = classifyTilePixels(rgba, 10, 10);
    expect(s.counts.water).toBe(9);
    expect(s.shorelinePixels).toBe(8); // 中心像元四邻皆水
  });

  it('锁4：瓦片拼贴——2×2 尺寸与内容对齐；尺寸不一致返回 null', () => {
    const t = (v: number) => ({ rgba: makeRgba(2, 2, () => [v, v, v]), width: 2, height: 2 });
    const m = buildMosaic([t(10), t(20), t(30), t(40)], 2, 2);
    expect(m).not.toBeNull();
    expect(m!.width).toBe(4);
    expect(m!.height).toBe(4);
    // 左上角为第一块（值 10），右上为第二块（20）
    expect(m!.rgba[0]).toBe(10);
    expect(m!.rgba[(0 * 4 + 2) * 4]).toBe(20);
    // 尺寸不一致
    expect(buildMosaic([t(1), { rgba: makeRgba(3, 3, () => [0, 0, 0]), width: 3, height: 3 }], 2, 1)).toBeNull();
    expect(buildMosaic([t(1)], 2, 2)).toBeNull();
  });

  it('锁5：水缘距离/方位——北侧水像元 → 方位 0°；东侧 → 90°', () => {
    const w = 10, h = 10;
    const mask = new Uint8Array(w * h);
    mask[2 * w + 5] = 1; // (x=5,y=2) 在原点北侧
    // origin 取像元中心坐标（列 5 行 5 的中心 = 5.5, 5.5），避免半像元偏置
    const north = waterEdgeFromMask(mask, w, h, 1, { x: 5.5, y: 5.5 });
    // 像元中心距：|(2+0.5) - 5.5| = 3
    expect(north!.distanceM).toBe(3);
    expect(north!.bearingDeg).toBe(0);

    const mask2 = new Uint8Array(w * h);
    mask2[5 * w + 8] = 1; // 东侧
    const east = waterEdgeFromMask(mask2, w, h, 1, { x: 5.5, y: 5.5 });
    expect(east!.bearingDeg).toBe(90);

    expect(waterEdgeFromMask(new Uint8Array(w * h), w, h, 1, { x: 5.5, y: 5.5 })).toBeNull();
  });

  it('锁6：环带命中率——近环有水远环无水 → 递减序列', () => {
    const w = 64, h = 64;
    const mask = new Uint8Array(w * h);
    const cx = 32, cy = 32;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < 6) mask[y * w + x] = 1;
      }
    }
    const ratios = ringWaterRatiosFromMask(mask, w, h, { x: cx, y: cy }, 1, 24, 4, 24);
    expect(ratios.length).toBe(4);
    expect(ratios[0]).toBeGreaterThan(ratios[3]);
    expect(ratios[3]).toBe(0);
  });

  it('锁7：阈值集中常量（可校准）+ 服务端路由与前端接线锚', () => {
    expect(PIXEL_THRESHOLDS.waterHueMin).toBeGreaterThan(150);
    expect(PIXEL_THRESHOLDS.waterHueMax).toBeLessThan(280);
    const route = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(route).toContain('B3294：影像像素分析');
    expect(route).toContain("imageryRouter.get('/api/imagery/analyze'");
    expect(route).toContain("getTile('satellite', zoom, x, y)");
    expect(route).toContain('decodeImageToRgba');
    const srv = readFileSync(join(__dirname, '../../server.ts'), 'utf-8');
    expect(srv).toContain('app.use(imageryRouter)');
    // 红线 6：客户端不直连天地图
    const analysis = readFileSync(join(__dirname, '../../server/imagery_analysis.ts'), 'utf-8');
    expect(analysis).toContain("method: 'rgb_heuristic'");
    expect(analysis).not.toContain('tianditu.gov.cn');
  });

  it('锁8（B3295 实机修复回归）：像元尺度公式 + 方位 360 归零 + 环带越界计入分母', () => {
    // ① 像元尺度：156543.03392 * cos(lat) / 2^zoom（18 级 @39.9° ≈ 0.46m）
    const lat = 39.9087, zoom = 18;
    const n = 2 ** zoom;
    const px = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / n;
    expect(px).toBeGreaterThan(0.4);
    expect(px).toBeLessThan(0.5);
    const route = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(route).toContain('B3295 修复：原式误再除 256');
    expect(route).toContain('const pixelSizeM = (156543.03392 * Math.cos(latRad)) / n;');
    // ② 方位归零（359.6 → 360 的整数化陷阱）
    const mask = new Uint8Array(100);
    mask[5 * 10 + 5] = 1; // 正南（y 增大方向）
    const south = waterEdgeFromMask(mask, 10, 10, 1, { x: 5.5, y: 4.5 });
    expect(south!.bearingDeg).toBe(180);
    const northMask = new Uint8Array(100);
    northMask[4 * 10 + 5] = 1;
    const north = waterEdgeFromMask(northMask, 10, 10, 1, { x: 5.5, y: 5.5 });
    expect(north!.bearingDeg).toBe(0);
    expect(north!.bearingDeg).not.toBe(360);
    // ③ 环带越界计入分母（不再整环丢弃）
    const analysis = readFileSync(join(__dirname, '../../server/imagery_analysis.ts'), 'utf-8');
    expect(analysis).toContain('B3295：越界不再丢弃');
    // ④ 路由按拼贴覆盖自适应环带半径
    expect(route).toContain('B3295：环带半径自适应拼贴覆盖');
    expect(route).toContain('ringRadiusM');
    expect(route).toContain('coverageRadiusM');
  });

  it('锁9（B3296）：连通域检测——两个分离方块各成一块，噪点被过滤', () => {
    const w = 20, h = 10;
    const classes = new Uint8Array(w * h);
    // 方块A：3×3（x2-4, y2-4）= 9px
    for (let y = 2; y <= 4; y++) for (let x = 2; x <= 4; x++) classes[y * w + x] = 3;
    // 方块B：4×4（x10-13, y3-6）= 16px
    for (let y = 3; y <= 6; y++) for (let x = 10; x <= 13; x++) classes[y * w + x] = 3;
    // 噪点：单像元
    classes[0] = 3;
    const mask = builtUpMask(classes);
    expect(mask.reduce((a, b) => a + b, 0)).toBe(26); // 9+16+1
    // minArea=5 过滤掉噪点 → 2 块
    const d = detectBlobs(mask, w, h, 0.5, { minAreaPx: 5 });
    expect(d.totalBlobs).toBe(2);
    expect(d.blobs.length).toBe(2);
    expect(d.blobs[0].areaPx).toBe(16); // 按面积降序
    expect(d.blobs[1].areaPx).toBe(9);
    expect(d.blobs[0].sizeM).toBeCloseTo(2, 0); // sqrt(16)*0.5 = 2m
    expect(d.blobs[0].aspect).toBeCloseTo(1, 1);
    expect(d.method).toBe('connected_components_4conn');
    expect(d.note).toContain('不替代 OSM 建筑轮廓');
    // 植被掩膜分离
    expect(vegetationMask(classes).reduce((a, b) => a + b, 0)).toBe(0);
  });

  it('锁10（B3296）：路由透出 buildings/greenPatches + 面积换算与像元尺度一致', () => {
    const route = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(route).toContain('B3296：建筑/绿地块轮廓');
    expect(route).toContain('detectBlobs(builtUpMask(stats.classes)');
    expect(route).toContain('detectBlobs(vegetationMask(stats.classes)');
    expect(route).toContain('greenPatches');
  });

  it('锁11（B3301）：形态学运算——腐蚀缩小/膨胀放大/开运算移除窄噪点保留粗块', () => {
    const w = 9, h = 9;
    const m = new Uint8Array(w * h);
    // 3×3 实心块（中心）
    for (let y = 3; y <= 5; y++) for (let x = 3; x <= 5; x++) m[y * w + x] = 1;
    const e1 = erodeMask(m, w, h, 1);
    // 3×3 腐蚀 k=1 → 仅剩中心 1 像元
    expect(e1.reduce((a, b) => a + b, 0)).toBe(1);
    expect(e1[4 * w + 4]).toBe(1);
    const d1 = dilateMask(m, w, h, 1);
    // 3×3 膨胀 k=1 → 5×5 = 25
    expect(d1.reduce((a, b) => a + b, 0)).toBe(25);
    // 开运算：细线（宽 1）在 k=1 时被移除
    const line = new Uint8Array(w * h);
    for (let x = 1; x < 8; x++) line[4 * w + x] = 1;
    expect(openMask(line, w, h, 1).reduce((a, b) => a + b, 0)).toBe(0);
    // k=0 恒等
    expect(erodeMask(m, w, h, 0).reduce((a, b) => a + b, 0)).toBe(9);
  });

  it('锁12（B3301）：道路线状提取——横/纵窄条得正确主轴与方位；方形块被长宽比过滤', () => {
    const w = 60, h = 60, px = 1;
    const mask = new Uint8Array(w * h);
    // 横向道路：y=10，x=5..54（宽 3）
    for (let y = 9; y <= 11; y++) for (let x = 5; x <= 54; x++) mask[y * w + x] = 1;
    // 纵向道路：x=40，y=25..54（宽 3）
    for (let y = 25; y <= 54; y++) for (let x = 39; x <= 41; x++) mask[y * w + x] = 1;
    // 方形块（应被 aspect 过滤）
    for (let y = 45; y <= 52; y++) for (let x = 5; x <= 12; x++) mask[y * w + x] = 1;
    const r = extractRoadSegments(mask, w, h, px, { maxRoadHalfWidthM: 3, minAspect: 3, minAreaPx: 40 });
    expect(r.totalSegments).toBe(2); // 方形被过滤
    expect(r.method).toBe('morph_open_pca');
    expect(r.note).toContain('不等于道路中心线');
    expect(r.note).toContain('无向轴');
    // 方位口径：0=北、90=东（标准方位角）→ 横向（东西向）主轴 = 90°；纵向（南北向）= 0/180→0°
    const hz = r.segments.find(s => Math.abs(s.bearingDeg - 90) < 5); // 横向道路（东西向）
    const vt = r.segments.find(s => s.bearingDeg < 5 || s.bearingDeg > 175); // 纵向道路（南北向）
    expect(hz).toBeDefined();
    expect(vt).toBeDefined();
    expect(hz!.lengthM).toBeGreaterThan(40); // 横向 50px
    expect(vt!.lengthM).toBeGreaterThan(25); // 纵向 30px
    expect(hz!.widthM).toBeLessThanOrEqual(5);
    // 方位归一到 [0,180)
    for (const s2 of r.segments) {
      expect(s2.bearingDeg).toBeGreaterThanOrEqual(0);
      expect(s2.bearingDeg).toBeLessThan(180);
    }
  });

  it('锁13（B3301/B3698）：路由透出 roads（候选比/线段数/方法/note）', () => {
    const route = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(route).toContain('B3301：道路线状提取');
    expect(route).toContain('extractRoadSegments(gray, stats.width, stats.height, pixelSizeM');
    // B3698 起 roads 先算成常量再进 payload（为了给 roadsMs 计时），断言锁"能力"：仍只透出前 12 条
    expect(route).toMatch(/segments:\s*roadsExtracted\.segments\.slice\(0,\s*12\)/);
    expect(route).toContain('roads: roadsPayload');
  });
});
