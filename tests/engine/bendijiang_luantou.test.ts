/**
 * B156 本地姜地理峦头诀三法对拍测试
 * 语料：docs/gj/txt/bendijiang_luantou.txt（B155a 采集）
 * 裁定：docs/古籍挖掘报告_B155b_20260903.md（三畏忌/过峡迎送结穴预测/下砂进神）
 * 诚实化：合成 DEM 验证算法判据实现约定，非古籍数值断言。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import {
  detectSanwei,
  predictXueDistanceAfterGorge,
  analyzeBendijiang,
} from '../../src/engine/fengshui/yin/bendijiang_luantou';
import type { WaterFeature } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// 辅助：合成 DEM（80×80 格 × 30m，行增向北）
// ═══════════════════════════════════════════

function createDEM(
  fill: number | ((col: number, row: number) => number) = 100,
  resolution = 30,
  w = 80,
  h = 80,
): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      data[r * w + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width: w, height: h, data,
    bbox: [116.0, 39.0, 116.0 + w * resolution / 111320, 39.0 + h * resolution / 110540],
    resolution,
  };
}

/** 南流去水（path 由北向南至水口行；row 增=向南，与 sand_extended 测试同向） */
function makeExitWater(dem: DEMGrid, col: number, mouthRow: number): WaterFeature {
  const path: [number, number][] = [];
  for (let r = mouthRow - 10; r <= mouthRow; r++) {
    path.push(gridToCoord(dem, col, r));
  }
  return { direction: '南', distance: 300, flowType: '去水', path };
}

// ═══════════════════════════════════════════
// 三畏之一：到头硬直
// ═══════════════════════════════════════════

describe('detectSanwei·到头硬直', () => {
  it('坐向后方直线斜坡（R²≈1 无起伏 落差25m）：犯', () => {
    // facing 0°（北），坐向 180°（南）；xue 在 (40,40)。南侧直线上升坡（向北降）：
    // 到头剖面取 xue 南 30-150m（row 39..35），elev = 100 + (40-row)*5
    const dem = createDEM((c, r) => (r > 40 ? 100 + (r - 40) * 5 : 100));
    const xue = gridToCoord(dem, 40, 40);
    const r = detectSanwei(dem, xue, 0);
    const check = r.checks.find((x) => x.item === 'daotou_yingzhi');
    expect(check?.violated).toBe(true);
    expect(check?.evidence).toContain('硬直');
  });

  it('坐向后有起伏束气：不犯', () => {
    // 同上但每隔一行加 -8m 起伏（束气）
    const dem = createDEM((c, r) => {
      if (r <= 40) return 100;
      const base = 100 + (r - 40) * 5;
      return r % 2 === 0 ? base - 8 : base;
    });
    const xue = gridToCoord(dem, 40, 40);
    const r = detectSanwei(dem, xue, 0);
    const check = r.checks.find((x) => x.item === 'daotou_yingzhi');
    expect(check?.violated).toBe(false);
  });

  it('平地（落差不足）：不犯', () => {
    const dem = createDEM(100);
    const xue = gridToCoord(dem, 40, 40);
    const r = detectSanwei(dem, xue, 0);
    expect(r.checks.find((x) => x.item === 'daotou_yingzhi')?.violated).toBe(false);
  });
});

// ═══════════════════════════════════════════
// 三畏之二：穴前倾泻
// ═══════════════════════════════════════════

describe('detectSanwei·穴前倾泻', () => {
  it('穴前单调陡降无拦砂：犯', () => {
    // facing 0°（北），xue (40,40)：北侧随 row 增单调下降 2m/格（100m 处 94m→500m 处 66.7m，落差 27m）
    const dem = createDEM((c, r) => (r < 40 ? 100 - (40 - r) * 2 : 100));
    const xue = gridToCoord(dem, 40, 40);
    const r = detectSanwei(dem, xue, 0);
    const check = r.checks.find((x) => x.item === 'xueqian_qingxie');
    expect(check?.violated).toBe(true);
  });

  it('穴前有拦砂（高于穴场 10m）：不犯', () => {
    const dem = createDEM((c, r) => (r < 40 ? 100 - (40 - r) * 2 : 100));
    // 穴前 250m（row 32）东翼 150m（col 44-47，覆盖侧偏列偏移）置拦砂峰 130m
    for (const c of [44, 45, 46, 47]) dem.data[32 * 80 + c] = 130;
    const xue = gridToCoord(dem, 40, 40);
    const r = detectSanwei(dem, xue, 0);
    const check = r.checks.find((x) => x.item === 'xueqian_qingxie');
    expect(check?.violated).toBe(false);
    expect(check?.evidence).toContain('拦砂');
  });

  it('穴前平缓：不犯', () => {
    const dem = createDEM(100);
    const xue = gridToCoord(dem, 40, 40);
    const r = detectSanwei(dem, xue, 0);
    expect(r.checks.find((x) => x.item === 'xueqian_qingxie')?.violated).toBe(false);
  });
});

// ═══════════════════════════════════════════
// 三畏之三：顺砂过堂 + 下砂进神
// ═══════════════════════════════════════════

describe('detectSanwei·顺砂过堂', () => {
  it('V 形谷（去水侧/来水侧均逐级抬升）：顺砂犯+进神吉证同出', () => {
    // xue (40,45)，去水向南。谷线沿 col 40：elev = 100 + |r-45|*1.5
    const dem = createDEM((c, r) => 100 + Math.abs(r - 45) * 1.5);
    const xue = gridToCoord(dem, 40, 45);
    const water = makeExitWater(dem, 40, 30);
    const r = detectSanwei(dem, xue, 0, water);
    const check = r.checks.find((x) => x.item === 'shunsha_guotang');
    expect(check?.violated).toBe(true); // 来水侧（北）抬升 → 顺砂退神
    expect(r.jinshen.detected).toBe(true); // 去水侧（南）抬升 → 进神
    expect(r.jinshen.evidence).toContain('进神');
  });

  it('无去水数据：诚实未判', () => {
    const dem = createDEM(100);
    const xue = gridToCoord(dem, 40, 40);
    const r = detectSanwei(dem, xue, 0);
    const check = r.checks.find((x) => x.item === 'shunsha_guotang');
    expect(check?.violated).toBe(false);
    expect(check?.evidence).toContain('未判');
    expect(r.jinshen.detected).toBe(false);
  });
});

// ═══════════════════════════════════════════
// 过峡迎送结穴预测
// ═══════════════════════════════════════════

describe('predictXueDistanceAfterGorge', () => {
  it('来高去小（峡前 200m→峡后 150m 落差 50m）：近前', () => {
    const dem = createDEM((c, r) => (r < 15 ? 200 : 150));
    // 脉自北向南：row 5→30 沿 col 40，峡在 row 15 台坎处
    const path: [number, number][] = [];
    for (let r = 5; r <= 30; r++) path.push(gridToCoord(dem, 40, r));
    const gorge = path[10]; // row 15 附近
    const pred = predictXueDistanceAfterGorge(dem, path, gorge);
    expect(pred).not.toBeNull();
    expect(pred?.prediction).toBe('近前');
    expect(pred?.evidence).toContain('来高去小');
  });

  it('峡后伴护砂多（5 站全护）：远', () => {
    // 平台地 + 峡后各站两侧 ±150m（col 33-36/45-48，覆盖侧偏列偏移）置 130m 护峰
    const dem = createDEM(100);
    for (let r = 23; r <= 34; r++) {
      for (const c of [33, 34, 35, 36, 45, 46, 47, 48]) dem.data[r * 80 + c] = 130;
    }
    const path: [number, number][] = [];
    for (let r = 20; r <= 45; r++) path.push(gridToCoord(dem, 40, r));
    const gorge = path[2]; // row 22 附近为峡点
    const pred = predictXueDistanceAfterGorge(dem, path, gorge);
    expect(pred).not.toBeNull();
    expect(pred?.prediction).toBe('远');
    expect(pred?.evidence).toContain('送少迎多');
  });

  it('证据不足：诚实"中"判', () => {
    const dem = createDEM(100);
    const path: [number, number][] = [];
    for (let r = 20; r <= 45; r++) path.push(gridToCoord(dem, 40, r));
    const pred = predictXueDistanceAfterGorge(dem, path, path[10]);
    expect(pred?.prediction).toBe('中');
    expect(pred?.evidence).toContain('证据不足');
  });

  it('路径过短：返回 null', () => {
    const dem = createDEM(100);
    const path = [gridToCoord(dem, 40, 20), gridToCoord(dem, 40, 21)];
    expect(predictXueDistanceAfterGorge(dem, path, path[0])).toBeNull();
  });
});

// ═══════════════════════════════════════════
// 聚合入口
// ═══════════════════════════════════════════

describe('analyzeBendijiang 聚合', () => {
  it('三畏犯+进神+峡预测：标注与特征齐全', () => {
    // V 形谷 + 直线到头坡 + 前方平：三畏犯顺砂；进神；近前峡
    const dem = createDEM((c, r) => (r <= 20 ? 200 : 100 + Math.abs(r - 45) * 1.5));
    const xue = gridToCoord(dem, 40, 45);
    const water = makeExitWater(dem, 40, 30);
    const path: [number, number][] = [];
    for (let r = 10; r <= 60; r++) path.push(gridToCoord(dem, 40, r));
    const r = analyzeBendijiang(dem, path, xue, 0, water, [path[8]]);
    expect(r.sanwei.violatedCount).toBeGreaterThanOrEqual(1);
    expect(r.features).toContain('下砂进神');
    expect(r.gorgePredictions.length).toBe(1);
    expect(r.gorgePredictions[0].prediction).toBe('近前');
    expect(r.annotations.length).toBeGreaterThanOrEqual(2);
    // 引证可回溯：标注详情含书名
    const ann = r.annotations[0];
    expect(ann.detail).toContain('本地姜地理峦头诀');
  });

  it('干净平地：无标注无特征', () => {
    const dem = createDEM(100);
    const xue = gridToCoord(dem, 40, 40);
    const r = analyzeBendijiang(dem, [gridToCoord(dem, 40, 30), gridToCoord(dem, 40, 35), gridToCoord(dem, 40, 50)], xue, 0, undefined, []);
    expect(r.sanwei.violatedCount).toBe(0);
    expect(r.gorgePredictions.length).toBe(0);
    expect(r.annotations.length).toBe(0);
  });
});
