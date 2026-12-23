/**
 * B5140 —— **「重启后正常现象」对 `engine` 缓存是错话**
 *
 * 实测（本机）：
 * ```
 * smoke_prod 全绿 → 巡检两轮 → health.caches.engine = {hits:0, requests:0}
 * POST /api/calculate（未登录）        → 401
 * POST /api/calculate（探针账号登录后）→ 403 未持有「bazi/ziwei/qizheng/shenshu」模块授权
 * ```
 * 也就是说**本仓自带的任何命令都无法给 engine 缓存制造流量** —— 它只能在"持照用户做一次计算"
 * 或"人工兑换模块授权"之后才可判。原来那句 `（重启后正常现象）` 会让读者以为"再等一会儿就有了"。
 *
 * 附带记录一个探测坑：`curl 127.0.0.1:3000` 会走系统 `HTTP_PROXY`（本机 7897）⇒ 返回 **502 空体**；
 * 加 `--noproxy '*'` 才是 200。别把这个 502 当成"服务挂了"（B4901 同族：回环地址也会被代理劫持）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { classifyCacheHits } from '../../scripts/lib/ephemeris_cache_rules.mjs';

const zero = { hits: 0, requests: 0, size: 0, evicted: 0, maxBytes: 268435456 };

describe('B5140 结构性 na 必须写清"为什么它不会自己变好"', () => {
  it('① engine：na 文案点名「模块授权」，不再说"重启后正常现象"', () => {
    const r = classifyCacheHits(zero, 'engine');
    expect(r.level).toBe('na');
    expect(r.code).toBe('cache_no_traffic');
    expect(r.detail).toContain('模块授权');
    expect(r.detail).not.toContain('重启后正常现象');
  });

  it('② fengshui：na 文案点名「阴宅/阳宅分析请求」', () => {
    const r = classifyCacheHits(zero, 'fengshui');
    expect(r.detail).toContain('阴宅/阳宅');
  });

  it('③ 反证·其它缓存仍给通用说法（不能把"结构性"套到所有缓存上）', () => {
    const r = classifyCacheHits(zero, 'ephemeris');
    expect(r.detail).toContain('重启后第一笔请求');
    expect(r.detail).not.toContain('模块授权');
  });

  it('④ 反证·有流量时不再是 na（文案改动没有影响原判据）', () => {
    const r = classifyCacheHits({ hits: 3, requests: 5, size: 2, evicted: 0 }, 'engine');
    expect(r.level).not.toBe('na');
    expect(String(r.detail)).toContain('hits/req 3/5');
  });

  it('⑤ 证据留在源码注释里：501/403 的实测链与 --noproxy 坑', () => {
    const s = fs.readFileSync('scripts/lib/ephemeris_cache_rules.mjs', 'utf8');
    expect(s).toContain('B5140');
    expect(s).toContain('403');
    expect(s).toContain("--noproxy '*'");
  });
});
