/**
 * B1268：OSM 乡村要素召回锁（水系 ditch/drain + 道路 service/track）
 *
 * 用户反馈（2026-09-30 阴宅批次）：「实际的路、水识别都有问题……田地道路网格
 * 识别不到」「河道隐约可见但没高亮」。审计结论（诚实化）：
 *  - 3D 箭头场/水形识别（玉带/割脚/明堂水等）引擎层 B1198-B1229 已实装，
 *    非功能空白；
 *  - 实锤断点在**数据拉取查询**：dem_client 的 Overpass 查询
 *    ① 水系缺 `waterway=ditch|drain`——乡村灌渠/排水沟是乡村墓址主要水形态，
 *      在 OSM 大多标 ditch，此前全被漏拉；
 *    ② 道路缺 `service|track`——田路/机耕道/墓园小路全被漏拉。
 *  本锁钉死：查询串必须含四类新增要素 + ditch/drain 归型 stream +
 *  service/track 归型 OSMRoad.type（防回退）。
 * 模式沿用 b1246：唯一坐标防 OSM_CACHE 命中 + fetch stub。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

function overpassJson(elements: unknown[]): unknown {
  return { elements };
}

const ditchElement = {
  type: 'way',
  tags: { waterway: 'ditch', name: '灌渠' },
  geometry: [
    { lat: 31.1011, lon: 104.2011 },
    { lat: 31.1021, lon: 104.2021 },
    { lat: 31.1031, lon: 104.2031 },
  ],
};
const trackElement = {
  type: 'way',
  tags: { highway: 'track', name: '机耕道' },
  geometry: [
    { lat: 31.1012, lon: 104.2012 },
    { lat: 31.1022, lon: 104.2022 },
  ],
};
const serviceElement = {
  type: 'way',
  tags: { highway: 'service' },
  geometry: [
    { lat: 31.1013, lon: 104.2013 },
    { lat: 31.1023, lon: 104.2023 },
  ],
};

function capturedBodies(mock: { mock: { calls: unknown[][] } }): string[] {
  return mock.mock.calls.map((c: unknown[][]) => String((c[1] as { body?: unknown })?.body ?? JSON.stringify(c[1] ?? '')));
}

describe('B1268 OSM 乡村要素召回锁（ditch/drain + service/track）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('水系查询串必须含 ditch 与 drain（乡村灌渠/排水沟）', async () => {
    const { fetchOSMWaterBodies } = await import('../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(overpassJson([ditchElement])), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchOSMWaterBodies(31.1011, 104.2011, 2000);
    expect(result).not.toBeNull();
    const bodies = capturedBodies(fetchMock).join('\n');
    // body 为 JSON.stringify({ql})，查询串引号已转义为 \" —— 断言转义形态
    expect(bodies).toContain('waterway\\\"=\\\"ditch\\\"');
    expect(bodies).toContain('waterway\\\"=\\\"drain\\\"');
  });

  it('ditch/drain 元素归型 stream（线状细流，3D 细带渲染）', async () => {
    const { fetchOSMWaterBodies } = await import('../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(overpassJson([ditchElement])), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchOSMWaterBodies(31.1011, 104.2011, 2000);
    expect(result).toHaveLength(1);
    expect(result![0].type).toBe('stream');
    expect(result![0].name).toBe('灌渠');
  });

  it('道路查询串必须含 service 与 track（田路/机耕道/墓园小路）', async () => {
    const { fetchOSMRoads } = await import('../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(overpassJson([trackElement, serviceElement])), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchOSMRoads(31.1012, 104.2012, 2000);
    expect(result).not.toBeNull();
    const bodies = capturedBodies(fetchMock).join('\n');
    // B2757：锚放宽为语义等价——service/track 均在 highway 正则类内（实现串
    //   ...residential|unclassified|service|track|path|footway... 与旧串
    //   ...|service|track) 语义一致；track 后已扩展 path 等类型，旧锚子串过严）
    expect(bodies).toMatch(/\|service\|track/);
    expect(bodies).toContain('highway');
  });

  it('track/service 元素归型 OSMRoad.type（非 other，防道路被降级丢弃）', async () => {
    const { fetchOSMRoads } = await import('../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(overpassJson([trackElement, serviceElement])), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchOSMRoads(31.1012, 104.2012, 2000);
    expect(result).toHaveLength(2);
    const types = result!.map((r) => r.type).sort();
    expect(types).toEqual(['service', 'track']);
  });

  it('水系归型回归：river/stream/canal 原语义不变（防新分支污染）', async () => {
    const { fetchOSMWaterBodies } = await import('../../src/engine/fengshui/dem_client.js');
    const el = (waterway: string, lat: number) => ({
      type: 'way',
      tags: { waterway },
      geometry: [{ lat, lon: 104.2051 }, { lat: lat + 0.001, lon: 104.2052 }],
    });
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(overpassJson([el('river', 31.1051), el('stream', 31.1052), el('canal', 31.1053)])), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchOSMWaterBodies(31.1051, 104.2051, 2000);
    expect(result!.map((r) => r.type)).toEqual(['river', 'stream', 'canal']);
  });
});
