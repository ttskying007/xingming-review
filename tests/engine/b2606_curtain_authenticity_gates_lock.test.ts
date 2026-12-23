/**
 * B2606 永久锁：开帐真伪双门控（《人子须知》L476 语证实装）
 *
 * 语证（docs/gj/txt/renzi_xuzhi.txt L476 辨龙真假段）：
 *   「假龙……虽有开帐而脉不穿心，或有穿心而无迎送」
 *   ——开帐形态真假龙皆有，真伪判据：①脉穿心（中出）；②穿心必有迎送。
 * 实现（dragon_vein.ts detectCurtainSpread B2606 扩展）：
 *   ① exitAngleDeg = 出口段与穿心轴夹角；偏角 ≥20° 时候选评分 -8（脉不穿心）
 *   ② yingSong = { song: 双侧/单侧/无, ying: bool }：穿心（<25°）但送无或迎无 → -6
 *   ③ 数据字段（exitAngleDeg/yingSong）供前端/报告端诚实展示开帐真伪
 */
import { describe, it, expect } from 'vitest';
import { detectCurtainSpread } from '../../src/engine/fengshui/yin/dragon_vein';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const RES = 30; // m/px

function makeDem(w: number, h: number, f: (c: number, r: number) => number): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) data[r * w + c] = f(c, r);
  // bbox: 116.0–116.0 + (w-1)*RES meters in lng ≈ 0.0216°/km → 用近似：0.00027°/格
  return {
    width: w, height: h, data,
    bbox: [116.0, 30.0, 116.0 + (w - 1) * 0.00027, 30.0 + (h - 1) * 0.00027],
    resolution: RES,
  } as unknown as DEMGrid;
}

/** 谷底在列 c=12 的南北向直龙，两翼在 |c-12|∈[3,5] 处抬升（峰），翼外回落 */
function baseDem(): DEMGrid {
  return makeDem(30, 40, (c, r) => {
    const d = Math.abs(c - 12);
    if (d >= 3 && d <= 5) return 200 + 40;   // 两翼峰
    if (d > 5) return 200 + 10;              // 翼外低
    return 200;                               // 主脉谷底
  });
}

/** 主脉路径：沿列 c=12 从南（row=36）向北（row=toRow）——用 gridToCoord 保证 lat/lng↔网格一致 */
function straightPath(dem: DEMGrid, toRow = 2): [number, number][] {
  const pts: [number, number][] = [];
  for (let r = 36; r >= toRow; r -= 2) pts.push(gridToCoord(dem, 12, r));
  return pts;
}

describe('B2606 开帐真伪双门控（人子须知 L476）', () => {
  it('① 直穿+双侧送+无迎横拦：yingSong={双侧,ying:false}（「穿心而无迎送」判据②数据触发）', () => {
    const dem = baseDem();
    const info = detectCurtainSpread(straightPath(dem), dem);
    expect(info).toBeTruthy();
    expect(info!.aspect).toBe('中出');
    expect(info!.exitAngleDeg).toBeLessThan(25);
    // 两翼全长延伸→出口段两侧有伴行山体=双侧送；前方无横拦→ying=false
    expect(info!.yingSong!.song).toBe('双侧');
    expect(info!.yingSong!.ying).toBe(false);
  });

  it('② 直穿+双侧送+前迎横拦：song=双侧 且 ying=true（真龙形态）', () => {
    // 两翼延伸+出口段前方加横拦山；主脉止于迎山之前（r≥10）
    const dem = makeDem(34, 40, (c, r) => {
      const d = Math.abs(c - 12);
      if (r <= 8 && r >= 5 && c >= 9 && c <= 15) return 260;  // 前方横拦山（迎）
      if (d >= 3 && d <= 5) return 240;                        // 两翼（延伸至边缘=送）
      if (d > 5) return 200 + 10;
      return 200;
    });
    const pts: [number, number][] = [];
    for (let r = 36; r >= 10; r -= 2) pts.push(gridToCoord(dem, 12, r));
    const info = detectCurtainSpread(pts, dem);
    expect(info).toBeTruthy();
    expect(info!.aspect).toBe('中出');
    expect(info!.yingSong!.song).toBe('双侧');
    expect(info!.yingSong!.ying).toBe(true);
  });

  it('③ 急转斜出：唯一候选在角点，aspect=右出 且 exitAngleDeg≥20（脉不穿心判据量化）', () => {
    // 翼带分区分高程：左翼（cols 8-9, rows 14-15）/右翼（cols 15-16, rows 16-18）
    // 使角点（col12,row16→东折）成唯一两翼对称候选；直段候选无完整两翼或 lift 不足；
    // 另设迎山（cols 19-20, rows 14-18）在东行出口前方 → ying=true
    const dem = makeDem(34, 40, (c, r) => {
      if (r >= 14 && r <= 15 && c >= 8 && c <= 9) return 250;   // 左翼
      if (r >= 16 && r <= 18 && c >= 15 && c <= 16) return 250; // 右翼
      if (r >= 14 && r <= 18 && c >= 19 && c <= 20) return 250; // 迎山（东行前方）
      const d = Math.abs(c - 12);
      if (d > 5) return 210;
      return 200;
    });
    const path: [number, number][] = [];
    for (let r = 36; r >= 16; r -= 2) path.push(gridToCoord(dem, 12, r));   // 直段 col12
    for (let k = 1; k <= 5; k++) path.push(gridToCoord(dem, 12 + k, 16));  // 角后东行
    const info = detectCurtainSpread(path, dem);
    expect(info).toBeTruthy();
    expect(info!.aspect).toBe('右出');
    expect(info!.exitAngleDeg).toBeGreaterThanOrEqual(20);
    expect(info!.yingSong).toBeTruthy();
    expect(info!.yingSong!.ying).toBe(true); // 东行前方迎山 250
  });

  it('④ 语证与评分门控源码锚（假龙双判据在 detectCurtainSpread 评分内）', () => {
    const fs = require('fs');
    const src = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2606 迎送检测（《人子须知》L476');
    expect(src).toContain('if (angDeg >= 20) score -= 8;');
    expect(src).toContain("if (angDeg < 25 && (yingSong.song === '无' || !yingSong.ying)) score -= 6;");
    expect(src).toContain('exitAngleDeg: Math.round(angDeg * 10) / 10,');
    const types = fs.readFileSync('src/engine/fengshui/types.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(types).toContain('B2606 出脉偏角');
    expect(types).toContain('B2606 迎送检测');
  });
});
