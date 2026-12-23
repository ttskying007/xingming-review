/**
 * B4328 —— **只合并「道路 + 桥塔」**（水系不合，因为它是两段式取水的第二段/缓存命中）
 *
 * 依据一（8×8 交替冷点、乡村、互不重叠点位）：`PAR2 median 7,464ms` vs **`MERGED2 4,193ms`**（快 44%）。
 * 依据二（引擎 A/B，两个实例同 bbox）：
 * ```
 * box B：31.07s（两次独立） → 23.75s（合并，-24%），数据完全一致（roads 19 / bridges 4 / towers 63，score 72 相同）
 * box A：35.71s → 35.68s（无提速，但 **OFF 的桥塔查询失败**：bridges 0 / towers 0 →
 *        合并拿到 bridges 4 / towers 46）⇒ 合并**救回了数据**（sand 40 → 24，score 80 → 77）
 * ```
 * ⇒ 合并的收益不只是时间，还包括"少一次可能失败的请求"。
 *
 * B4327 的教训（水系必须排除）：引擎 `earlyWater` 与 fan-out 用水系是**同一个缓存键**，
 * 把水系塞进合并查询等于再查一次网络（实测更慢，已回退）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DEM = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4328 道路+桥塔合并', () => {
  it('① 开关默认开，`OSM_BUNDLE_ROADS_BT=0` 可回退（A/B 与回退用）', () => {
    expect(DEM).toContain('export const OSM_BUNDLE_ROADS_BT');
    expect(DEM).toContain("return v !== '0';");
    expect(DEM).toContain('if (!OSM_BUNDLE_ROADS_BT) return null;');
  });

  it('② 合并 ql 必须含道路白名单 + 桥/塔/铁路/建筑（缺一类就丢数据）', () => {
    const fn = DEM.slice(DEM.indexOf('export async function fetchOsmRoadsBundleMerged('));
    expect(fn).toContain('way["highway"~"^(motorway|trunk|primary');
    expect(fn).toContain('way["highway"]["bridge"]');
    expect(fn).toContain('node["power"="tower"]');
    expect(fn).toContain('way["railway"~"^(rail|light_rail)$"]');
    expect(fn).toContain('way["building"]["height"]');
    // 反证：不许把水系塞进来（B4327 已证明会更慢）
    expect(fn).not.toContain('natural"="water"');
  });

  it('③ 引擎：roads 与 bridgeTower 都走 bundle，且合并路径跳过 600ms 错峰', () => {
    expect(ENGINE).toContain('const roadsBundle = await fetchOsmRoadsBundleMerged({');
    expect(ENGINE).toContain('roadsBundle ? Promise.resolve({ ms: 0, v: roadsBundle.roads })');
    expect(ENGINE).toContain('if (roadsBundle) return { ms: 0, v: roadsBundle.bridgeTower };');
  });

  it('④ 回退：bundle 为 null 时仍走独立两次查询（含 stagger）', () => {
    expect(ENGINE).toContain('timed(fetchOSMRoads(centerLat, centerLng, osmNearRadius).catch(() => null))');
    expect(ENGINE).toContain('await new Promise((r) => setTimeout(r, BRIDGE_STAGGER_MS));');
  });

  it('⑤ 反证：合并失败必须 return null（不许抛或返回半成品）', () => {
    const fn = DEM.slice(DEM.indexOf('export async function fetchOsmRoadsBundleMerged('));
    expect(fn).toContain('if (!json || !Array.isArray(json.elements)) return null;');
  });
});
