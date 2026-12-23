/**
 * B5141 —— **把"结构性 na"变成"真判据"**（B5140 的直接后续）
 *
 * B5140 记下的事实：`engine` 缓存命中率**永远得不到结论** —— 巡检报 `hits/req 0/0`，
 * 而我们的任何命令都造不出流量：`/api/calculate` 未登录 401、探针账号登录后 **403 无模块授权**。
 * 一个永远不判的判据等于没有判据。
 *
 * 本批：复用仓库既有的"**自签令牌 + `grants:[{module:'mingli'}]`**"写法
 * （`scripts/audit_calc_segments.mjs` 早就这么干），连做两次相同计算 ⇒ 第 2 次必须命中。
 * 并接进 `smoke_prod`（发布后必跑），于是这条判据从此**每次部署都会真的判一次**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { judgeCacheWarm } from '../../scripts/warm_engine_cache.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
const SRC = fs.readFileSync('scripts/warm_engine_cache.mjs', 'utf8');

const st = (requests: number, hits: number, size: number) => ({ requests, hits, size });

describe('B5141 engine 缓存实算判据', () => {
  it('① 命中 ⇒ ok（缓存真的在工作）', () => {
    const j = judgeCacheWarm(st(0, 0, 0), st(2, 1, 1));
    expect(j.verdict).toBe('ok');
    expect(j.code).toBe('cache_working');
    expect(j.dReq).toBe(2);
    expect(j.dHit).toBe(1);
  });

  it('② 反证·有流量却 0 命中 ⇒ fail（这是真缺陷：键不稳定/写入被跳过）', () => {
    const j = judgeCacheWarm(st(0, 0, 0), st(2, 0, 2));
    expect(j.verdict).toBe('fail');
    expect(j.code).toBe('no_hit_with_traffic');
  });

  it('③ 反证·请求没到 ⇒ skip（先修通道，不下缓存结论）', () => {
    const j = judgeCacheWarm(st(5, 3, 2), st(5, 3, 2));
    expect(j.verdict).toBe('skip');
    expect(j.code).toBe('no_traffic_reached');
    expect(j.detail).toContain('鉴权');
  });

  it('④ 反证·基线非零时按**增量**判（不能拿历史 hits 冒充本次命中）', () => {
    // 基线已经有 10 次请求 / 9 次命中；本次 +2 请求 +0 命中 ⇒ 仍然 fail
    const j = judgeCacheWarm(st(10, 9, 3), st(12, 9, 3));
    expect(j.verdict).toBe('fail');
    expect(j.dReq).toBe(2);
    expect(j.dHit).toBe(0);
  });

  it('⑤ 接线：npm script 在位 + `smoke_prod` 会真的调用它（且可跳过）', () => {
    expect(PKG.scripts['audit:warm-engine-cache']).toContain('scripts/warm_engine_cache.mjs');
    expect(SMOKE).toContain('scripts/warm_engine_cache.mjs');
    expect(SMOKE).toContain("SMOKE_SKIP_WARM === '1'");
    expect(SMOKE).toContain('engine 缓存实算');
  });

  it('⑥ 口径：脚本自己说明"要用自签令牌、不走系统代理"，且 fail 才 exit 1', () => {
    expect(SRC).toContain('grants');
    expect(SRC).toContain('mingli');
    expect(SRC).toContain('HTTP_PROXY');
    expect(SRC).toContain("process.exit(j.verdict === 'fail' ? 1 : 0)");
  });
});
