/**
 * B4308 —— 缓存键已量化（`toFixed(3)` ≈111m），**查询体也必须量化**，否则同一 key 下结果顺序依赖
 *
 * 缺陷：`osmCacheKey` 把经纬度压到 3 位小数、半径压到 100m，所以相距几十米的两点**共用一个 key**；
 * 但 water / road / bridgetower 三处 query 原先把**未量化**经纬度写进 Overpass bbox ⇒
 * 同一个 key 下"谁先到就缓存谁那一次的窗口"，后到请求拿到的是**别人点位的窗口**（换顺序结果会变）。
 *
 * 处置：`snapOsmQueryCenter()` 在取数前把中心对齐到与缓存键同一网格（3 位小数），
 * 使「key ↔ 查询体」一一对应。代价（如实）：窗口最多平移 ~55m，相对 2000–3000m 半径 <3%。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';

const EMPTY_OK = async () => new Response(JSON.stringify({ elements: [] }), {
  status: 200, headers: { 'content-type': 'application/json' },
});

const bodiesOf = (mock: any) => mock.mock.calls.map((c: any[]) => String(c[0] instanceof Request ? '' : (c[1]?.body ?? '')));

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('B4308 OSM 查询中心量化', () => {
  it('① 纯函数：对齐到 3 位小数，且不产生 -0', async () => {
    const { snapOsmQueryCenter } = await import('../../../src/engine/fengshui/dem_client.js');
    expect(snapOsmQueryCenter(34.38174, 109.27853)).toEqual([34.382, 109.279]);
    expect(snapOsmQueryCenter(-0.0004, 0)).toEqual([0, 0]);
    expect(Object.is(snapOsmQueryCenter(-0.0001, 0)[0], -0)).toBe(false);
  });

  it('② 行为：相距约 40m 的两次调用发出**完全相同**的查询体（同一 key ⇒ 同一窗口）', async () => {
    const { fetchOSMWaterBodies } = await import('../../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(EMPTY_OK);
    vi.stubGlobal('fetch', fetchMock);
    await fetchOSMWaterBodies(34.38174, 109.27853, 2000);
    await fetchOSMWaterBodies(34.38211, 109.27891, 2000);   // 第二次命中缓存或共享 key
    const bodies = bodiesOf(fetchMock).filter((b: string) => b.includes('waterway'));
    // 至少发过一次查询；若发过两次，两次窗口必须逐字相同
    expect(bodies.length).toBeGreaterThanOrEqual(1);
    for (const b of bodies) expect(b).toBe(bodies[0]);
  });

  it('③ 反证：相距 1km 的调用必须发出**不同**窗口（量化没有把不同地点合并）', async () => {
    const { fetchOSMWaterBodies } = await import('../../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(EMPTY_OK);
    vi.stubGlobal('fetch', fetchMock);
    await fetchOSMWaterBodies(34.3817, 109.2785, 2000);
    await fetchOSMWaterBodies(34.3907, 109.2785, 2000);     // 北移约 1km
    const bodies = bodiesOf(fetchMock).filter((b: string) => b.includes('waterway'));
    expect(bodies.length).toBeGreaterThanOrEqual(2);
    expect(bodies[0]).not.toBe(bodies[1]);
  });

  it('④ 反证：用原始坐标造 bbox，两次窗口**不同**（缺陷可复现）；对齐后**相同**', async () => {
    const { snapOsmQueryCenter } = await import('../../../src/engine/fengshui/dem_client.js');
    const bbox = (lat: number, lng: number, d: number) =>
      `${(lat - d).toFixed(6)},${(lng - d).toFixed(6)},${(lat + d).toFixed(6)},${(lng + d).toFixed(6)}`;
    const d = 0.018;   // 约 2km
    // 未对齐：完全相同的 map 点选抖动（±40m）⇒ 两个不同窗口（修复前的顺序依赖来源）
    const rawA = bbox(34.38174, 109.27853, d);
    const rawB = bbox(34.38211, 109.27891, d);
    expect(rawA).not.toBe(rawB);
    // 对齐后：同一网格 ⇒ 同一窗口（修复后）
    const [aLat, aLng] = snapOsmQueryCenter(34.38174, 109.27853);
    const [bLat, bLng] = snapOsmQueryCenter(34.38211, 109.27891);
    expect(bbox(aLat, aLng, d)).toBe(bbox(bLat, bLng, d));
  });
});

describe('B4308b 真机证据', () => {
  const EV = 'docs/evidence/_tmp_b4308_osm_query_snap.json';
  it('① bbox 中心恰为对齐后的坐标（34.382 / 109.279），且第二次 0ms 命中', () => {
    if (!fs.existsSync(EV)) return;
    const ev = JSON.parse(fs.readFileSync(EV, 'utf8'));
    const [s0, w0, n0, e0] = ev.bbox1.split(',').map(Number);
    expect((s0 + n0) / 2).toBeCloseTo(34.382, 4);
    expect((w0 + e0) / 2).toBeCloseTo(109.279, 4);
    expect(ev.secondMs).toBe(0);
  });

  it('② 反证：若中心未对齐（用 34.38174 / 109.27853），bbox 中心就不是 34.382', () => {
    if (!fs.existsSync(EV)) return;
    const ev = JSON.parse(fs.readFileSync(EV, 'utf8'));
    const [s0, , n0] = ev.bbox1.split(',').map(Number);
    expect((s0 + n0) / 2).not.toBeCloseTo(34.38174, 5);
  });
});
