/**
 * B4049 — **`out body geom center` 里 `center` 会覆盖 `geom`** ⇒ 解析层把 295/301 元素全丢了
 *
 * 实测（2026-11-08，北京西站 1km）：
 *   · 原 ql `out body geom center;` ⇒ 212 条但**全无 geometry**（`geometry=none`, 有 center）
 *     ⇒ 解析层 `coords.length < 2` 丢弃 ⇒ `elements=301 → bridges=0 railways=0`
 *     ⇒ 铁路/桥**永久 0**（而同一 ql 直连能看到 `rail 89 / bridge 39`）；
 *   · `out body geom;` ⇒ 100 条 / `geometry=8` ✓；
 *   · `center` 与 `geom` **互斥**（center 优先）。
 *
 * 修：① ql 改 `out body geom;`；② 解析层三级兜底（geometry → center → node 的 lat/lon）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4049 OSM 几何获取', () => {
  it('锁1：ql 不再同时要 center 与 geom（center 会覆盖 geom）', () => {
    // 注释里会引用旧写法（说明为什么改）⇒ 剥注释再判
    const NL = String.fromCharCode(10);
    const code = SRC.split(NL).filter((l) => {
      const t = l.trim();
      return !t.startsWith('*') && !t.startsWith('//') && !t.startsWith('/*');
    }).join(NL);
    expect(code).not.toContain('out body geom center;');
    expect(SRC).toContain('out body geom;');
  });

  it('锁2：解析层三级兜底（geometry → center → node.lat/lon）', () => {
    expect(SRC).toContain('center?: { lat?: number; lon?: number }');
    expect(SRC).toContain('coords = [[Number(c.lat), Number(c.lon)]]');
    expect(SRC).toContain('const n = el as { lat?: number; lon?: number };');
  });

  it('锁3：单点几何不再被"必须 >=2 点"一刀切（判据只需距离）', () => {
    expect(SRC).toContain('const hasPath = coords.length >= 2;');
    // 桥保留 hasPath 要求（形态需要路径），铁路只要距离
    expect(SRC).toContain('if (!hasPath) continue;   // 桥需要有路径才能画');
  });

  it('锁5（B4049f/B4050）：building 子查询必须用**小半径**（1km 城区量极大 ⇒ 整条超时）', () => {
    expect(SRC).toContain('const bD = metersToDegrees(Math.max(150, Math.round(radius / 3)), lat);');
    expect(SRC).toContain('way["building"]["height"]${bbBld}');
    // 反证：不许再对 building 用全幅 bb
    expect(SRC).not.toContain('way["building"]["height"]${bb}');
    expect(SRC).not.toContain('way["building"]["building:levels"]${bb}');
    expect(SRC).toContain('const buildings: OSMBuilding[] = [];');
  });

  it('锁4：留痕（含 295/301 这个实测数字）', () => {
    expect(SRC).toContain('B4049');
    expect(SRC).toContain('295/301');
  });
});
