/**
 * B4214 — 预取快照漏字段 = 生产路径必然丢数据
 *
 * ## 实测证据（不是推测）
 *
 * `useYinAnalysis` 手写的快照字面量**没有 `osmBuildings`**，而引擎的复用分支是**整块**的
 * （`if (prefetched && …) { 全部字段从快照取，缺失补空值 }`）⇒ 只要走预取（生产路径总是走），
 * `details.osmBuildings` 恒为 `[]`：
 *   · 面板「人工地物（OSM）」的「🏢 高建筑」永远空；
 *   · `evalBuildingShas`（B3286 的逼压/尖射判据）永远不参与评分。
 *
 * 反证：同地块桥塔查询实测返回 `buildings 17`（北京草厂 39.90,116.40），报告里仍是空。
 *
 * ## 本锁要保住的三件事
 * 1. **构造器字段齐全**：`buildYinPrefetchSnapshot()` 的输出必须覆盖 `PrefetchedSnapshot` 接口的**每一个**键
 *    （接口字段全可选 ⇒ `tsc` 永远发现不了漏字段，只有逐键核对才抓得住）；
 * 2. **`osmBuildings` 来自桥塔查询**（行为锁：传 3 条建筑 → 快照带 3 条）；
 * 3. **调用点不再手写字面量**（否则下一个漏的字段又会在生产静默消失）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  PREFETCH_DELIVERED_ELSEWHERE,
  PREFETCH_SNAPSHOT_FIELDS,
  buildYinPrefetchSnapshot,
  prefetchGap,
} from '../../../src/engine/fengshui/yin/prefetch_snapshot.ts';

const INDEX_SRC = readFileSync(new URL('../../../src/engine/fengshui/yin/index.ts', import.meta.url), 'utf8');
const HOOK_SRC = readFileSync(new URL('../../../src/components/panels/yin/useYinAnalysis.ts', import.meta.url), 'utf8');

/** 从 `export interface PrefetchedSnapshot { … }` 抽顶层键（2 空格缩进的属性声明） */
function prefetchedInterfaceKeys(): string[] {
  const m = /export interface PrefetchedSnapshot\s*\{([\s\S]*?)\n\}/.exec(INDEX_SRC);
  if (!m) return [];
  return [...m[1].matchAll(/^ {2}([A-Za-z_]\w*)\??:/gm)].map((x) => x[1]);
}

const BRIDGE_TOWER = {
  bridges: [{ id: 'b1' }],
  towers: [{ id: 't1' }, { id: 't2' }],
  railways: [{ id: 'r1' }],
  buildings: [{ id: 'bd1' }, { id: 'bd2' }, { id: 'bd3' }],
};

describe('B4214 锁1：快照字段覆盖接口（漏一个就红）', () => {
  it('接口键解析成功（判据自身先有效）', () => {
    const keys = prefetchedInterfaceKeys();
    expect(keys.length).toBeGreaterThanOrEqual(8);
    expect(keys).toContain('osmBuildings');
    expect(keys).toContain('satelliteCtx');
  });

  it('PREFETCH_SNAPSHOT_FIELDS ∪ 别处交付 与接口逐键一致（差集为空）', () => {
    const keys = new Set(prefetchedInterfaceKeys());
    const declared = new Set<string>([...PREFETCH_SNAPSHOT_FIELDS, ...Object.keys(PREFETCH_DELIVERED_ELSEWHERE)]);
    const missingInList = [...keys].filter((k) => !declared.has(k));
    const extraInList = [...declared].filter((k) => !keys.has(k));
    expect(missingInList, `接口新增了字段但没进 PREFETCH_SNAPSHOT_FIELDS：${missingInList.join(',')}`).toEqual([]);
    expect(extraInList, `清单里有接口已不存在的字段：${extraInList.join(',')}`).toEqual([]);
  });

  it('「别处交付」的字段确实有交付点（理由不能只在注释里）', () => {
    // imageryAnalysis 走 YinHouseInput（B3299）—— hook 必须真的传，否则接口字段成了空壳
    expect(HOOK_SRC).toContain('...(imageryAnalysis ? { imageryAnalysis } : {})');
    // 且它的理由要写清"走哪条通道"，不是"不需要"
    for (const reason of Object.values(PREFETCH_DELIVERED_ELSEWHERE)) {
      expect(reason).toMatch(/走|经/);
    }
  });

  it('构造器输出无缺口（prefetchGap 为空）', () => {
    const snap = buildYinPrefetchSnapshot({ water: [], roads: [], bridgeTower: BRIDGE_TOWER });
    expect(prefetchGap(snap)).toEqual([]);
    // 显式断言一次，避免"gap 判据本身坏了"导致全绿
    for (const k of PREFETCH_SNAPSHOT_FIELDS) expect(k in snap).toBe(true);
  });

  it('反证：删掉 osmBuildings 立刻被 gap 抓到（证明判据不是恒空）', () => {
    const snap = buildYinPrefetchSnapshot({ water: [], roads: [], bridgeTower: BRIDGE_TOWER }) as Record<string, unknown>;
    delete snap.osmBuildings;
    expect(prefetchGap(snap)).toContain('osmBuildings');
    // 空对象 = 全缺
    expect(prefetchGap({}).length).toBe(PREFETCH_SNAPSHOT_FIELDS.length);
  });
});

describe('B4214 锁2：osmBuildings 真的从桥塔查询带出来（B4214 的正题）', () => {
  it('3 条建筑 → 快照 3 条（此前恒为 0）', () => {
    const snap = buildYinPrefetchSnapshot({ water: [], roads: [], bridgeTower: BRIDGE_TOWER });
    expect(snap.osmBuildings).toHaveLength(3);
    expect(snap.osmBridges).toHaveLength(1);
    expect(snap.osmTowers).toHaveLength(2);
    expect(snap.osmRailways).toHaveLength(1);
  });

  it('桥塔查询失败（null）⇒ buildings 空 + 降级部件含"桥塔"', () => {
    const snap = buildYinPrefetchSnapshot({ water: [], roads: [], bridgeTower: null });
    expect(snap.osmBuildings).toEqual([]);
    expect(snap.osmFetchFailed).toBe(true);
    expect(snap.osmFailDetail).toBe('桥塔');
  });

  it('全成功 ⇒ 不误报降级，且空数组是合法值（≠缺失）', () => {
    const snap = buildYinPrefetchSnapshot({ water: [], roads: [], bridgeTower: { bridges: [], towers: [], railways: [], buildings: [] } });
    expect(snap.osmFetchFailed).toBe(false);
    expect(snap.osmFailDetail).toBe('');
    expect(prefetchGap(snap)).toEqual([]);   // [] 不算缺失
  });
});

describe('B4214 锁3：调用点接线（不许手写字面量）', () => {
  it('hook 用构造器产出快照', () => {
    expect(HOOK_SRC).toContain('buildYinPrefetchSnapshot({ water, roads, bridgeTower, satelliteCtx: null })');
  });

  it('hook 里不再有手写快照字段（否则下一个漏字段又会在生产静默消失）', () => {
    // 反证式判据：这些字面量只应存在于构造器模块里
    expect(HOOK_SRC).not.toContain('osmBridges: bridgeTower?.bridges');
    expect(HOOK_SRC).not.toContain('osmBuildings: bridgeTower?.buildings');
    expect(HOOK_SRC).not.toContain('osmFetchFailed: failedParts.length > 0');
  });

  it('引擎复用分支确实读 osmBuildings（否则构造器带了也没人用）', () => {
    expect(INDEX_SRC).toContain('osmBuildings = (prefetched.osmBuildings ?? []) as any[];');
  });
});

// ─────────────────────────────────────────────────────────────
// B4214 锁4：**真实引擎**端到端（零出站）
// 单测只证明"构造器带上了字段"；这里证明"报告里真的有高建筑"
// （B3856 的教训：不踩到端到端就等于没修好）。
// ─────────────────────────────────────────────────────────────
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../../src/engine/fengshui/yin/terrain';
import { analyzeYinHouse } from '../../../src/engine/fengshui/yin/index';

function _mountainDEM(): DEMGrid {
  const width = 91, height = 91, res = 50;
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const along = c - 5;
      const across = r - 45;
      const ridge = along >= 0 ? Math.max(100, 340 - 2.65 * along) : 340 + 8 * along;
      data[r * width + c] = 100 + (ridge - 100) * Math.exp(-(across * across) / 50);
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * res / 111320, 39.0 + height * res / 110540],
    resolution: res,
  } as DEMGrid;
}

describe('B4214 锁4：真实引擎端到端（预取的高建筑要进报告）', () => {
  it('快照带 3 条建筑 ⇒ details.osmBuildings 3 条（修前恒为 0）', { timeout: 120_000 }, async () => {
    const dem = _mountainDEM();
    const [lat, lng] = gridToCoord(dem, 15, 15);
    // 模拟桥塔查询返回的 3 条高建筑（不需要真实几何：这里验的是"字段有没有被丢掉"）
    const buildings = [
      { id: 'bd1', coords: [[lat, lng], [lat + 0.0005, lng]], height: 60, levels: 18 },
      { id: 'bd2', coords: [[lat, lng], [lat - 0.0005, lng]], height: 45, levels: 12 },
      { id: 'bd3', coords: [[lat, lng], [lat, lng + 0.0005]], height: 32, levels: 9 },
    ] as never[];
    const prefetched = buildYinPrefetchSnapshot({
      water: [], roads: [],
      bridgeTower: { bridges: [], towers: [], railways: [], buildings },
    });
    expect(prefetched.osmBuildings).toHaveLength(3);

    const report = await analyzeYinHouse({ latitude: lat, longitude: lng, resolution: 50 }, dem, undefined, prefetched as never);
    const det = report.results[0].details as Record<string, unknown>;
    expect(Array.isArray(det.osmBuildings)).toBe(true);
    expect((det.osmBuildings as unknown[]).length).toBe(3);
    // 反证：同一份 DEM 传空建筑 ⇒ 报告就是空（证明上面的 3 条是快照带进来的，不是凭空生成的）
    const reportEmpty = await analyzeYinHouse(
      { latitude: lat, longitude: lng, resolution: 50 }, dem, undefined,
      buildYinPrefetchSnapshot({ water: [], roads: [], bridgeTower: { bridges: [], towers: [], railways: [], buildings: [] } }) as never,
    );
    const detEmpty = reportEmpty.results[0].details as Record<string, unknown>;
    expect((detEmpty.osmBuildings as unknown[]).length).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────
// B4235：**缺失的那一环** —— 引擎把建筑放进 details 了、面板的行也在，
// 但"details.osmBuildings → 面板入参 osmBuildingsData"这一环此前没有锁
// （b4214 锁引擎、b3286 锁行存在，中间靠人眼）。
// ─────────────────────────────────────────────────────────────
const DERIVED = readFileSync(new URL('../../../src/components/panels/yin/useYinDerived.ts', import.meta.url), 'utf8');
const PANEL = readFileSync(new URL('../../../src/components/panels/yin/YinResultsPanel.tsx', import.meta.url), 'utf8');

describe('B4235 链路锁：details.osmBuildings → 面板入参 → 行渲染', () => {
  it('useYinDerived 把 details.osmBuildings 映射为 osmBuildingsData', () => {
    expect(DERIVED).toContain('osmBuildingsData: (mainResult?.details as any)?.osmBuildings ?? [],');
  });

  it('面板用 osmBuildingsData 渲染「🏢 高建筑 (N)」行', () => {
    expect(PANEL).toContain("row('🏢', '高建筑', osmBuildingsData,");
    // 行内必须显示条数（否则"有数据但看不出几条"）
    expect(PANEL).toContain('{icon} {label} ({arr.length})');
  });

  it('反证：三处字段名必须一致（改一处就红）', () => {
    // 引擎写出
    expect(INDEX_SRC).toContain('osmBuildings,');
    // 复用分支读回
    expect(INDEX_SRC).toContain('osmBuildings = (prefetched.osmBuildings ?? []) as any[];');
    // 面板入参
    expect(DERIVED).toContain('osmBuildingsData:');
    // 渲染
    expect(PANEL).toContain('osmBuildingsData');
  });
});
