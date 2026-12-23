/**
 * B4318 —— 「把 building 子查询拆成两条并行查询」被**公平 A/B 否证**，已回退（本锁防它无声复活）
 *
 * 起因（单点测量）：秦始皇陵 2km 框
 * ```
 * 合并查询（light + building）   9,698 ms   元素 10
 * 仅 light（不含 building）      1,342 ms   元素  8
 * 仅 building（radius/3）          665 ms   元素  1–2
 * ```
 * ⇒ 以为 building 子查询吃掉 8.3 秒，于是改成两条并行查询。
 *
 * 反证（**8×8 交替冷点**，同一代理，取中位数）：
 * ```
 * SPLIT（两条并行）  [7658,2141,2805,5492,3597,1554,2218,2233]  median 2,805 ms
 * COMBINED（一条）   [2076,1403,2658,2301,1803,2166,1690,1011]  median 2,076 ms
 * ```
 * ⇒ 拆分**更慢 35%**（两条并行在服务端限流下排队 + 多一次 Overpass 往返）。
 * 那次 9.7s 是**离群值**（与 B4312 的"41.9s"同一类陷阱：单次测量当结论）。
 *
 * 结论：**回退**，`fetchOSMBridgesTowers` 仍用单条合并查询 + B4237 失败时 lightQuery 重试。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
const FN = (() => {
  const i = SRC.indexOf('async function fetchOSMBridgesTowers_uncached(');
  const j = SRC.indexOf('export async function', i + 10);
  return SRC.slice(i, j > i ? j : i + 12000);
})();

describe('B4318 桥塔查询拆分已被否证并回退', () => {
  it('① 不再有独立的 buildingsQuery / Promise.all 双查询', () => {
    expect(FN).not.toContain('const buildingsQuery = `');
    expect(FN).not.toContain('postOverpassQuery(buildingsQuery');
  });

  it('② 主查询仍是"合并查询"（含 building 子查询），light 仍只用于失败重试', () => {
    expect(FN).toContain('way["building"]["height"]${bbBld}');
    // B4326：该行改为"先看合并查询的 hint，未命中才发网络" ⇒ 锁**能力**：
    // 仍是单条合并查询（query），未命中 hint 时依然走 postOverpassQuery(query)
    expect(FN).toContain('postOverpassQuery(query, controller.signal)');
    expect(FN).toContain("takeBundleHint('bridgetower', lat, lng, radius)");
    expect(FN).toContain('json = await postOverpassQuery(lightQuery, c2.signal)');
  });

  it('③ 反证：lightQuery 本身仍不含 building（否则"只舍建筑"的重试语义就没了）', () => {
    const s = FN.indexOf('const lightQuery = `');
    const e = FN.indexOf('`;', s);
    expect(FN.slice(s, e)).not.toContain('way["building"]');
  });

  it('④ 行为：数据完整性未被回退影响（桥/塔/铁路/建筑四项都在解析里）', () => {
    for (const k of ['bridges', 'towers', 'railways', 'buildings']) {
      expect(FN).toContain(`const ${k}: `);
    }
  });
});
