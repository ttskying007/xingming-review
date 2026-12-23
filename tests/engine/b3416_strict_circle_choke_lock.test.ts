/**
 * B3416：strict 圆约束统一收口锁
 *
 * 事故链（真回归，两层）：
 *  - B3388 为「平原兜底脉过短导致全候选被龙脉邻近约束杀光→零穴 500」加了全灭兜底；
 *  - B3415 修了「全灭兜底绕过 strict 圆约束」（b3287 实测 420m 外候选 / 上限 201m）；
 *  - 但圆过滤只存在于「沿脉采样」分支，**回退采样（候选<5 时的全域网格）与坡度兜底网格
 *    仍然不过圆** —— 本批探针实测（圆半径 0.05km，水平脉偏 33m）：strict 交出
 *    109m / 138m / 188m / 218m / 268m / 299m 处候选，最远 316m。
 *
 * 修复：`generateXueCandidates` 返回前对最终候选集按 circleMask 再过一次
 * （仅 strict；prefer 仍由出界分级扣分处理），并把 kept 同步进过滤统计。
 *
 * 连带修复（B3415 漏项）：严格小圆可能 0 候选，而报告组装的 `satelliteVegetationCross`
 * 第三参仍裸取 `topPoint.scores` → 生产 500「Cannot read properties of undefined
 * (reading 'scores')」（dist 实测）。本锁同时钉住「零穴报告不崩 + noCave 语义」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  generateXueCandidates,
  getLastXueFilterStats,
  resetLastXueFilterStats,
} from '../../src/engine/fengshui/yin/point_selection.ts';
import { analyzeYinHouse } from '../../src/engine/fengshui/yin/index.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/yin/dragon_vein.ts';

const kLng = 111320 * Math.cos(40 * Math.PI / 180);
const distM = (lat: number, lng: number, cLat: number, cLng: number) =>
  Math.hypot((lat - cLat) * 110540, (lng - cLng) * kLng);

/** 合成 DEM：南北向脊线，10m 格，约 1.2km 见方（与 b3287 同构） */
function makeDem(): DEMGrid {
  const W = 120, H = 120, RES = 10;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) data[r * W + c] = 100 + Math.abs(c - W / 2) * 1.2;
  }
  return { width: W, height: H, data, bbox, resolution: RES } as DEMGrid;
}

/** 水平脉（贯穿 DEM 东西），latOffset 用于把脉推到网格行附近 */
function makeHorizVein(dem: DEMGrid, latOffset = 0): DragonVein {
  const path: [number, number][] = [];
  const [w, s, e] = dem.bbox as [number, number, number, number];
  const lat = 40.0 + latOffset;
  for (let i = 0; i <= 40; i++) path.push([lat, w + ((e - w) * i) / 40]);
  return {
    id: 'vh', name: '水平合成脉', level: 'main', strength: 80,
    path, pathFull: path, lengthMeters: 1200, sinuosity: 1.01,
  } as unknown as DragonVein;
}

const maskOf = (radiusKm: number) => ({ centerLat: 40.0, centerLng: 116.0, radiusKm });

describe('B3416 strict 圆约束统一收口', () => {
  it('锁1：回退采样入口——圆内脉上候选<5 触发全域网格，strict 不得交出圆外候选', () => {
    const dem = makeDem();
    const vein = makeHorizVein(dem, -0.0003); // 脉在圆心南 33m，穿过圆
    resetLastXueFilterStats();
    const out = generateXueCandidates(dem, [vein], undefined, undefined, maskOf(0.05), 'strict');
    expect(out.length).toBeGreaterThan(0);
    for (const [la, ln] of out) {
      expect(distM(la, ln, 40.0, 116.0)).toBeLessThanOrEqual(50 + 1);
    }
    // 修复前该场景最远 316m（圆半径 50m）
    const stats = getLastXueFilterStats();
    expect(stats?.kept).toBe(out.length);
  });

  it('锁2：坡度兜底网格入口——脉远走（全灭兜底）时 strict 仍不出圆', () => {
    const dem = makeDem();
    const vein = makeHorizVein(dem, 0.02); // 脉在 DEM 外 ~2.2km → 全灭兜底
    resetLastXueFilterStats();
    const out = generateXueCandidates(dem, [vein], undefined, undefined, maskOf(0.2), 'strict');
    for (const [la, ln] of out) {
      expect(distM(la, ln, 40.0, 116.0)).toBeLessThanOrEqual(200 + 1);
    }
  });

  it('锁3：prefer 模式保持原语义（圆外候选保留，交给出界分级扣分）', () => {
    const dem = makeDem();
    const vein = makeHorizVein(dem, -0.0003);
    const strict = generateXueCandidates(dem, [vein], undefined, undefined, maskOf(0.05), 'strict');
    const prefer = generateXueCandidates(dem, [vein], undefined, undefined, maskOf(0.05), 'prefer');
    expect(prefer.length).toBeGreaterThanOrEqual(strict.length);
    const anyOutside = prefer.some(([la, ln]) => distM(la, ln, 40.0, 116.0) > 50 + 1);
    expect(anyOutside).toBe(true); // prefer 允许并标注出界
  });

  it('锁4：源码锚——收口位于返回前且只在 strict 生效', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/point_selection.ts'), 'utf-8');
    expect(src).toContain('B3416（回归修复②）：strict 圆约束的**统一收口**');
    expect(src).toContain('[点穴圆约束] strict 模式最终过滤圆外候选');
    expect(src).toContain("if (circleMask && rangeMode === 'strict' && candidates.length > 0)");
    // 收口必须在 return candidates 之前
    const choke = src.indexOf('B3416（回归修复②）');
    const ret = src.search(/return candidates;\s*\}\s*\r?\n\s*\/?\/? ═/);
    expect(choke).toBeGreaterThan(0);
    expect(ret).toBeGreaterThan(choke);
  });

  it('锁6：零穴报告不崩——strict 5m 圆 → 200 等价返回，bestPoints 空 + searchRange.noCave', async () => {
    const dem = makeDem();
    const report = (await analyzeYinHouse(
      {
        latitude: 40.0,
        longitude: 116.0,
        searchRadiusKm: 0.005,
        searchRangeMode: 'strict',
        facing: 180,
      } as never,
      dem as never,
    )) as never as { results?: Array<{ details?: Record<string, unknown> }> };
    const details = (report.results?.[0]?.details ?? {}) as Record<string, never>;
    const bestPoints = (details.bestPoints ?? []) as unknown[];
    expect(Array.isArray(bestPoints)).toBe(true);
    /**
     * B4409 按能力迁移：**输入中心点现在必然进候选**（"你指着的那块地至少要被评一次"）。
     * 5m 圆内只有中心点 ⇒ 候选数从 0 变成 ≤1，且若有只能是中心本身。
     * 本锁真正要守的是「**零/极少候选时不崩、并如实给出 searchRange 语义**」。
     */
    expect(bestPoints.length).toBeLessThanOrEqual(1);
    if (bestPoints.length === 1) {
      const p0 = bestPoints[0] as { coordinates?: [number, number] };
      expect(Math.abs((p0.coordinates?.[0] ?? 0) - 40.0)).toBeLessThan(1e-6);
      expect(Math.abs((p0.coordinates?.[1] ?? 0) - 116.0)).toBeLessThan(1e-6);
    }
    const searchRange = details.searchRange as unknown as
      | { noCave?: boolean; bestInRange?: boolean; bestOutOfRangeM?: number; note?: string }
      | undefined;
    expect(searchRange).toBeTruthy();
    // 有种子候选时 noCave 为 false（确实评到了 1 个点）；两种情形都必须是**诚实**的语义
    expect(typeof searchRange!.noCave).toBe('boolean');
    if (bestPoints.length === 0) {
      expect(searchRange!.noCave).toBe(true);
      expect(searchRange!.bestInRange).toBe(false);
      expect(searchRange!.bestOutOfRangeM).toBe(0);
    } else {
      expect(searchRange!.noCave).toBe(false);
    }
    // 有种子候选时 note 是"严格限定模式…仅在指定范围内选取"；无候选时才是"未找到合格穴"
    if (bestPoints.length === 0) expect(searchRange!.note).toContain('未找到合格穴');
    else expect(searchRange!.note).toContain('严格限定模式');
  });

  it('锁7：面板消费 noCave（不再把零穴显示成「出界 0m」）', () => {
    const panel = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(panel).toContain('范围内无合格穴');
    expect(panel).toContain('searchRangeReport.noCave');
    const hook = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(hook).toContain('noCave?: boolean');
  });

  it('锁8：实机探针契约——自带 DEM、strict 只许圆内、prefer 允许出界、零穴用例', () => {
    const probe = readFileSync(join(__dirname, '../../scripts/probe_b3416_strict_circle_api.mjs'), 'utf-8');
    expect(probe).toContain('dem: DEM');
    expect(probe).toContain('outside.length === 0');
    expect(probe).toContain("[0.005, 'strict']");
    expect(probe).toContain('noCave');
    expect(probe).toContain('mainDetails.searchRange');
  });

  it('锁5：B3415 全灭兜底分支保留（双层防护，回归不回退）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/point_selection.ts'), 'utf-8');
    expect(src).toContain('B3415（回归修复）');
    expect(src).toContain('withinRadius(la, ln, circleMask.centerLat, circleMask.centerLng, circleMask.radiusKm)');
  });
});
