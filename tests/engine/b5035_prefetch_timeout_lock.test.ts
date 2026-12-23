import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { capByTimeout, resolvePrefetchTimeoutMs } from '../../src/engine/fengshui/yin/prefetch_timeout';

/**
 * B5035 —— **有界预取：只提供机制，默认关闭**
 *
 * 决策 ⑥（"到 N 秒带已到手的部分提交"）此前读起来像要改数据流；
 * 实际上诚实化机制早就在：`null` ⇒ `buildYinPrefetchSnapshot()` 记 `osmFetchFailed/osmFailDetail`，
 * 引擎复用分支接受空数组且不重取。⇒ 只需给三次取数各套一个上限。
 *
 * **默认 `VITE_YIN_PREFETCH_TIMEOUT_MS = 0` ⇒ 不限制 ⇒ 与引入前逐字等价。**
 */

describe('B5035 有界预取（默认关）', () => {
  it('① `0` / 非数字 / 负数 ⇒ 0（不限制，行为不变）', () => {
    for (const v of [0, '0', '', null, undefined, -5, 'abc']) {
      expect(resolvePrefetchTimeoutMs(v)).toBe(0);
    }
  });

  it('② 合法值夹取在 [500, 120000]', () => {
    expect(resolvePrefetchTimeoutMs(1)).toBe(500);
    expect(resolvePrefetchTimeoutMs(6000)).toBe(6000);
    expect(resolvePrefetchTimeoutMs(999999)).toBe(120_000);
  });

  it('③ `ms<=0` ⇒ 原样返回同一个 Promise（零开销、零行为变化）', () => {
    const p = Promise.resolve([1, 2, 3]);
    expect(capByTimeout(p, 0)).toBe(p);
  });

  it('④ 超时 ⇒ **null**（不是空数组：空数组会被引擎读成"这里确实没有"）', async () => {
    const slow = new Promise<number[]>((r) => setTimeout(() => r([1]), 200));
    expect(await capByTimeout(slow, 20)).toBeNull();
  });

  it('⑤ 未超时 ⇒ 原值；reject ⇒ null（沿用旧语义）', async () => {
    expect(await capByTimeout(Promise.resolve([1]), 500)).toEqual([1]);
    expect(await capByTimeout(Promise.reject(new Error('x')), 500)).toBeNull();
  });

  it('⑥ 接线：三件套与 bundle 都套了上限，且上限来自 VITE_ 变量', () => {
    const s = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');
    /**
     * B5038：**不能**用动态 key（`viteEnvValue('KEY')`）—— 本文件在懒加载 chunk 里，
     * 动态 key 读不到（实测上限恒 0、prefetch 60s）。必须字面量成员访问。
     */
    expect(s).toContain('import.meta.env?.VITE_YIN_PREFETCH_TIMEOUT_MS');
    expect(s).toContain('capByTimeout(fetchOsmBundleMerged(');
    for (const f of ['capByTimeout(fetchOSMWaterBodies(', 'capByTimeout(fetchOSMRoads(', 'capByTimeout(fetchOSMBridgesTowers(']) {
      expect(s.includes(f), `缺 ${f}`).toBe(true);
    }
  });
});
