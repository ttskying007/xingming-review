/**
 * B3142 割脚水人子须知权威定义对拍锁
 *
 * 语证（renzi_xuzhi.txt@259056，卷四水法篇割脚格）：
 *   「割脚者，穴无余气，而水扣脚也。眞穴有毡有唇，安有水来割脚？若水扣脚洗割，
 *    便非眞穴，主贫寒孤苦，久而绝灭。仰高上聚之穴，不以此论。」
 * 又@255851：「此穴全无余气，而水城割脚，主贫绝大凶。若上聚穴不以此拘。」
 *
 * 实装（B3142 对拍升级）：
 * - 割脚几何前置保留（水缘<50m 且高于穴场≥3m，方案 3.2 原口径）；
 * - 新增豁免前提：①毡唇余气（detectZhanChun present）②上聚形态（四向 100m
 *   均低于穴场 ≥8m，工程量化 developer_note）→ 豁免割脚（waived 记录，零罚分）；
 * - 无豁免前提 → 割脚照判，basis 升级为人子须知权威定义（原《葬书》类比降为同源注记）。
 *
 * 合成 DEM（B501 母版）：21×21，RES=8m/格；set(k) 中 k=10-row 为「向北格数」；
 * 水体折线放东侧 ~48m（<50m 帖穴），东侧列 c≥16 抬高 105（≥穴 100+3）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { detectWaterShas } from '../../src/engine/fengshui/yin/xue_qing.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const RES = 8; // 8m/格
const LAT0 = 30, LNG0 = 116;
const GSLAT = RES / 111320;
const GSLNG = RES / (111320 * Math.cos(LAT0 * Math.PI / 180));

/** 合成 DEM：21×21。north(k) 控北侧坡（k=10-row 向北格数），eastCol 控东侧抬高 */
function mkDEM(north: (k: number) => number, eastCol = 99): DEMGrid {
  const w = 21, h = 21;
  const data = new Float32Array(w * h);
  for (let row = 0; row < h; row++)
    for (let col = 0; col < w; col++)
      data[row * w + col] = col >= eastCol ? 105 : north(10 - row);
  return {
    width: w, height: h, data,
    bbox: [LNG0, LAT0, LNG0 + 21 * GSLNG, LAT0 + 21 * GSLAT],
    resolution: RES,
  };
}

// 穴点精确格心 (row 10, col 10)，facing=0（正北）
const XUE: [number, number] = [LAT0 + 10.5 * GSLAT, LNG0 + 10.5 * GSLNG];
// 东侧水体折线（南北向，水缘 col 16.5 → 距穴 (16.5-10.5)*8=48m <50m）
const WATER_E = [{ name: '贴身溪', coordinates: [[LAT0 + 5 * GSLAT, LNG0 + 16.5 * GSLNG], [LAT0 + 16 * GSLAT, LNG0 + 16.5 * GSLNG]] as [number, number][] }];

const FACING = 0;

describe('B3142 割脚水人子须知权威定义对拍', () => {
  it('锁1 毡唇余气具备 → 豁免割脚（「眞穴有毡有唇，安有水来割脚」）零罚分+waived 记录', () => {
    // 北侧缓降 0.5m/格（B501 母版 case① 同款 → 毡唇 present）
    const dem = mkDEM((k) => 100 - Math.max(0, k) * 0.5, 16);
    const out = detectWaterShas(dem, XUE, WATER_E, FACING);
    expect(out.shas.length).toBe(0); // 不判割脚
    expect(out.penalty).toBe(0);
    expect(out.waived?.length).toBe(1);
    expect(out.waived?.[0].type).toBe('gejiaoshui');
    expect(out.waived?.[0].reason).toContain('毡唇余气具备');
    expect(out.waived?.[0].reason).toContain('眞穴有毡有唇');
  });

  it('锁2 穴无余气（北侧陡落毡唇不备）→ 割脚照判，basis 为人子须知权威定义', () => {
    // 北侧每格骤降 8m（> 单档上限 → present=false）
    const dem = mkDEM((k) => 100 - Math.max(0, k) * 8, 16);
    const out = detectWaterShas(dem, XUE, WATER_E, FACING);
    expect(out.shas.length).toBe(1);
    expect(out.shas[0].type).toBe('gejiaoshui');
    expect(out.shas[0].severity).toBe('medium'); // 48m ∈ [30,50)
    expect(out.penalty).toBe(-15);
    expect(out.shas[0].description).toContain('穴无余气');
    expect(out.shas[0].basis).toContain('割脚者，穴无余气');
    expect(out.waived).toBeUndefined();
  });

  it('锁3 上聚形态（四向均低于穴场≥8m）→ 豁免（「仰高上聚之穴，不以此论」）', () => {
    // 41×41 图：北侧每格骤降 8m（毡唇不备，B501 case② 同款）；四周 ≥12 格外低至 88（≥8m）→ 上聚成立
    // 东侧 col 24-26 设 103（高于穴场 3m，触发割脚几何前置），水缘距穴 40m
    const w = 41, h = 41;
    const data = new Float32Array(w * h);
    for (let row = 0; row < h; row++)
      for (let col = 0; col < w; col++) {
        const distCells = Math.max(Math.abs(col - 20), Math.abs(row - 20));
        data[row * w + col] = row < 20 ? 100 - (20 - row) * 8 : (distCells >= 12 ? 88 : 100);
      }
    for (let row = 0; row < h; row++)
      for (let col = 24; col <= 26; col++)
        data[row * w + col] = 103;
    const dem41: DEMGrid = {
      width: w, height: h, data,
      bbox: [LNG0, LAT0, LNG0 + 41 * GSLNG, LAT0 + 41 * GSLAT],
      resolution: RES,
    };
    const water = [{ name: '上聚溪', coordinates: [[LAT0 + 10 * GSLAT, LNG0 + 25.5 * GSLNG], [LAT0 + 30 * GSLAT, LNG0 + 25.5 * GSLNG]] as [number, number][] }];
    const out = detectWaterShas(dem41, [LAT0 + 20.5 * GSLAT, LNG0 + 20.5 * GSLNG], water, FACING);
    expect(out.shas.length).toBe(0);
    expect(out.penalty).toBe(0);
    expect(out.waived?.length).toBe(1);
    expect(out.waived?.[0].reason).toContain('仰高上聚');
  });

  it('锁4 不传 facing（旧调用方兼容）→ 陡落 DEM 照判割脚（无豁免路径，向后兼容）', () => {
    const dem = mkDEM((k) => 100 - Math.max(0, k) * 8, 16);
    const out = detectWaterShas(dem, XUE, WATER_E); // 无 facing
    expect(out.shas.length).toBe(1);
    expect(out.penalty).toBe(-15);
    expect(out.waived).toBeUndefined();
  });

  it('锁5 源码锚：人子须知权威定义引文+上聚登记入源码（xue_qing+osm_water_features）', () => {
    const xq = readFileSync(new URL('../../src/engine/fengshui/yin/xue_qing.ts', import.meta.url), 'utf-8');
    expect(xq).toContain('割脚者，穴无余气，而水扣脚也');
    expect(xq).toContain('眞穴有毡有唇，安有水来割脚');
    expect(xq).toContain('仰高上聚之穴，不以此论');
    expect(xq).toContain('上聚穴不以此拘');
    const osm = readFileSync(new URL('../../src/engine/fengshui/yin/osm_water_features.ts', import.meta.url), 'utf-8');
    expect(osm).toContain('B3142');
    expect(osm).toContain('osmGejiaoWaive');
    expect(osm).toContain('仰高上聚之穴，不以此论');
  });
});

describe('B3143 红囊经近案拦割脚（「近案上砂拦住，免割脚方为尽善」）', () => {
  it('锁6 前方贴水+穴水间拦砂脊高于水面+近案 present → 豁免（红囊经近案拦）', () => {
    // facing=180（正南），水在正南 ~44m；穴南 20m（中点）设拦砂脊 108（高于水缘 103）
    // bbox=(h-1)*GSL → row=k 线性 1:1（60 格图），rowToLat(r)=LAT0+(60-r)*GSLAT
    const w = 61, h = 61;
    const data = new Float32Array(w * h).fill(100);
    const rowToLat = (r: number) => LAT0 + (60 - r) * GSLAT;
    // 水缘带 row 35-37（穴南 40-56m）设 103（高于穴 3m）
    for (let row = 35; row <= 37; row++) for (let col = 25; col <= 35; col++) data[row * w + col] = 103;
    // 穴水连线中点 row 32-33（穴南 16-24m）设拦砂脊 108（高于水面 5m）
    for (let row = 32; row <= 33; row++) for (let col = 28; col <= 32; col++) data[row * w + col] = 108;
    // 近案小丘：穴南 ~100m row 42-44，relH=20（5-50 内）→ findTableMountain present
    for (let row = 42; row <= 44; row++) for (let col = 27; col <= 33; col++) data[row * w + col] = 120;
    const dem61: DEMGrid = {
      width: w, height: h, data,
      bbox: [LNG0, LAT0, LNG0 + 60 * GSLNG, LAT0 + 60 * GSLAT],
      resolution: 8,
    };
    const xue61: [number, number] = [rowToLat(30), LNG0 + 30 * GSLNG];
    // 水体折线：正南 row 36（水缘 ~44m），东西向
    const water = [{ name: '南溪', coordinates: [[rowToLat(36), LNG0 + 20 * GSLNG], [rowToLat(36), LNG0 + 40 * GSLNG]] as [number, number][] }];
    const out = detectWaterShas(dem61, xue61, water, 180);
    expect(out.shas.length).toBe(0);
    expect(out.penalty).toBe(0);
    expect(out.waived?.length).toBe(1);
    expect(out.waived?.[0].reason).toContain('近案上砂拦住');
    expect(out.waived?.[0].reason).toContain('红囊经');
  });

  it('锁7 前方贴水+无拦砂脊（中点低于水面）→ 割脚照判（红囊经豁免不误扩）', () => {
    // 同锁6 地形但中点拦砂脊降为 90（低于水面 103）
    const w = 61, h = 61;
    const data = new Float32Array(w * h).fill(100);
    const rowToLat = (r: number) => LAT0 + (60 - r) * GSLAT;
    for (let row = 35; row <= 37; row++) for (let col = 25; col <= 35; col++) data[row * w + col] = 103;
    for (let row = 32; row <= 33; row++) for (let col = 28; col <= 32; col++) data[row * w + col] = 90;
    for (let row = 42; row <= 44; row++) for (let col = 27; col <= 33; col++) data[row * w + col] = 120;
    const dem61: DEMGrid = {
      width: w, height: h, data,
      bbox: [LNG0, LAT0, LNG0 + 60 * GSLNG, LAT0 + 60 * GSLAT],
      resolution: 8,
    };
    const xue61: [number, number] = [rowToLat(30), LNG0 + 30 * GSLNG];
    const water = [{ name: '南溪', coordinates: [[rowToLat(36), LNG0 + 20 * GSLNG], [rowToLat(36), LNG0 + 40 * GSLNG]] as [number, number][] }];
    const out = detectWaterShas(dem61, xue61, water, 180);
    expect(out.shas.length).toBe(1);
    expect(out.shas[0].type).toBe('gejiaoshui');
    expect(out.penalty).toBe(-15); // 40m ∈ [30,50) → medium
    expect(out.waived).toBeUndefined();
  });

  it('锁8 源码锚：红囊经引文+近案拦工程量化入源码（xue_qing+osm_water_features）', () => {
    const xq = readFileSync(new URL('../../src/engine/fengshui/yin/xue_qing.ts', import.meta.url), 'utf-8');
    expect(xq).toContain('近案上砂拦住');
    expect(xq).toContain('免割脚方为尽善');
    expect(xq).toContain('B3143');
    const osm = readFileSync(new URL('../../src/engine/fengshui/yin/osm_water_features.ts', import.meta.url), 'utf-8');
    expect(osm).toContain('osmGejiaoLananWaive');
    expect(osm).toContain('免割脚方为尽善');
  });
});
