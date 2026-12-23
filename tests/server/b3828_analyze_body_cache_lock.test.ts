/**
 * B3828 — 完整分析缓存"已序列化的响应体"，命中不再 stringify / 不再复制 47MB 对象
 *
 * 实测：一份完整响应 20.1MB，`JSON.stringify` **100–127ms / 38MB 瞬时分配**；
 * 命中路径原来是「spread 复制 47MB → slim → 再 stringify」。
 * 现在未命中只序列化一次（响应与缓存共用），命中直接发字符串；缓存占用 47MB(对象) → 38MB(字符串)。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createTtlCache } from '../../server/engine_cache';

const SERVER = fs.readFileSync('server.ts', 'utf8');

describe('B3828 分析响应体缓存', () => {
  it('锁1：命中直接发送预序列化串（0 次 stringify），`_perf.cache` 由占位符就地替换', () => {
    /**
     * B4227 迁移（**锁能力不锁字面量**）：缓存条目类型从 `{json,gzip?,etag?}` 扩成
     * `{json,gzip?,gzipHit?,etag?}`，命中文本改为 `canonJson(entry.json)` 归一
     * （旧条目 `__HIT__` / 误标 miss 都要归到 hit）。判据不变：命中体必须**取自缓存串**。
     */
    expect(SERVER).toMatch(/const cached = getCached\(cacheKey\) as \{ bodies\?: Record<string, \{ json: string;/);
    expect(SERVER).toContain("if (cached?.bodies?.[variant]) {");
    // `/api/analyze` 侧把归一并成两行 replace（`__HIT__` 与误标 miss 都归到 hit）
    expect(SERVER).toContain('const hitBody = entry.json');
    expect(SERVER).toContain(".replace(/\"cache\":\"__HIT__\"/g, '\"cache\":\"hit\"')");
    // `/api/calculate` 走共用的 serveReportBody，用 canonJson()
    expect(SERVER).toContain('const hitJson = canonJson(entry.json);');
    expect(SERVER).toContain("res.type('application/json');");
    // 反证：命中分支里不许再出现 res.json(...)（那会再 stringify 一次 20MB）
    const hitStart = SERVER.indexOf('if (cached?.bodies?.[variant]) {');
    const hitEnd = SERVER.indexOf('return res.send(hitBody);', hitStart);
    const hitBlock = SERVER.slice(hitStart, hitEnd);
    expect(hitBlock).not.toContain('res.json(');
    expect(hitBlock).not.toContain('slimReportForResponseWith');
  });

  it('锁2：未命中只序列化一次，并把显式字节传给缓存（避免再估一次）', () => {
    expect(SERVER).toContain("const slimmed = slimReportForResponseWith(report, { keepBaziReadings: keepReadings });");
    /**
     * B4227 迁移：未命中的**规范文本**改名为 `canonBody`（标 `hit`），响应再就地改成 `miss`。
     * 判据不变：一次 `JSON.stringify` 供响应与缓存共用。
     */
    expect(SERVER).toContain("const canonBody = JSON.stringify({ ...(slimmed as object), _perf: {");
    // B3829/B3830：写入的值是 `{json, etag, gzip?}`，字节数显式传入（不再让缓存自己 stringify）
    // B4227：缓存只存规范文本 + ETag（gzip 在命中路径按需生成，见 b3829 迁移）
    expect(SERVER).toContain('setCache(cacheKey, { bodies: { ...prevBodies, [variant]: { json: canonBody, etag: missTag } } }, entrySize);');
    // 两种变体（含/不含 ancientReadings）分别缓存，互不覆盖
    expect(SERVER).toContain("const variant = keepReadings ? 'readings' : 'slim';");
  });

  it('锁3（行为）：`set(key, data, bytes)` 显式字节优先于估算，且不被同名参数遮蔽', () => {
    const c = createTtlCache<string>(10, 60_000, { maxBytes: 1000 });
    c.set('a', 'x'.repeat(10), 400);   // 显式 400（不是 20）
    expect(c.stats().bytes).toBe(400);
    c.set('b', 'y'.repeat(10), 400);
    // 两条 800 ≤ 1000 都留着
    expect(c.size()).toBe(2);
    c.set('c', 'z'.repeat(10), 400);
    // 第三条会触发淘汰（1200 > 1000）
    expect(c.size()).toBe(2);
    expect(c.stats().evicted).toBeGreaterThanOrEqual(1);
  });

  it('锁4：缓存统计口径仍可读（bytes/maxBytes/evicted 不被新签名破坏）', () => {
    const src = fs.readFileSync('server/engine_cache.ts', 'utf8');
    expect(src).toContain('set(key: string, data: T, explicitBytes?: number): void;');
    // B4314：`stats()` 增了 `size`（区分"无重复请求"与"键不稳定"）⇒ 锁**能力**：五个原字段必须都在
    const statsLine = src.split(String.fromCharCode(10)).find((l) => l.includes('stats():')) ?? '';
    for (const f of ['hits', 'requests', 'bytes', 'evicted', 'maxBytes']) {
      expect(statsLine, `stats() 缺 ${f}`).toContain(`${f}: number`);
    }
  });
});
