/**
 * B5120 —— 后台「限流快照」漏了最贵的那个桶（`roundtable`）
 *
 * 现场（2026-11-26）：`server/middleware/rateLimit.ts` 里 `RATE_LIMIT_DESC` 的注释写
 * 「与 RATE_LIMITS 同步维护，供管理页只读展示」，而实际：
 * - `RATE_LIMITS` **11 个桶**（含 `roundtable`：AI 圆桌，多 LLM 调用，6 次/分钟）
 * - `RATE_LIMIT_DESC` **10 条**（漏 `roundtable`）
 * ⇒ 运维在后台看不到这个**最贵**的限流桶。
 *
 * 与 B5119（端点清单把有鉴权的标成无鉴权）是同一类：**手工维护的清单迟早漂移**。
 * 本锁把两份数据**逐键 + 逐值**对拍（都从源码静态解析，不改运行时 API）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/middleware/rateLimit.ts', 'utf8');

/** 从 `RATE_LIMITS` 解析 `{ key, windowMs, max }` */
function parseBuckets(): { k: string; w: number; mx: number }[] {
  return [...SRC.matchAll(/^ {2}(\w+): createRateLimiter\(\{\s*windowMs:\s*([\d_]+),\s*max:\s*(\d+)/gm)]
    .map((m) => ({ k: m[1], w: Number(m[2].replace(/_/g, '')), mx: Number(m[3]) }));
}

/** 从 `RATE_LIMIT_DESC` 解析 `key → N 次/分钟` */
function parseDescs(): Map<string, number> {
  return new Map([...SRC.matchAll(/^ {2}(\w+): '(\d+) 次\/分钟/gm)].map((m) => [m[1], Number(m[2])]));
}

describe('B5120 限流快照必须与 RATE_LIMITS 一致', () => {
  it('① 解析前提成立（两份都解析出来了，不是空对空）', () => {
    expect(parseBuckets().length).toBeGreaterThanOrEqual(10);
    expect(parseDescs().size).toBeGreaterThanOrEqual(10);
  });

  it('② 键集合必须完全相同（漏一个桶 = 运维看不到它）', () => {
    const buckets = parseBuckets().map((b) => b.k).sort();
    const descs = [...parseDescs().keys()].sort();
    expect(descs, `只在一侧存在：${buckets.filter((k) => !descs.includes(k)).concat(descs.filter((k) => !buckets.includes(k))).join(', ')}`)
      .toEqual(buckets);
  });

  it('③ 每条 `N 次/分钟` 必须等于 `max × 60000 / windowMs`（数值也不许漂）', () => {
    const descs = parseDescs();
    const bad = parseBuckets()
      .map((b) => ({ k: b.k, want: Math.round(b.mx * 60_000 / b.w), got: descs.get(b.k) }))
      .filter((x) => x.got !== x.want);
    expect(bad, `数值不一致：${bad.map((x) => `${x.k}（快照 ${x.got} vs 实际 ${x.want}）`).join(', ')}`).toEqual([]);
  });

  it('④ 本批修的那条：`roundtable` 必须在快照里（6 次/分钟）', () => {
    const d = parseDescs();
    expect(d.has('roundtable'), '圆桌会议桶没进快照').toBe(true);
    expect(d.get('roundtable')).toBe(6);
    // 且它确实是独立桶（不复用 geo）—— 源码里应有 roundtable 的 createRateLimiter
    expect(SRC).toMatch(/^ {2}roundtable: createRateLimiter\(/m);
  });

  it('⑤ 反证·不是靠“把快照删空”通过的：最贵与最宽的两个桶都还在', () => {
    const d = parseDescs();
    expect(d.get('aiDiagnose')).toBe(3);   // 最严（多步 LLM）
    expect(d.get('tiles')).toBe(600);      // 最宽（瓦片）
  });
});
