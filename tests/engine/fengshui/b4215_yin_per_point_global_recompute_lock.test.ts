/**
 * B4215 — 候选点评估里的「**每个点都重算整幅网格**」
 *
 * ## 起点（B4210 台账 + CPU profile 量化）
 *
 * 真 DEM 198×198（秦始皇陵 2.2km，`/api/dem/copernicus` 实取）走完整引擎：
 * `terrainMs 2,272` ｜ **`analysisMs 9,392`** ｜ total 11.7s。
 * CPU profile（`--cpu-prof`，269 个候选）自时间 Top：
 * ```
 * computeAspect      @ terrain.ts        1,268ms   ← 每个候选点都重算整幅坡向
 * classifySandSide   @ xingjia_xue.ts      843ms   ← 整幅网格扫描，而判据只关心 ≤8 格
 * findMingTangCenter @ mountain_method.ts  163ms
 * ```
 * 与 B3848（流向场每个种子重算一次）、B3849c（风暴露场每条流线重算一次）**同族**。
 *
 * ## 本批两处（要求**行为完全等价**）
 * 1. `computePointFacingImpl` 的 `computeAspect(dem)` → `aspectFor(dem)`（按 `dem.data` 引用记忆化）；
 * 2. `classifySandSide` 的砂峰/窥砂整幅循环 → 只扫 `穴点 ± R` 方窗（R = SAND_MAX_DIST / PEEPING_SAND_DIST）。
 *
 * 实测：`analysisMs 4,399 → 1,990ms`（合成 269 候选口径，−55%）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../../src/engine/fengshui/yin/terrain';
import { classifySandOrientation } from '../../../src/engine/fengshui/yin/xingjia_xue.ts';
import { computePointFacingDetailed } from '../../../src/engine/fengshui/yin/point_selection.ts';

const XINGJIA = readFileSync(new URL('../../../src/engine/fengshui/yin/xingjia_xue.ts', import.meta.url), 'utf8');
const POINTSEL = readFileSync(new URL('../../../src/engine/fengshui/yin/point_selection.ts', import.meta.url), 'utf8');

/** 造一块带随机噪声的 DEM（噪声保证砂峰/窥砂判据真的会命中） */
function noisyDEM(n: number, seed = 42): DEMGrid {
  const data = new Float32Array(n * n);
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const ridge = 100 + 60 * Math.exp(-((r - n / 2) ** 2) / (n * n * 0.02));
      data[r * n + c] = ridge + rnd() * 25;
    }
  }
  return {
    width: n, height: n, data, resolution: 10,
    bbox: [116.0, 39.0, 116.0 + n * 10 / 111320, 39.0 + n * 10 / 110540],
  } as DEMGrid;
}

const SAND_MIN_DIST = 2, SAND_MAX_DIST = 8, SAND_SECTOR_DEG = 30, PEEPING_DIST = 3.5, PEEPING_RISE = 3;

function gridAngle(dc: number, dr: number): number {
  let deg = (Math.atan2(dc, -dr) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}
const angDiff = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/**
 * **暴力参考**：整幅网格扫描求砂峰与窥砂（= 优化前的实现）。
 * 只复刻"搜索"这一步；不复制 delta 判定（否则两条逻辑一起错会互相掩护）。
 */
function brutePeak(dem: DEMGrid, cc: number, cr: number, centerAngle: number) {
  const xueElev = dem.data[cr * dem.width + cc];
  let peakElev = -Infinity, peakDist = 0;
  for (let r = 0; r < dem.height; r++) {
    for (let c = 0; c < dem.width; c++) {
      const dc = c - cc, dr = r - cr, dist = Math.hypot(dc, dr);
      if (dist < SAND_MIN_DIST || dist > SAND_MAX_DIST) continue;
      if (angDiff(gridAngle(dc, dr), centerAngle) > SAND_SECTOR_DEG) continue;
      const v = dem.data[r * dem.width + c];
      if (isNaN(v)) continue;
      if (v > peakElev) { peakElev = v; peakDist = dist; }
    }
  }
  let hasPeep = false;
  outer:
  for (let r = 0; r < dem.height; r++) {
    for (let c = 0; c < dem.width; c++) {
      const dist = Math.hypot(c - cc, r - cr);
      if (dist > PEEPING_DIST) continue;
      if (angDiff(gridAngle(c - cc, r - cr), centerAngle) > SAND_SECTOR_DEG) continue;
      const v = dem.data[r * dem.width + c];
      if (!isNaN(v) && v - xueElev > PEEPING_RISE) { hasPeep = true; break outer; }
    }
  }
  return { peakHeight: peakElev - xueElev, peakDist, hasPeep };
}

describe('B4215 锁1：砂体窗口扫描与暴力全网格**搜索等价**', () => {
  it('6 穴点 × 4 朝向：砂峰高差/距离/窥砂标记与暴力实现一致', () => {
    const dem = noisyDEM(60);
    const points = [[15, 30], [30, 30], [45, 20], [20, 10], [50, 45], [8, 50]];
    let peaked = 0, peeped = 0;
    for (const [gx, gy] of points) {
      const [lat, lng] = gridToCoord(dem, gx, gy);
      const xueElev = dem.data[gy * dem.width + gx];
      for (const facing of [0, 90, 180, 270]) {
        const got = classifySandOrientation(dem, { lat, lng }, facing);
        const sides = [['qinglong', got.qinglong, facing - 45], ['baihu', got.baihu, facing + 45]] as const;
        for (const [name, side, centerRaw] of sides) {
          const centerAngle = ((centerRaw % 360) + 360) % 360;
          const want = brutePeak(dem, gx, gy, centerAngle);
          const wantHeight = want.peakHeight - 0; // xueElev 已计入
          if (wantHeight < 2) {
            // 无显著砂峰 ⇒ 必须是 neutral/delta 0（这条最容易被窗口写错成"凭空找到峰"）
            expect(side.type, `${name} facing=${facing}`).toBe('neutral');
            expect(side.delta).toBe(0);
            continue;
          }
          peaked++;
          // 实现里 peakHeight/distance 保留 2 位小数
          expect(side.peakHeight, `${name} facing=${facing} 峰高`).toBeCloseTo(wantHeight, 1);
          expect(side.distance, `${name} facing=${facing} 峰距`).toBeCloseTo(want.peakDist, 1);
          if (want.hasPeep) peeped++;
          expect(side.tokens.includes('peeping_sand'), `${name} facing=${facing} 窥砂`).toBe(want.hasPeep);
        }
      }
    }
    // 判据自身有效：这批样本必须真的覆盖到"有峰"与"有窥砂"两种情况，否则等价性是空谈
    expect(peaked).toBeGreaterThan(0);
    expect(peeped).toBeGreaterThan(0);
    expect(xueElevOf(dem, points)).toBeGreaterThan(0);
  });

  function xueElevOf(dem: DEMGrid, pts: number[][]) {
    return pts.reduce((acc, [gx, gy]) => acc + dem.data[gy * dem.width + gx], 0);
  }

  it('源码：两个循环都限定在 cellWindow 内（不许再出现整幅扫描）', () => {
    expect(XINGJIA).toContain('const __peakWin = cellWindow(dem, cc, cr, SAND_MAX_DIST);');
    expect(XINGJIA).toContain('const __peepWin = cellWindow(dem, cc, cr, PEEPING_SAND_DIST);');
    // 反证：cellWindow 之后的函数体里不许再有 `for (let r = 0; r < dem.height; r++)`
    const after = XINGJIA.slice(XINGJIA.indexOf('function cellWindow'));
    const body = after.slice(after.indexOf('\n}\n') + 3);
    expect((body.match(/for \(let r = 0; r < dem\.height; r\+\+\)/g) ?? []).length).toBe(0);
  });
});

describe('B4215 锁2：坡向记忆化（同一 DEM 只算一次，且值不变）', () => {
  it('同一 dem.data 多次调用：朝向结果完全一致', () => {
    const dem = noisyDEM(40);
    const [lat, lng] = gridToCoord(dem, 20, 20);
    const veins = [{ id: 'v', path: [[lat, lng], [lat + 0.002, lng]], strength: 1, points: [], lengthM: 200 }] as never[];
    const a = computePointFacingDetailed([lat, lng], veins, dem);
    const b = computePointFacingDetailed([lat, lng], veins, dem);
    expect(b).toEqual(a);
  });

  it('记忆化不改变结果：同一份数据的新对象（缓存未命中）给出相同朝向', () => {
    const dem = noisyDEM(40, 11);
    const [lat, lng] = gridToCoord(dem, 24, 16);
    const first = computePointFacingDetailed([lat, lng], [], dem).facing;
    const copy = { ...dem, data: new Float32Array(dem.data) } as DEMGrid;
    expect(computePointFacingDetailed([lat, lng], [], copy).facing).toBe(first);
  });

  it('不同 DEM 不串味（WeakMap 按 data 引用分桶）', () => {
    const d1 = noisyDEM(40, 7);
    const d2 = noisyDEM(40, 99);
    expect(d1.data).not.toBe(d2.data);
    const [lat1, lng1] = gridToCoord(d1, 20, 20);
    const [lat2, lng2] = gridToCoord(d2, 20, 20);
    const f1 = computePointFacingDetailed([lat1, lng1], [], d1).facing;
    const f2 = computePointFacingDetailed([lat2, lng2], [], d2).facing;
    expect(typeof f1).toBe('number');
    expect(typeof f2).toBe('number');
    // 两块地形不同 ⇒ 至少一块不是默认 180（否则"等价性"没测到任何东西）
    expect(f1 === 180 && f2 === 180).toBe(false);
  });

  it('源码：调用点是 aspectFor（不是每点 computeAspect），并对尺寸变化自证', () => {
    expect(POINTSEL).toContain('const aspect = aspectFor(dem);');
    expect(POINTSEL).toContain('const __ASPECT_CACHE = new WeakMap<Float32Array,');
    // 尺寸校验：宽高不符 ⇒ 重算（防"同数组换网格"的错配）
    expect(POINTSEL).toContain('hit.w === dem.width && hit.h === dem.height');
    const impl = POINTSEL.slice(POINTSEL.indexOf('function computePointFacingImpl'));
    const implBody = impl.slice(0, impl.indexOf('\n}\n'));
    expect(implBody).not.toContain('computeAspect(dem)');
  });
});
