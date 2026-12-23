/**
 * B4225 — 同一件事在飞时不要再发一次（通用单飞去重）
 *
 * ## 起点
 * 3D 探针实测缓存计数器（累计值）：`12 块 → 网络 18 次`、`36 块 → 40 次`
 * —— 两次并发的贴图合成（地形重建会再触发一次）把**同一批瓦片各取了一遍**；
 * `loadSatelliteTileImage` 只有"内存→IDB→网络"，**没有在飞去重**。
 *
 * ## 处置
 * `src/utils/single_flight.ts` 的 `createSingleFlight()`：同 key 并发只执行一次，
 * `reused` 标记谁复用了，**失败也清理**（一次网络错误不许把该 URL 永久卡成"在飞"）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createSingleFlight } from '../../src/utils/single_flight.ts';

const ENGINE = readFileSync(new URL('../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts', import.meta.url), 'utf8');

describe('B4225 锁1：并发去重', () => {
  it('同 key 并发 5 次 ⇒ fn 只跑 1 次，5 个调用者拿到同一结果，只有第 1 个 reused=false', async () => {
    const flight = createSingleFlight<string, number>();
    let calls = 0;
    const fn = async () => { calls += 1; await new Promise((r) => setTimeout(r, 20)); return 42; };
    const runs = [flight.run('a', fn), flight.run('a', fn), flight.run('a', fn), flight.run('a', fn), flight.run('a', fn)];
    expect(runs.filter((r) => r.reused).length).toBe(4);
    expect(runs[0].reused).toBe(false);
    const values = await Promise.all(runs.map((r) => r.promise));
    expect(values).toEqual([42, 42, 42, 42, 42]);
    expect(calls).toBe(1);
    expect(flight.size()).toBe(0);
  });

  it('反证：若不去重，同样 5 次并发会是 5 次调用（用独立实例分组验证计数语义）', async () => {
    let calls = 0;
    const fn = async () => { calls += 1; await new Promise((r) => setTimeout(r, 10)); return 1; };
    // 每次用**新实例**（等价于"没有共享去重"）⇒ 调用数等于并发数
    await Promise.all([createSingleFlight<string, number>().run('a', fn).promise,
      createSingleFlight<string, number>().run('a', fn).promise]);
    expect(calls).toBe(2);
  });

  it('结算之后再调用 ⇒ 重新执行（缓存不是本组件的职责）', async () => {
    const flight = createSingleFlight<string, number>();
    let calls = 0;
    const fn = async () => { calls += 1; return calls; };
    expect(await flight.run('a', fn).promise).toBe(1);
    expect(await flight.run('a', fn).promise).toBe(2);
    expect(calls).toBe(2);
    expect(flight.size()).toBe(0);
  });
});

describe('B4225 锁2：失败也要清理（否则一次错误永久卡死）', () => {
  it('reject 后 size 归零，下一次能重试成功', async () => {
    const flight = createSingleFlight<string, string>();
    let attempt = 0;
    const fn = async () => { attempt += 1; if (attempt === 1) throw new Error('boom'); return 'ok'; };
    await expect(flight.run('k', fn).promise).rejects.toThrow('boom');
    expect(flight.size()).toBe(0);
    expect(await flight.run('k', fn).promise).toBe('ok');
    expect(attempt).toBe(2);
  });

  it('并发两次都失败 ⇒ 两个调用者都拿到 rejection（不是只有一个）', async () => {
    const flight = createSingleFlight<string, string>();
    const fn = async () => { throw new Error('net'); };
    const a = flight.run('k', fn);
    const b = flight.run('k', fn);
    expect(b.reused).toBe(true);
    await expect(a.promise).rejects.toThrow('net');
    await expect(b.promise).rejects.toThrow('net');
    expect(flight.size()).toBe(0);
  });

  it('同步抛出也被包成 rejection（不许把异常漏到调用栈上）', async () => {
    const flight = createSingleFlight<string, string>();
    const r = flight.run('k', (() => { throw new Error('sync'); }) as () => Promise<string>);
    await expect(r.promise).rejects.toThrow('sync');
    expect(flight.size()).toBe(0);
  });
});

describe('B4225 锁3：不同 key 互不影响', () => {
  it('3 个 key 并发 ⇒ 各自跑一次，慢的不会拖住快的', async () => {
    const flight = createSingleFlight<string, string>();
    const calls: string[] = [];
    const mk = (k: string, ms: number) => async () => { calls.push(k); await new Promise((r) => setTimeout(r, ms)); return k; };
    const all = Promise.all([
      flight.run('slow', mk('slow', 40)).promise,
      flight.run('fast', mk('fast', 5)).promise,
      flight.run('mid', mk('mid', 20)).promise,
    ]);
    expect(flight.size()).toBe(3);
    expect(await all).toEqual(['slow', 'fast', 'mid']);
    expect(calls.sort()).toEqual(['fast', 'mid', 'slow']);
  });
});

describe('B4225 锁4：3D 引擎接线（在飞去重 + 自证计数）', () => {
  it('取图入口先查内存，再走去重，最后才进 uncached', () => {
    expect(ENGINE).toContain('private satTileFlight = createSingleFlight<string, CanvasImageSource | null>();');
    expect(ENGINE).toContain('const { promise, reused } = this.satTileFlight.run(url, () => this.loadSatelliteTileImageUncached(url));');
    expect(ENGINE).toContain('if (reused) this.satTileInflightHits += 1;');
    expect(ENGINE).toContain('private async loadSatelliteTileImageUncached(url: string)');
  });

  it('复用命中数进自证面（与缓存命中分开：复用 ≠ 命中缓存）', () => {
    expect(ENGINE).toContain('inflightHits?: number');
    expect(ENGINE).toContain('inflightHits: this.satTileInflightHits');
    expect(ENGINE).toContain('在飞复用 ${this.satTileInflightHits}');
  });

  it('反证：入口不许自己再 fetch（否则等于绕过去重）', () => {
    const at = ENGINE.indexOf('private async loadSatelliteTileImage(url: string)');
    const body = ENGINE.slice(at, ENGINE.indexOf('private async loadSatelliteTileImageUncached', at));
    expect(body).not.toContain('fetchNetwork');
  });
});
