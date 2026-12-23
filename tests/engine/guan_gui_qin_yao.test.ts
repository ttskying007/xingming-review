/**
 * R15-T1.7 官鬼禽曜 引擎测试：
 * - 官星（穴前余气缓坡峰 200-800m、坡度≤35°）/ 鬼星（穴后撑托峰 50-300m）/
 * - 禽星（水口 3×3 邻域中低峰石，相对邻域均值 3-15m）/ 曜星（砂级龙脉末端外扬点）；
 * - 结果按距穴距离升序，空输入防御。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { detectGuanGuiQinYao } from '../../src/engine/fengshui/yin/mountain_method';
import type { WaterFeature } from '../../src/engine/fengshui/types';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 90,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 构造去水（东向卯山）水口：路径末端即水口 gate */
function waterExitAt(dem: DEMGrid, gateC: number, gateR: number): WaterFeature {
  return {
    direction: '卯',
    distance: 900,
    flowType: '去水',
    path: [gridToCoord(dem, gateC - 10, gateR), gridToCoord(dem, gateC - 5, gateR), gridToCoord(dem, gateC, gateR)],
  };
}

describe('detectGuanGuiQinYao 官鬼禽曜（R15-T1.7）', () => {
  it('官星：穴前 200-800m 余气缓坡峰（相对高差≥10m、坡度≤35°）', () => {
    // 穴=(15,15) 基线 100m；facing=90（东）；c=19 处 125m 缓坡峰（360m，相对 25m）
    const dem = createDEM(40, 30, (c, r) => (c === 19 && r === 15) ? 125 : 100, 90);
    const xue = gridToCoord(dem, 15, 15);
    const items = detectGuanGuiQinYao(dem, xue, 90);

    const guan = items.find(i => i.kind === '官星');
    expect(guan).toBeDefined();
    expect(guan!.distM).toBeGreaterThanOrEqual(200);
    expect(guan!.distM).toBeLessThanOrEqual(800);
    expect(guan!.desc).toContain('出贵');
  });

  it('鬼星：穴后 50-300m 撑托峰（坐西向东南向 f=90 → 穴后 270°=西，c 减小方向）', () => {
    // 穴=(15,15)；c=12 处 130m 撑托峰（270m，相对 30m）
    const dem = createDEM(40, 30, (c, r) => (c === 12 && r === 15) ? 130 : 100, 90);
    const xue = gridToCoord(dem, 15, 15);
    const items = detectGuanGuiQinYao(dem, xue, 90);

    const gui = items.find(i => i.kind === '鬼星');
    expect(gui).toBeDefined();
    expect(gui!.distM).toBeGreaterThanOrEqual(50);
    expect(gui!.distM).toBeLessThanOrEqual(300);
    expect(gui!.desc).toContain('撑托');
  });

  it('禽星：水口 3×3 邻域中低峰石（相对邻域均值 3-15m、坡度缓）', () => {
    // gate=(20,15) 中心 112m，周围 8 格 100m → 相对均值 ≈10.7m
    const dem = createDEM(40, 30, (c, r) => (c === 20 && r === 15) ? 112 : 100, 90);
    const xue = gridToCoord(dem, 10, 15);
    const items = detectGuanGuiQinYao(dem, xue, 90, { waterExit: waterExitAt(dem, 20, 15) });

    const qin = items.find(i => i.kind === '禽星');
    expect(qin).toBeDefined();
    expect(qin!.desc).toContain('镇水守口');
    expect(qin!.distM).toBeGreaterThan(0);
  });

  it('曜星：砂级龙脉末端尖砂特起（距穴 50-2000m、尖削度达标）', () => {
    // 末端 (32,26) 尖砂特起：末端 125m、周边 100m → 尖削度 25m 达标
    const dem = createDEM(40, 30, (c, r) => (c === 32 && r === 26) ? 125 : 100, 90);
    const xue = gridToCoord(dem, 15, 15);
    // 砂级龙脉路径：自穴旁向左下延伸至 (32,26)（距穴约 15.6 格 ≈1400m）
    const sandVeins = [
      { path: [gridToCoord(dem, 15, 15), gridToCoord(dem, 20, 18), gridToCoord(dem, 26, 22), gridToCoord(dem, 32, 26)] },
    ];
    const items = detectGuanGuiQinYao(dem, xue, 90, { sandVeins });

    const yao = items.find(i => i.kind === '曜星');
    expect(yao).toBeDefined();
    expect(yao!.distM).toBeGreaterThanOrEqual(50);
    expect(yao!.distM).toBeLessThanOrEqual(2000);
    expect(yao!.desc).toContain('外扬支脚');
  });

  it('曜星门控①：平缓末端（无尖削度）不成曜', () => {
    // 平坦 DEM：末端无尖砂特起形态 → 不立曜（修复前零门控每条砂脉末端均成曜）
    const dem = createDEM(40, 30, 100, 90);
    const xue = gridToCoord(dem, 15, 15);
    const sandVeins = [
      { path: [gridToCoord(dem, 15, 15), gridToCoord(dem, 20, 18), gridToCoord(dem, 26, 22), gridToCoord(dem, 32, 26)] },
    ];
    const items = detectGuanGuiQinYao(dem, xue, 90, { sandVeins });
    expect(items.find(i => i.kind === '曜星')).toBeUndefined();
  });

  it('曜星门控②：距穴超 2000m 不成曜', () => {
    // 末端 (40,30) 距穴 (5,5) 约 40 格 ≈3600m > 2000m 上限
    const dem = createDEM(60, 50, (c, r) => (c === 48 && r === 38) ? 130 : 100, 90);
    const xue = gridToCoord(dem, 5, 5);
    const sandVeins = [
      { path: [gridToCoord(dem, 10, 10), gridToCoord(dem, 30, 24), gridToCoord(dem, 48, 38)] },
    ];
    const items = detectGuanGuiQinYao(dem, xue, 90, { sandVeins });
    expect(items.find(i => i.kind === '曜星')).toBeUndefined();
  });

  it('曜星门控③：近距同向去重（取更尖者）', () => {
    // 60m 分辨率：两末端相距 3 格（180m ≤ 200m 去重半径）且 >5×5 环（2 格 120m）无环污染；
    // 同向（方位差 <30°），尖削度 25 vs 15 → 只保留更尖者
    const dem = createDEM(40, 30, (c, r) => {
      if (c === 26 && r === 20) return 125;
      if (c === 29 && r === 20) return 115;
      return 100;
    }, 60);
    const xue = gridToCoord(dem, 10, 10);
    const sandVeins = [
      { path: [gridToCoord(dem, 10, 10), gridToCoord(dem, 18, 15), gridToCoord(dem, 26, 20)] },
      { path: [gridToCoord(dem, 10, 10), gridToCoord(dem, 20, 16), gridToCoord(dem, 29, 20)] },
    ];
    const items = detectGuanGuiQinYao(dem, xue, 90, { sandVeins });
    const yaos = items.filter(i => i.kind === '曜星');
    expect(yaos).toHaveLength(1);
    expect(yaos[0].desc).toContain('尖削度约 25');
  });

  it('曜星门控③b：去重保留更尖者（更钝者更近也不保留）', () => {
    // 60m 分辨率：A(24,18) 尖削度 15 距穴 967m（近、先遇）；B(27,18) 尖削度 25 距穴 1127m（远、更尖）
    // 同簇（3 格=180m≤去重半径、方位差 <30°）→ 修复前按 distM 升序保留先遇的钝者 A，修复后保留 B
    const dem = createDEM(40, 30, (c, r) => {
      if (c === 24 && r === 18) return 115;
      if (c === 27 && r === 18) return 125;
      return 100;
    }, 60);
    const xue = gridToCoord(dem, 10, 10);
    const sandVeins = [
      { path: [gridToCoord(dem, 10, 10), gridToCoord(dem, 17, 14), gridToCoord(dem, 24, 18)] },
      { path: [gridToCoord(dem, 10, 10), gridToCoord(dem, 20, 16), gridToCoord(dem, 27, 18)] },
    ];
    const items = detectGuanGuiQinYao(dem, xue, 90, { sandVeins });
    const yaos = items.filter(i => i.kind === '曜星');
    expect(yaos).toHaveLength(1);
    expect(yaos[0].desc).toContain('尖削度约 25');
  });

  it('曜星门控④：数量上限 top4（5 个尖砂只取尖削度最高 4 个）', () => {
    // 5 个互相远离（>200m）的尖砂末端，尖削度 30/25/20/15/12 → 12m 者被挤出
    const tips: Array<[number, number, number]> = [
      [10, 20, 130], [30, 20, 125], [10, 5, 120], [30, 5, 115], [20, 25, 112],
    ];
    const dem = createDEM(40, 30, (c, r) => tips.find(([tc, tr]) => tc === c && tr === r)?.[2] ?? 100, 90);
    const xue = gridToCoord(dem, 20, 13);
    const sandVeins = tips.map(([tc, tr]) => ({
      path: [gridToCoord(dem, 20, 13), gridToCoord(dem, tc, tr) as [number, number]],
    }));
    const items = detectGuanGuiQinYao(dem, xue, 90, { sandVeins });
    const yaos = items.filter(i => i.kind === '曜星');
    expect(yaos).toHaveLength(4);
    // 被保留的应含最尖者（130m），不含最平者（112m）
    expect(yaos.some(y => y.desc.includes('尖削度约 30'))).toBe(true);
    expect(yaos.some(y => y.desc.includes('尖削度约 12'))).toBe(false);
  });

  it('四类齐全时按距穴距离升序排序', () => {
    // 穴=(15,15)；鬼星 c=12(270m)、官星 c=19(360m)、禽星 gate=(20,15) 处低峰、曜星末端 (32,26)
    const dem = createDEM(40, 30, (c, r) => {
      if (c === 12 && r === 15) return 130;  // 鬼星
      if (c === 19 && r === 15) return 125;  // 官星
      if (c === 20 && r === 15) return 112;  // 禽星（水口低峰）
      if (c === 32 && r === 26) return 125;  // 曜星末端尖砂特起
      return 100;
    }, 90);
    const xue = gridToCoord(dem, 15, 15);
    const items = detectGuanGuiQinYao(dem, xue, 90, {
      waterExit: waterExitAt(dem, 20, 15),
      sandVeins: [{ path: [gridToCoord(dem, 15, 15), gridToCoord(dem, 26, 22), gridToCoord(dem, 32, 26)] }],
    });

    const kinds = items.map(i => i.kind);
    expect(kinds).toContain('官星');
    expect(kinds).toContain('鬼星');
    expect(kinds).toContain('禽星');
    expect(kinds).toContain('曜星');
    // 升序断言
    for (let i = 1; i < items.length; i++) {
      expect(items[i].distM).toBeGreaterThanOrEqual(items[i - 1].distM);
    }
  });

  it('防御：平坦 DEM 无峰/无去水/无砂脉 → 空数组，不抛异常', () => {
    const dem = createDEM(30, 30, 100, 90);
    const xue = gridToCoord(dem, 15, 15);
    expect(detectGuanGuiQinYao(dem, xue, 90)).toEqual([]);
    // 高程无效穴位同样空数组
    const badDem: DEMGrid = { width: 10, height: 10, data: new Float32Array(100), bbox: [0, 0, 0.01, 0.01], resolution: 90 };
    expect(detectGuanGuiQinYao(badDem, [0.004, 0.004], 90)).toEqual([]);
  });
});
