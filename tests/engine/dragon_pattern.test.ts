/**
 * R15-T1.8 杨公九星 + 五星 + 龙之四格 + 三势三落 引擎测试：
 * - 九星峰形分类（classifyNineStarPeak：尖峰→贪狼）+ 81 变体匹配（matchStarVariant：顿笏/蛇行）
 * - 五星峰形分类（classifyWuxingPeak：木尖/土方/金圆）
 * - 龙之四格（classifyDragonPattern：对称→梧桐、一侧多→蒹葭；短脉/无枝脚→null）
 * - 三势三落（classifySanShiSanLuo：东行龙脉三势全降 + 中落/右落；短脉→null）
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { classifyNineStarPeak } from '../../src/engine/fengshui/yin/nine_star_peaks';
import { classifyWuxingPeak, matchStarVariant, getAllVariants, NINE_STAR_WUXING } from '../../src/engine/fengshui/yin/star_catalog';
import { classifyDragonPattern, classifySanShiSanLuo } from '../../src/engine/fengshui/yin/dragon_pattern';
import type { DragonVein } from '../../src/engine/fengshui/types';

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

/** 构造龙脉：绕中心 (20,15) 的北行路径（row 25→7，10 点） */
function northVein(dem: DEMGrid): DragonVein {
  const path: [number, number][] = [];
  for (let row = 25; row >= 7; row -= 2) {
    path.push(gridToCoord(dem, 20, row));
  }
  return { path, level: 'main', strength: 0.8 };
}

/** 构造龙脉：东行路径（col 5→37，9 点，row=15） */
function eastVein(dem: DEMGrid): DragonVein {
  const path: [number, number][] = [];
  for (let col = 5; col <= 37; col += 4) {
    path.push(gridToCoord(dem, col, 15));
  }
  return { path, level: 'main', strength: 0.8 };
}

describe('杨公九星 + 81 变体（R15-T1.8）', () => {
  it('81 变体表完备：九星 × 九变 = 81，五星映射齐全', () => {
    expect(getAllVariants().length).toBe(81);
    expect(Object.keys(NINE_STAR_WUXING).length).toBe(9);
    expect(NINE_STAR_WUXING['贪狼']).toBe('木');
    expect(NINE_STAR_WUXING['武曲']).toBe('金');
  });

  it('九星分类：顶尖坡陡对称峰 → 贪狼（木·吉）', () => {
    // 尖峰 (20,15)：中心 200，近圈（≤2格）线性降 40/格，远圈 100 → topFlat=0.8、steepness=0.222
    const dem = createDEM(40, 30, (c, r) => {
      const d = Math.max(Math.abs(c - 20), Math.abs(r - 15));
      return d <= 2 ? 200 - 40 * d : 100;
    }, 90);
    const pk = classifyNineStarPeak(dem, [20, 15]);
    expect(pk).not.toBeNull();
    expect(pk!.star).toBe('贪狼');
    expect(pk!.wuxing).toBe('木');
    expect(pk!.auspicious).toBe(true);
    expect(pk!.confidence).toBeGreaterThan(0.5);
  });

  it('81 变体匹配：贪狼顶尖陡高体量 → 顿笏；文曲低缓高平 → 蛇行', () => {
    expect(matchStarVariant('贪狼', { topFlat: 0.9, steepness: 0.35, asymmetry: 0.1, relHeight: 80 })).toBe('顿笏');
    expect(matchStarVariant('文曲', { topFlat: 0.7, steepness: 0.05, relHeight: 10 })).toBe('蛇行');
  });
});

describe('五星峰形分类（R15-T1.8）', () => {
  it('木：尖长挺拔（顶尖坡陡）', () => {
    const dem = createDEM(40, 30, (c, r) => {
      const d = Math.max(Math.abs(c - 20), Math.abs(r - 15));
      return d <= 2 ? 200 - 40 * d : 100;
    }, 90);
    expect(classifyWuxingPeak(dem, [20, 15])!.wuxing).toBe('木');
  });

  it('土：顶平方正（近圈缓降→topFlat 低）', () => {
    const dem = createDEM(40, 30, (c, r) => {
      const d = Math.max(Math.abs(c - 20), Math.abs(r - 15));
      return d <= 2 ? 200 - 10 * d : 100;
    }, 90);
    expect(classifyWuxingPeak(dem, [20, 15])!.wuxing).toBe('土');
  });

  it('金：圆润饱满（中坡对称，走兜底分支）', () => {
    const dem = createDEM(40, 30, (c, r) => {
      const d = Math.max(Math.abs(c - 20), Math.abs(r - 15));
      return d <= 2 ? 200 - 25 * d : 100;
    }, 90);
    expect(classifyWuxingPeak(dem, [20, 15])!.wuxing).toBe('金');
  });

  it('无效峰顶（越界）→ null', () => {
    const dem = createDEM(40, 30, 100, 90);
    expect(classifyWuxingPeak(dem, [-1, -1])).toBeNull();
  });
});

describe('龙之四格（R15-T1.8）', () => {
  it('梧桐：左右枝脚对称齐整（北行龙脉 col=20，两侧 2 格处对称峰 120）', () => {
    const dem = createDEM(40, 30, (c, r) => {
      if ((c === 18 || c === 22) && (r === 25 || r === 17 || r === 9)) return 120;
      return 100;
    }, 90);
    const vein = northVein(dem);
    const info = classifyDragonPattern(vein, dem);
    expect(info).not.toBeNull();
    expect(info!.pattern).toBe('梧桐');
    expect(info!.leftCount).toBe(3);
    expect(info!.rightCount).toBe(3);
    expect(info!.desc).toContain('对称');
  });

  it('蒹葭：一侧多一侧少（左 3 右 1，占比 0.75 ≥0.68）', () => {
    const dem = createDEM(40, 30, (c, r) => {
      if (c === 18 && (r === 25 || r === 17 || r === 9)) return 120;
      if (c === 22 && r === 25) return 120;
      return 100;
    }, 90);
    const info = classifyDragonPattern(northVein(dem), dem);
    expect(info).not.toBeNull();
    expect(info!.pattern).toBe('蒹葭');
    expect(info!.leftCount).toBe(3);
    expect(info!.rightCount).toBe(1);
  });

  it('防御：平坦 DEM 无枝脚 → null（信息不足不误报）', () => {
    const dem = createDEM(40, 30, 100, 90);
    expect(classifyDragonPattern(northVein(dem), dem)).toBeNull();
  });
});

describe('三势三落（R15-T1.8）', () => {
  it('东行龙脉三势全降 + 中落（facing=270 → 坐向线 90°，入首东行 90° 夹角 0）', () => {
    // 脊线高程 200-20*段序：col=5:200 … col=37:40，每段首尾高差 >15m
    const dem = createDEM(40, 30, (c, r) => {
      if (r === 15 && c >= 5 && c <= 37 && (c - 5) % 4 === 0) return 200 - 20 * ((c - 5) / 4);
      return 100;
    }, 90);
    const vein = eastVein(dem);
    const xue = gridToCoord(dem, 37, 15);
    const info = classifySanShiSanLuo(vein, dem, xue, 270);
    expect(info).not.toBeNull();
    expect(info!.sanShi.every(s => s.trend === '降')).toBe(true);
    expect(info!.sanLuo).toBe('中落');
    expect(info!.desc).toContain('中落');
  });

  it('右落：facing=90 → 坐向线 270°，东行入首 90° 与 270° 夹角 180 → 右落', () => {
    const dem = createDEM(40, 30, (c, r) => {
      if (r === 15 && c >= 5 && c <= 37 && (c - 5) % 4 === 0) return 200 - 20 * ((c - 5) / 4);
      return 100;
    }, 90);
    const vein = eastVein(dem);
    const xue = gridToCoord(dem, 37, 15);
    const info = classifySanShiSanLuo(vein, dem, xue, 90);
    expect(info!.sanLuo).toBe('右落');
  });

  it('防御：短脉（<6 点）→ null', () => {
    const dem = createDEM(40, 30, 100, 90);
    const short: DragonVein = { path: [gridToCoord(dem, 10, 15), gridToCoord(dem, 12, 15), gridToCoord(dem, 14, 15)], level: 'main', strength: 0.8 };
    expect(classifySanShiSanLuo(short, dem, gridToCoord(dem, 14, 15), 90)).toBeNull();
    expect(classifyDragonPattern(short, dem)).toBeNull();
  });
});
