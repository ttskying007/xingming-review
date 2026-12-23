/**
 * B3831d — 重 e2e 用例必须**零出站**（否则整片并行时会因外网抖动超时）
 *
 * 事故：`tests/engine/yin_m5_runner.test.ts` 的端到端用例没传 `prefetched`，
 * 引擎就会真去查 Overpass；本机实测上游 502 + 重试把它拖到 **30s 超时**（单跑 9s 侥幸通过）。
 * 处置：传"字段齐全的空 OSM 快照"（走 B3765 两段式复用分支）+ 显式 60s 超时。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('tests/engine/yin_m5_runner.test.ts', 'utf8');

describe('B3831d 阴宅 e2e 零出站', () => {
  it('锁1：所有 analyzeYinHouse 调用都带 prefetched 快照（含空数组字段）', () => {
    const calls = SRC.split('\n').filter((l) => l.includes('analyzeYinHouse('));
    expect(calls.length).toBeGreaterThan(0);
    for (const line of calls) {
      expect(line).toContain('hermeticOsm');
    }
    expect(SRC).toContain("osmWaterBodies: [], osmRoads: [], osmBridges: [], osmTowers: [], osmRailways: [], osmBuildings: [],");
    expect(SRC).toContain('satelliteCtx: null, osmFetchFailed: false, osmFailDetail:');
  });

  it('锁2：重 e2e 用例有显式超时（不靠全局 30s 擦边）', () => {
    expect(SRC).toContain("{ timeout: 60_000 }, async () => {");
  });
});
