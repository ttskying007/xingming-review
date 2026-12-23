/**
 * B1405：四象砂方位角回填 + sand_at_XX 解锁（genSandDir 幽灵 48→22）
 * - analyzeFourSymbols 对青龙/白虎/朱雀/玄武搜索到异于穴点的峰值时回填 SymbolFeature.direction（实测方位角）
 * - produceSandDirTokens 四象方位角 → degreeToMountain → sand_at_XX
 */
import { describe, it, expect } from 'vitest';
import { analyzeFourSymbols } from '../../src/engine/fengshui/yin/four_symbols';
import { produceSandDirTokens } from '../../src/engine/fengshui/yin/water_sand_dir_tokens.ts';
import type { DEMGrid, TerrainFeature } from '../../src/engine/fengshui/types.ts';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number),
  resolution = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data, resolution,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
  };
}

describe('B1405 四象砂方位角回填（analyzeFourSymbols）', () => {
  it('玄武方向有峰值 → xuanwu.direction 回填实测方位角（南≈180）', () => {
    // facing 0（北）：玄武扇区 120°-240°（南）。在南侧 450m 处造 120m 高地
    const dem = createDEM(60, 60, (c, r) => (r >= 42 && r <= 50 && c >= 27 && c <= 33 ? 120 : 100));
    const center: [number, number] = [dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) * 0.5, dem.bbox[0] + (dem.bbox[2] - dem.bbox[0]) * 0.5];
    const fs = analyzeFourSymbols(dem, center, 0);
    expect(fs.xuanwu.direction).toBeDefined();
    expect(Math.abs(((fs.xuanwu.direction! - 180 + 540) % 360) - 180)).toBeLessThanOrEqual(30);
    // 北侧无峰值 → 朱雀 direction 缺省（诚实不产）
    expect(fs.zhuque.direction).toBeUndefined();
  });

  it('朱雀方向有朝山 → zhuque.direction 回填（北≈0/360）', () => {
    const dem = createDEM(60, 60, (c, r) => (r >= 10 && r <= 18 && c >= 27 && c <= 33 ? 130 : 100));
    const center: [number, number] = [dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) * 0.5, dem.bbox[0] + (dem.bbox[2] - dem.bbox[0]) * 0.5];
    const fs = analyzeFourSymbols(dem, center, 0);
    expect(fs.zhuque.direction).toBeDefined();
    const d = fs.zhuque.direction!;
    expect(d <= 30 || d >= 330).toBe(true);
  });

  it('全平 DEM → 四象 direction 全部缺省（诚实不产）', () => {
    const dem = createDEM(40, 40, 100);
    const fs = analyzeFourSymbols(dem, [dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) * 0.5, dem.bbox[0] + (dem.bbox[2] - dem.bbox[0]) * 0.5], 90);
    for (const sf of [fs.qinglong, fs.baihu, fs.zhuque, fs.xuanwu]) {
      expect(sf.direction).toBeUndefined();
    }
  });
});

describe('B1405 sand_at_XX 四象解锁（produceSandDirTokens）', () => {
  const mkTf = (over: Record<string, unknown>): TerrainFeature => over as TerrainFeature;

  it('四象方位角 → 二十四山 sand_at_XX（0→子 90→卯 180→午 270→酉）', () => {
    const t = produceSandDirTokens(mkTf({
      fourSymbols: {
        qinglong: { height: 30, distance: 400, shape: '尖', score: 80, notes: '', direction: 90 },
        baihu: { height: 25, distance: 380, shape: '方', score: 75, notes: '', direction: 270 },
        zhuque: { height: 0, distance: 0, shape: '平', score: 65, notes: '', direction: 0 },
        xuanwu: { height: 40, distance: 200, shape: '方', score: 85, notes: '', direction: 180 },
      },
    }));
    expect(t).toContain('sand_at_卯');
    expect(t).toContain('sand_at_酉');
    expect(t).toContain('sand_at_子');
    expect(t).toContain('sand_at_午');
    expect(t).toHaveLength(4);
  });

  it('direction 缺省的四象不产（诚实缺省）', () => {
    const t = produceSandDirTokens(mkTf({
      fourSymbols: {
        qinglong: { height: 0, distance: 0, shape: '平', score: 40, notes: '' },
        baihu: { height: 0, distance: 0, shape: '平', score: 40, notes: '' },
        zhuque: { height: 0, distance: 0, shape: '平', score: 50, notes: '' },
        xuanwu: { height: 0, distance: 0, shape: '平', score: 50, notes: '' },
      },
    }));
    expect(t).toHaveLength(0);
  });

  it('朝山/案山与四象同山去重', () => {
    const t = produceSandDirTokens(mkTf({
      facingMountain: { direction: '午', height: 60, distance: 500, shape: '尖' },
      fourSymbols: {
        qinglong: { height: 30, distance: 400, shape: '尖', score: 80, notes: '', direction: 90 },
        baihu: { height: 25, distance: 380, shape: '方', score: 75, notes: '', direction: 270 },
        zhuque: { height: 20, distance: 450, shape: '尖', score: 70, notes: '', direction: 185 },
        xuanwu: { height: 0, distance: 0, shape: '平', score: 50, notes: '' },
      },
    }));
    // 185°→午（(185+22.5)/15=13.83→13→午）与朝山午去重
    expect(t.filter(x => x === 'sand_at_午')).toHaveLength(1);
    expect(t).toContain('sand_at_卯');
    expect(t).toContain('sand_at_酉');
    expect(t).toHaveLength(3);
  });

  it('端到端：analyzeFourSymbols 合成 DEM 产出 → 直接消费', () => {
    const dem = createDEM(60, 60, (c, r) => (r >= 42 && r <= 50 && c >= 27 && c <= 33 ? 120 : 100));
    const fs = analyzeFourSymbols(dem, [dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) * 0.5, dem.bbox[0] + (dem.bbox[2] - dem.bbox[0]) * 0.5], 0);
    const t = produceSandDirTokens(mkTf({ fourSymbols: fs }));
    expect(t.length).toBeGreaterThanOrEqual(1);
    expect(t.every(x => x.startsWith('sand_at_'))).toBe(true);
  });
});
