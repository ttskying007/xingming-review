/**
 * B3827 — "一次完整分析的内存代价"要有可复跑的探针
 *
 * B3825/B3826 量到了"缓存占多少（≈47MB/条）"，但每分析 RSS 仍 +230~380MB。
 * 这批把"过程性分配"也变成可复跑的数：冷/暖 × gzip/identity 四种口径，落盘证据。
 *
 * 本锁固定：①探针存在且口径齐全（gzip/identity、冷/暖、RSS 前后与峰值）；
 * ②证据文件里的关键观察（响应 ~19MB；暖命中 <1s 而冷算 5s 级；engine 缓存 ~230MB ≈ 5 条）。
 * **不断言绝对毫秒**——机器负载会影响（本项目多次踩：性能断言只做相对比较）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = fs.readFileSync('scripts/probe_analyze_memory.mjs', 'utf8');

describe('B3827 分析内存探针', () => {
  it('锁1：探针口径（gzip/identity、warm、RSS 前后与峰值、缓存占用）', () => {
    expect(PROBE).toContain("for (const enc of encs) runs.push(await runOne('cold', enc));");
    expect(PROBE).toContain("if (warm) for (const enc of encs) runs.push(await runOne('warm', enc));");
    expect(PROBE).toContain('rssBeforeMb: before.rssMb');
    expect(PROBE).toContain('peakRssMb: after.peakRssMb');
    expect(PROBE).toContain("fs.writeFileSync('docs/evidence/_tmp_b3827_analyze_memory.json'");
    expect(PROBE).toContain("'Accept-Encoding': enc");
  });

  it('锁2：证据文件结构完整（4 次运行 / 缓存占用 / 内存快照）', () => {
    const p = 'docs/evidence/_tmp_b3827_analyze_memory.json';
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      runs: Array<{ kind: string; enc: string; status: number; bytes: number; ms: number; peakRssMb: number }>;
      cachesMb: { engine: number };
      memory: { peakRssMb: number };
    };
    expect(ev.runs.length).toBe(4);
    expect(ev.runs.map((r) => `${r.kind}/${r.enc}`).sort()).toEqual(['cold/gzip', 'cold/identity', 'warm/gzip', 'warm/identity']);
    for (const r of ev.runs) {
      expect(r.status).toBe(200);
      expect(r.bytes).toBeGreaterThan(10 * 1024 * 1024);   // 响应 ~19MB
      expect(r.peakRssMb).toBeGreaterThan(300);
    }
    expect(typeof ev.cachesMb.engine).toBe('number');
    expect(ev.memory.peakRssMb).toBeGreaterThan(300);
  });

  it('锁3：暖命中明显快于冷算（相对比较，不断言绝对值）', () => {
    const p = 'docs/evidence/_tmp_b3827_analyze_memory.json';
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as { runs: Array<{ kind: string; enc: string; ms: number }> };
    const colds = ev.runs.filter((r) => r.kind === 'cold').map((r) => r.ms);
    const warms = ev.runs.filter((r) => r.kind === 'warm').map((r) => r.ms);
    const minCold = Math.min(...colds);
    const minWarm = Math.min(...warms);
    expect(minWarm).toBeLessThan(minCold / 2);   // 暖命中至少快一倍
  });

  it('锁4：engine 缓存占用受 256MB 上限约束（≈5 条 × 47MB）', () => {
    const p = 'docs/evidence/_tmp_b3827_analyze_memory.json';
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as { cachesMb: { engine: number } };
    expect(ev.cachesMb.engine).toBeLessThanOrEqual(256);
    expect(ev.cachesMb.engine).toBeGreaterThan(100);  // 确实积累了几条
  });
});
