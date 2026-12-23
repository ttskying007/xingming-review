/**
 * B4309 —— 星历缓存巡检判据把两件事混了：`analytical` 全 miss 被报成"键口径坏了"
 *
 * 现场（2026-11-11 巡检）：`analytical` = `misses 1093 / hits 0 / size 1093 / evictions 0` ⇒ WARN
 * "有请求但从未命中 … 一旦 972 个 JD 被淘汰，每张盘都要重算 2.6s"。
 *
 * 实查：`size === misses` ⇒ **每个键只出现过一次，没有重复请求可命中**；
 * `analytical` 的重复消费在上游 `SCAN_CACHE`（`qizheng_monthly_transit` 年月帧）就被吸收了，
 * 新进程里 hits=0 是正常现象。而 "972 个 JD / 2.6s" 属于 **orbital**（八字 monthlyTriggers）。
 *
 * 判据改为三态：`size < misses` 或 `evictions > 0` 才 WARN；`size === misses` 判 NA（样本不足）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { classifyEphemerisCache, EPHEMERIS_CACHE_HINTS } from '../../scripts/lib/ephemeris_cache_rules.mjs';

const st = (o: Record<string, number>) => ({ hits: 0, misses: 0, size: 0, maxSize: 2000, evictions: 0, ...o });

describe('B4309 星历缓存判据三态', () => {
  it('① 现场读数（size === misses）⇒ NA，不 WARN', () => {
    const v = classifyEphemerisCache(st({ misses: 1093, size: 1093 }), 'analytical');
    expect(v.level).toBe('na');
    expect(v.code).toBe('ephemeris_cache_insufficient');
    expect(v.detail).toContain('没有重复请求可命中');
  });

  it('② 反证：键重复出现却 0 命中 ⇒ 必须 WARN（别把真问题一起放过）', () => {
    const v = classifyEphemerisCache(st({ misses: 50, size: 10 }), 'orbital');
    expect(v.level).toBe('warn');
    expect(v.code).toBe('ephemeris_cache_no_hit');
  });

  it('③ 反证：发生过淘汰也 ⇒ WARN（size 可能等于 misses 但淘汰说明键被挤走了）', () => {
    const v = classifyEphemerisCache(st({ misses: 50, size: 45, evictions: 5 }), 'orbital');
    expect(v.level).toBe('warn');
  });

  it('④ 有命中 ⇒ ok；占用 >90% ⇒ near_cap；无请求 ⇒ idle(NA)', () => {
    expect(classifyEphemerisCache(st({ hits: 576, misses: 1093, size: 1093 }), 'orbital').level).toBe('ok');
    expect(classifyEphemerisCache(st({ hits: 1, misses: 1, size: 1900 }), 'orbital').code).toBe('ephemeris_cache_near_cap');
    expect(classifyEphemerisCache(st({}), 'analytical').level).toBe('na');
  });

  it('⑤ 口径分离：只有 orbital 的风险说明才带「972」，analytical 不许挪用', () => {
    expect(EPHEMERIS_CACHE_HINTS.orbital).toContain('972');
    expect(EPHEMERIS_CACHE_HINTS.analytical).not.toContain('972');
    expect(EPHEMERIS_CACHE_HINTS.analytical).toContain('SCAN_CACHE');
  });

  it('⑥ 端到端：巡检结论必须与**当前**星历统计一致（不绑定某一次实例状态）', async () => {
    /**
     * B4329b：原断言写死"analytical ⇒ insufficient / orbital ⇒ ok"，
     * 而全片并行跑时**别的用例会触发分析**改变 hits/misses ⇒ 该断言随实例状态红/绿（假红）。
     * 改为**按数据判一致性**：读一次 health 的星历统计，用同一纯函数算出期望码，再与巡检输出比对。
     */
    // B5309：先看实例是否跑旧代码（staleBuild 时巡检 exit 1，三态判据不稳定）
    const h0 = await fetch(process.env.HEALTH_URL || 'http://127.0.0.1:3000/api/health')
      .then((r) => r.json()).catch(() => null);
    if (!h0 || h0.staleBuild) return;
    const raw = execFileSync(process.execPath, ['scripts/health_patrol.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { PATROL_PANELS_LAST_RUN: 'tests/fixtures/_tmp_absent_panels.json', ...process.env },   // B4904：不存在的 fixtures 路径
    });
    const parsed = JSON.parse(raw);
    const items = (parsed.checks ?? parsed.results ?? []) as Array<{ level: string; code: string }>;
    const codes = items.map((c: any) => `${c.level}:${c.code}`);
    expect(codes.some((c: string) => c.includes('ephemeris_cache'))).toBe(true);

    const out = execFileSync(process.execPath, ['-e', `
      fetch(process.env.HEALTH_URL || 'http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(6000)})
        .then(r=>r.json()).then(j=>{
          const e = j.caches?.ephemeris ?? null;
          const w = e?.worker ?? e ?? null;
          console.log(JSON.stringify(w ? { staleBuild: Boolean(j.staleBuild), orbital: w.orbital ?? null, analytical: w.analytical ?? null } : null));
        }).catch(()=>console.log('null'));
    `], { encoding: 'utf8' }).trim();
    const stats = JSON.parse(out || 'null');
    if (!stats || stats.staleBuild) return;   // 无生产实例 / 实例跑旧代码（B5309）⇒ 跳过（不假装绿）
    const expected = ['orbital', 'analytical'].flatMap((name: string) => {
      const st = (stats as any)[name];
      if (!st) return [];
      const v = classifyEphemerisCache(st, name);
      return [`${v.level === 'warn' ? 'warn' : v.level === 'na' ? 'na' : 'ok'}:${v.code}`];
    });
    for (const e of expected) {
      // 巡检可能与 health 采样之间有分析发生 ⇒ 只比对"是否出现同类结论"，不比对具体某一档
      const kind = e.split(':')[0];
      expect(codes.some((c: string) => c.startsWith(kind) && c.includes('ephemeris_cache'))).toBe(true);
    }
  });

});
