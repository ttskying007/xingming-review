/**
 * 户型识别形态学纯函数测试（板块4：户型识别优化）
 *
 * 覆盖 floorplan_morphology.ts 的纯函数：
 *  - otsuThreshold：双峰灰度直方图求分割阈值
 *  - binarize：阈值二值化
 *  - dilate/erode/morphologyClose：形态学连接断墙
 *  - mergeCollinearWalls：共线墙段合并（角度差<5° 且间距<墙厚）
 *  - filterIsolatedWalls：剔除孤立短墙
 *  - filterSmallRooms：过滤面积过小/走廊误判
 *  - stepConfidence：分步置信度加权聚合
 */

import { describe, it, expect } from 'vitest';
import {
  otsuThreshold,
  binarize,
  dilate,
  erode,
  morphologyClose,
  mergeCollinearWalls,
  filterIsolatedWalls,
  filterSmallRooms,
  stepConfidence,
  extractEdgeRuns,
  resolveRecognitionThresholds,
  findWallGaps,
  sealWallGaps,
  type WallGap,
  type WallSeg,
  type RoomBox,
} from '../../src/engine/fengshui/yang/floorplan_morphology';

function wall(x1: number, y1: number, x2: number, y2: number, thickness = 8, confidence = 0.8): WallSeg {
  return { x1, y1, x2, y2, thickness, confidence };
}

describe('otsuThreshold', () => {
  it('空输入回退 128', () => {
    expect(otsuThreshold(new Uint8Array(0))).toBe(128);
  });

  it('双峰分布阈值落在两峰之间', () => {
    // 一半像素为 30，一半为 220 → 阈值应介于两者之间
    const gray = new Uint8Array(200);
    for (let i = 0; i < 100; i++) gray[i] = 30;
    for (let i = 100; i < 200; i++) gray[i] = 220;
    const t = otsuThreshold(gray);
    expect(t).toBeGreaterThan(30);
    expect(t).toBeLessThan(220);
  });

  it('单一灰度值不越界', () => {
    const gray = new Uint8Array(50).fill(100);
    const t = otsuThreshold(gray);
    expect(t).toBeGreaterThanOrEqual(0);
    expect(t).toBeLessThanOrEqual(255);
  });
});

describe('binarize', () => {
  it('按阈值分为 0/255', () => {
    const out = binarize([10, 128, 200], 128);
    expect(Array.from(out)).toEqual([0, 255, 255]);
  });
});

describe('形态学 dilate/erode/morphologyClose', () => {
  // 3x3 网格中心一点前景
  const w = 5, h = 5;
  function centerDot(): Uint8Array {
    const g = new Uint8Array(w * h);
    g[2 * w + 2] = 255;
    return g;
  }

  it('dilate 扩张前景像素', () => {
    const d = dilate(centerDot(), w, h);
    const count = d.reduce((s, v) => s + (v === 255 ? 1 : 0), 0);
    expect(count).toBe(9); // 3x3 邻域全被点亮
  });

  it('erode 收缩孤立点为空', () => {
    const e = erode(centerDot(), w, h);
    const count = e.reduce((s, v) => s + (v === 255 ? 1 : 0), 0);
    expect(count).toBe(0);
  });

  it('morphologyClose 连接断裂缺口', () => {
    // 一行两段中间断一格：x=1 和 x=3 前景，x=2 缺
    const g = new Uint8Array(w * h);
    g[2 * w + 1] = 255;
    g[2 * w + 3] = 255;
    const closed = morphologyClose(g, w, h, 1);
    // 闭运算后中间缺口 x=2 应被填补
    expect(closed[2 * w + 2]).toBe(255);
  });
});

describe('mergeCollinearWalls', () => {
  it('合并共线且相邻的两段墙', () => {
    const walls = [wall(0, 0, 50, 0), wall(52, 0, 100, 0)];
    const merged = mergeCollinearWalls(walls, 5, 8);
    expect(merged.length).toBe(1);
    // 合并后应覆盖 0..100
    const m = merged[0];
    const minX = Math.min(m.x1, m.x2);
    const maxX = Math.max(m.x1, m.x2);
    expect(minX).toBeLessThanOrEqual(1);
    expect(maxX).toBeGreaterThanOrEqual(99);
  });

  it('角度差过大不合并', () => {
    const walls = [wall(0, 0, 50, 0), wall(52, 0, 52, 50)];
    const merged = mergeCollinearWalls(walls, 5, 8);
    expect(merged.length).toBe(2);
  });

  it('间距过大不合并', () => {
    const walls = [wall(0, 0, 50, 0), wall(200, 0, 250, 0)];
    const merged = mergeCollinearWalls(walls, 5, 8);
    expect(merged.length).toBe(2);
  });
});

describe('filterIsolatedWalls', () => {
  it('剔除孤立短墙，保留长墙与相连短墙', () => {
    const longWall = wall(0, 0, 200, 0);          // 长墙保留
    const connected = wall(0, 0, 0, 20);          // 与长墙共端点的短墙保留
    const isolated = wall(500, 500, 510, 505);    // 孤立短墙剔除
    const out = filterIsolatedWalls([longWall, connected, isolated], 30, 12);
    expect(out).toContain(longWall);
    expect(out).toContain(connected);
    expect(out).not.toContain(isolated);
  });
});

describe('filterSmallRooms', () => {
  const room = (x: number, y: number, width: number, height: number): RoomBox => ({ x, y, width, height });

  it('剔除面积过小房间', () => {
    const rooms = [room(0, 0, 100, 100), room(0, 0, 10, 10)];
    const out = filterSmallRooms(rooms, 500, 6);
    expect(out.length).toBe(1);
    expect(out[0].width).toBe(100);
  });

  it('剔除狭长走廊误判', () => {
    // 20x40 面积800，比值仅2 → 保留；8x120 面积960 比值15 → 走廊剔除(area<2*minArea)
    const rooms = [room(0, 0, 20, 40), room(0, 0, 8, 120)];
    const out = filterSmallRooms(rooms, 500, 6);
    expect(out.length).toBe(1);
    expect(out[0].width).toBe(20);
  });
});

describe('stepConfidence', () => {
  it('加权聚合并夹到 0-1', () => {
    const c = stepConfidence([
      { value: 1, weight: 1 },
      { value: 0, weight: 1 },
    ]);
    expect(c).toBeCloseTo(0.5, 5);
  });

  it('零权重回退 0', () => {
    expect(stepConfidence([])).toBe(0);
  });

  it('单步满值返回 1', () => {
    expect(stepConfidence([{ value: 1, weight: 0.3 }])).toBe(1);
  });

  it('单步零值返回 0', () => {
    expect(stepConfidence([{ value: 0, weight: 0.3 }])).toBe(0);
  });

  it('超范围值夹到 0-1', () => {
    const c = stepConfidence([
      { value: 2, weight: 1 },
      { value: -1, weight: 1 },
    ]);
    expect(c).toBeCloseTo(0.5, 5);
  });

  it('四步加权（R2-4 置信度模型）', () => {
    const c = stepConfidence([
      { value: 0.8, weight: 0.3 }, // 墙体提取
      { value: 0.6, weight: 0.2 }, // 墙体置信
      { value: 0.5, weight: 0.3 }, // 房间分割
      { value: 0.4, weight: 0.2 }, // 门窗识别
    ]);
    // 0.8*0.3 + 0.6*0.2 + 0.5*0.3 + 0.4*0.2 = 0.24+0.12+0.15+0.08 = 0.59
    expect(c).toBeCloseTo(0.59, 2);
  });
});

describe('R2-4: extractEdgeRuns (PPHT 核心逻辑)', () => {
  it('全命中返回 1 段 coverage=1', () => {
    const hits = new Array(50).fill(true);
    const runs = extractEdgeRuns(hits, 3, 10);
    expect(runs.length).toBe(1);
    expect(runs[0].start).toBe(0);
    expect(runs[0].end).toBe(49);
    expect(runs[0].coverage).toBeCloseTo(1, 5);
  });

  it('全未命中返回 0 段', () => {
    const hits = new Array(50).fill(false);
    const runs = extractEdgeRuns(hits, 3, 10);
    expect(runs.length).toBe(0);
  });

  it('小间隔（≤gapTolerance）合并为 1 段', () => {
    // 0-19 全命中，20-22 未命中（3≤gapTolerance=3），23-49 全命中
    const hits = new Array(50).fill(true);
    hits[20] = false; hits[21] = false; hits[22] = false;
    const runs = extractEdgeRuns(hits, 3, 10);
    // gap=3 ≤ gapTolerance=3 → 不应断开 → 1 段
    // 注意：gap=3 意味着 gapCount 达到 3 时不断开，只有 >3 才断
    // 但实际实现中 gapCount > gapTolerance 才断，所以 gap=3 不断
    expect(runs.length).toBe(1);
    expect(runs[0].coverage).toBeGreaterThan(0.9);
  });

  it('大间隔（>gapTolerance）分割为 2 段', () => {
    // 0-19 全命中，20-24 未命中（5>gapTolerance=3），25-49 全命中
    const hits = new Array(50).fill(true);
    for (let i = 20; i <= 24; i++) hits[i] = false;
    const runs = extractEdgeRuns(hits, 3, 10);
    expect(runs.length).toBe(2);
    expect(runs[0].start).toBe(0);
    expect(runs[0].end).toBe(19);
    expect(runs[1].start).toBe(25);
    expect(runs[1].end).toBe(49);
  });

  it('短段（<minLength）丢弃', () => {
    // 5 个命中后大间隔 → 段长 5 < minLength=10 → 丢弃
    const hits = new Array(50).fill(false);
    for (let i = 0; i < 5; i++) hits[i] = true;
    const runs = extractEdgeRuns(hits, 3, 10);
    expect(runs.length).toBe(0);
  });

  it('末尾 run 正确提取', () => {
    // 0-19 全命中，20-29 未命中（大间隔），30-49 全命中（末尾 run）
    const hits = new Array(50).fill(true);
    for (let i = 20; i <= 29; i++) hits[i] = false;
    const runs = extractEdgeRuns(hits, 3, 10);
    expect(runs.length).toBe(2);
    expect(runs[1].start).toBe(30);
    expect(runs[1].end).toBe(49);
  });

  it('覆盖率计算正确（部分命中）', () => {
    // 20 个元素，10 命中 10 未命中交替
    // 末尾为 false → gapCount=1 裁剪 runEnd=18 → 段长 19，coverage=10/19
    const hits: boolean[] = [];
    for (let i = 0; i < 20; i++) hits.push(i % 2 === 0);
    const runs = extractEdgeRuns(hits, 1, 5);
    // 交替命中未命中，gap=1 ≤ gapTolerance=1 → 不断
    expect(runs.length).toBe(1);
    // coverage = 10命中 / 19段长 ≈ 0.526
    expect(runs[0].coverage).toBeGreaterThan(0.5);
    expect(runs[0].coverage).toBeLessThan(0.55);
  });

  it('空数组返回 0 段', () => {
    expect(extractEdgeRuns([], 3, 10).length).toBe(0);
  });

  it('多个分段提取', () => {
    // 0-9 命中, 10-19 未, 20-29 命中, 30-39 未, 40-49 命中
    const hits = new Array(50).fill(false);
    for (let i = 0; i < 10; i++) hits[i] = true;
    for (let i = 20; i < 30; i++) hits[i] = true;
    for (let i = 40; i < 50; i++) hits[i] = true;
    const runs = extractEdgeRuns(hits, 3, 5);
    expect(runs.length).toBe(3);
    expect(runs[0].start).toBe(0);
    expect(runs[1].start).toBe(20);
    expect(runs[2].start).toBe(40);
  });
});

describe('R2-4: filterSmallRooms 比例尺折算场景', () => {
  const room = (x: number, y: number, width: number, height: number): RoomBox => ({ x, y, width, height });

  it('低分辨率（50px/m）minArea=5000 → 中等房间保留', () => {
    // resolution=50 → minArea = max(500, 2*50*50) = max(500,5000) = 5000
    const minArea = Math.max(500, Math.round(2 * 50 * 50));
    expect(minArea).toBe(5000);
    // 30x30=900 < 5000 → 过滤
    // 80x80=6400 > 5000 → 保留
    const rooms = [room(0, 0, 30, 30), room(0, 0, 80, 80)];
    const out = filterSmallRooms(rooms, minArea, 6);
    expect(out.length).toBe(1);
    expect(out[0].width).toBe(80);
  });

  it('高分辨率（100px/m）minArea=20000 → 小房间被过滤', () => {
    // resolution=100 → minArea = max(500, 2*100*100) = 20000
    const minArea = Math.max(500, Math.round(2 * 100 * 100));
    expect(minArea).toBe(20000);
    // 30x30=900 < 20000 → 过滤
    // 200x120=24000 > 20000 → 保留
    const rooms = [room(0, 0, 30, 30), room(0, 0, 200, 120)];
    const out = filterSmallRooms(rooms, minArea, 6);
    expect(out.length).toBe(1);
    expect(out[0].width).toBe(200);
  });

  it('超高分辨率（200px/m）minArea=80000 → 仅大房间保留', () => {
    // resolution=200 → minArea = max(500, 2*200*200) = 80000
    const minArea = Math.max(500, Math.round(2 * 200 * 200));
    expect(minArea).toBe(80000);
    const rooms = [
      room(0, 0, 100, 100),   // 10000 < 80000 → 过滤
      room(0, 0, 300, 300),  // 90000 > 80000 → 保留
    ];
    const out = filterSmallRooms(rooms, minArea, 6);
    expect(out.length).toBe(1);
    expect(out[0].width).toBe(300);
  });
});

describe('阈值决策回归保护（修复：识别置信度 10% 问题）', () => {
  it('高边缘像素数下 Hough 阈值不放大（回归保护）', () => {
    // 2000px 级图纸边缘像素 30 万：旧逻辑 0.15×300000=45000 → 直线全灭
    const t = resolveRecognitionThresholds({}, 300000);
    expect(t.houghThreshold).toBe(80);
  });

  it('显式参数优先于默认值', () => {
    const t = resolveRecognitionThresholds({ cannyLow: 40, cannyHigh: 120, houghThreshold: 100 }, 5000);
    expect(t).toEqual({ cannyLow: 40, cannyHigh: 120, houghThreshold: 100 });
  });

  it('Canny 默认不随 Otsu 上漂', () => {
    const t = resolveRecognitionThresholds({}, 0);
    expect(t.cannyLow).toBe(50);
    expect(t.cannyHigh).toBe(150);
  });

  it('undefined opts 与空对象等价', () => {
    const t = resolveRecognitionThresholds(undefined, 0);
    expect(t.houghThreshold).toBe(80);
  });
});

describe('墙段缺口检测与封堵（门洞闭合，修复 1 区域问题）', () => {
  it('检出共线端点缺口为门洞', () => {
    // 水平墙断开 80px：(0,10)-(50,10) 与 (130,10)-(200,10)
    const walls = [wall(0, 10, 50, 10), wall(130, 10, 200, 10)];
    const gaps = findWallGaps(walls, 30, 160);
    expect(gaps.length).toBe(1);
    expect(gaps[0].width).toBeCloseTo(80, 0);
    expect(gaps[0].direction).toBe('horizontal');
    expect(Math.abs(gaps[0].x - 90)).toBeLessThanOrEqual(1);
    expect(Math.abs(gaps[0].y - 10)).toBeLessThanOrEqual(1);
  });

  it('垂直缺口方向判定为 vertical', () => {
    const walls = [wall(10, 0, 10, 50), wall(10, 130, 10, 200)];
    const gaps = findWallGaps(walls, 30, 160);
    expect(gaps.length).toBe(1);
    expect(gaps[0].direction).toBe('vertical');
    expect(gaps[0].width).toBeCloseTo(80, 0);
  });

  it('非共线端点不误检（L 形拐角）', () => {
    // 一横一竖，拐角端点距离 0 → 不在 [30,160]；即使拉开也因方向垂直不检
    const walls = [wall(0, 0, 100, 0), wall(100, 80, 100, 200)];
    expect(findWallGaps(walls, 30, 160).length).toBe(0);
  });

  it('距离过小/过大不检', () => {
    const close = [wall(0, 0, 50, 0), wall(60, 0, 120, 0)];   // 10px 缺口
    const far = [wall(0, 0, 50, 0), wall(300, 0, 400, 0)];    // 250px 缺口
    expect(findWallGaps(close, 30, 160).length).toBe(0);
    expect(findWallGaps(far, 30, 160).length).toBe(0);
  });

  it('同一墙段两断口：跨断口端点对不重复计（最近端点对优先）', () => {
    // 三段共线：a(0-40) b(100-140) c(200-240)：a-b 缺口 60，b-c 缺口 60，a-c 缺口 160
    const walls = [wall(0, 5, 40, 5), wall(100, 5, 140, 5), wall(200, 5, 240, 5)];
    const gaps = findWallGaps(walls, 30, 160);
    // a-b 与 b-c 各 1 处（最近端点对）；a-c 距离 160 恰在边界也可能出现，但按对去重
    expect(gaps.length).toBeGreaterThanOrEqual(2);
    const widths = gaps.map(g => Math.round(g.width)).sort((x, y) => x - y);
    expect(widths[0]).toBe(60);
    expect(widths[1]).toBe(60);
  });

  it('封堵后区域不再连通（floodFill 验证）', () => {
    // 200x100 栅格：外墙全周；y=50 水平墙两段（0-40、120-199）中间 80px 门洞。
    // 未封堵时上下连通 → 单一大区域；封堵后上下隔离 → 区域显著缩小
    const w = 200, h = 100;
    const grid = new Uint8Array(w * h);
    const paintH = (y: number, x1: number, x2: number) => {
      for (let x = x1; x <= x2; x++) grid[y * w + x] = 255;
    };
    const paintV = (x: number, y1: number, y2: number) => {
      for (let y = y1; y <= y2; y++) grid[y * w + x] = 255;
    };
    paintH(0, 0, 199); paintH(99, 0, 199);
    paintV(0, 0, 99); paintV(199, 0, 99);
    paintH(50, 0, 40);   // 左水平墙段
    paintH(50, 120, 199); // 右水平墙段（门洞 40-120）

    const flood = (sx: number, sy: number): number => {
      const vis = new Uint8Array(w * h);
      const stack: Array<[number, number]> = [[sx, sy]];
      let area = 0;
      while (stack.length) {
        const [x, y] = stack.pop()!;
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        if (grid[y * w + x] !== 0 || vis[y * w + x]) continue;
        vis[y * w + x] = 1; area++;
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
      return area;
    };

    // 未封堵：门洞连通上下 → 几乎整个内部（≈198x98）
    const before = flood(20, 20);
    expect(before).toBeGreaterThan(15000);

    // 封堵门洞（中心 (80,50) 宽 80，thickness 12 pad 4）
    const gaps: WallGap[] = [{ x: 80, y: 50, width: 80, direction: 'horizontal', wallA: 0, wallB: 1 }];
    sealWallGaps(grid, w, h, gaps, 12, 4);
    // 封堵后：从上方出发仅能到达上半部 → 区域显著缩小
    const after = flood(20, 20);
    expect(after).toBeLessThan(before * 0.6);
    expect(after).toBeGreaterThan(5000); // 上半部仍在（约 198x49）
    // 下方区域的起点不再与上方连通（被墙分隔）
    const below = flood(20, 80);
    expect(below).toBeLessThan(before * 0.6);
  });
});
