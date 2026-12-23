/**
 * B4326 —— **三件套合并成一条 Overpass 查询**（1 次 fan-out，而不是 3 次）
 *
 * 实测（2026-11-11，8×8 交替冷点取中位数）：`PAR3 10,011ms` vs **`MERGED 6,569ms`**（快 35%），
 * 上游请求数 ÷3（每条查询都会在服务端 fan-out 到多镜像）。
 *
 * 语义保证（本锁重点）：
 *  - **解析层零改动**：合并结果按标签拆三份塞进 `OSM_BUNDLE_HINT`，再调三个既有函数（命中 hint 跳过网络）；
 *  - 拆分谓词与各自 ql 的**选择器一一对应**；
 *  - **失败即回退**：合并查询拿不到 ⇒ 返回 null，调用方照旧三次独立查询。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { splitMergedElements } from '../../../src/engine/fengshui/dem_client.ts';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
const CLIENT = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');

describe('B4326 合并查询 bundle', () => {
  it('① 拆分谓词与 ql 选择器一致（水系/道路/桥塔）', () => {
    const r = splitMergedElements([
      { tags: { natural: 'water' } },
      { tags: { waterway: 'stream' } },
      { tags: { landuse: 'reservoir' } },
      { tags: { highway: 'primary' } },
      { tags: { highway: 'footway' } },               // 不在白名单 ⇒ 不是 roads
      { tags: { highway: 'primary', bridge: 'yes' } }, // 桥：同时进 roads + bt
      { tags: { railway: 'rail' } },
      { tags: { power: 'tower' } },
      { tags: { building: 'yes', 'building:levels': '10' } },
      { tags: {} },
    ]);
    expect(r.water).toHaveLength(3);
    expect(r.roads).toHaveLength(2);          // primary + primary(bridge)；footway 排除
    // 桥塔=4：primary+bridge / railway=rail / power=tower / building（各自算一个元素）
    expect(r.bridgeTower).toHaveLength(4);
  });

  it('② 合并 ql 同时包含三类选择器（缺一类就丢数据）', () => {
    const fn = SRC.slice(SRC.indexOf('export async function fetchOsmBundleMerged('));
    expect(fn).toContain('way["natural"="water"]');
    expect(fn).toContain('way["highway"~"^(motorway|trunk|primary');
    expect(fn).toContain('way["highway"]["bridge"]');
    expect(fn).toContain('node["power"="tower"]');
    expect(fn).toContain('way["building"]["height"]');
  });

  it('③ hint 通道：一次性（取走即删）且在 finally 清空（防跨点位污染）', () => {
    expect(SRC).toContain("if (v) OSM_BUNDLE_HINT.delete(k);");
    expect(SRC).toMatch(/finally \{[\s\S]{0,300}OSM_BUNDLE_HINT\.delete\(bundleHintKey/);
    expect(SRC).toContain('export function __clearOsmBundleHintsForTest');
  });

  it('④ 三个取数点都先看 hint（缺一处就白合并）', () => {
    expect(SRC).toContain("takeBundleHint('water', lat, lng, r)");
    expect(SRC).toContain("takeBundleHint('road', lat, lng, r)");
    expect(SRC).toContain("takeBundleHint('bridgetower', lat, lng, radius)");
  });

  it('⑤ 反证：合并失败必须返回 null（调用方才能回退），不许抛或返回半成品', () => {
    const fn = SRC.slice(SRC.indexOf('export async function fetchOsmBundleMerged('));
    expect(fn).toContain('if (!json || !Array.isArray(json.elements)) return null;');
        /**
     * B4390 迁移（**按能力**）：实现从 "catch 里直接 return null" 改成
     * "catch 里把 json 置 null → 统一 `if (!json || !Array.isArray(json.elements)) return null;`"。
     * 能力不变：**解析/调用异常都必须回退 null**。
     */
    const catchIdx = fn.indexOf('} catch {');
    expect(catchIdx).toBeGreaterThan(0);
    expect(fn.slice(catchIdx, catchIdx + 80)).toContain('json = null');
    expect(fn.slice(catchIdx)).toContain('if (!json || !Array.isArray(json.elements)) return null;');   // 解析/调用异常也回退
  });

  it('⑥ 前端：先试 bundle，失败才走三次独立查询', () => {
    expect(CLIENT).toContain('fetchOsmBundleMerged(');
    expect(CLIENT).toContain('if (bundle) {');
    expect(CLIENT).toContain('} else {');
    expect(CLIENT).toContain('water = bundle.water; roads = bundle.roads; bridgeTower = bundle.bridgeTower;');
  });
});

describe('B4326b 合并路径不许写假 0ms', () => {
  it('⑦ bundle 成功时只标 slowest=merged，不写三个 0ms 分段', () => {
    const CLIENT2 = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');
    expect(CLIENT2).toContain("prefetchParts = { slowest: 'merged' };");
    expect(CLIENT2).not.toContain('waterMs: 0, roadsMs: 0, bridgeTowerMs: 0');
  });
});
