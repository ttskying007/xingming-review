/**
 * B3721 锁：**服务端完整报告缓存的上限要按实测内存定**
 *
 * 实测（`/api/health.memory`，10 个不同生辰）：
 *   heapUsed 92MB → 614MB（约 **52MB/条**；RSS 238MB → 1,221MB），V8 堆上限 **4,288MB**
 * 原 `maxEntries = 50` → 50 × 52MB ≈ 2.6GB（堆上限 61%），与 worker/baseChart 缓存叠加 → OOM 风险。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SERVER = () => fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');

/** 实测值（改这些数必须先重跑探针 `/api/health.memory`） */
const MB_PER_ENTRY = 52;
const HEAP_LIMIT_MB = 4288;

describe('B3721 服务端报告缓存容量', () => {
  it('锁1：条目上限 × 单条 heap 占用 ≤ 堆上限 25%（12 × 52MB = 624MB / 4288MB）', () => {
    const m = /const engineResultCache = createTtlCache<any>\((\d+),/.exec(SERVER());
    expect(m).toBeTruthy();
    const max = Number(m![1]);
    expect(max * MB_PER_ENTRY).toBeLessThanOrEqual(HEAP_LIMIT_MB * 0.25);
    expect(max).toBe(12);   // 实测选的数，不是随手改的
  });

  it('锁2：注释里写明实测依据（52MB/条 / 4,288MB 堆上限 / 6 与 12 条的平台值）', () => {
    const s = SERVER();
    expect(s).toContain('52MB/条');
    expect(s).toContain('4,288MB');
    expect(s).toContain('2.6GB');
    expect(s).toContain('479MB');   // 6 条的平台值
    expect(s).toContain('635MB');   // 12 条的平台值
  });

  it('锁3：内存可观测（/api/health.memory 含宿主内存，且不参与判定）', async () => {
    const { memoryHealth } = await import('../../server/health_extra.ts');
    const m = memoryHealth();
    expect(m).not.toBeNull();
    expect(m!.rssMb).toBeGreaterThan(0);
    expect(m!.maxHeapMb).toBeGreaterThan(100);
    // 宿主内存是分母：没有它就无法判断"RSS 1.9GB 是多是少"
    expect(m!.totalMemMb).toBeGreaterThan(512);
    expect(m!.freeMemMb).toBeGreaterThanOrEqual(0);
    const health = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(health).toContain('memory: memoryHealth()');
    const verify = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');
    expect(verify).not.toContain('memoryHealth');
  });
});
