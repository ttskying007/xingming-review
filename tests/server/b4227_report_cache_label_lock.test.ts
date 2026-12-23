/**
 * B4227 — `_perf.cache` 标签在 **gzip 路径**下是错的（`__HIT__` 泄漏 / 命中标成 miss）
 *
 * ## 现场（2026-11-10，`POST /api/calculate` 命中）
 * 原始响应体里：`"_perf":{"compileMs":8773,"cache":"__HIT__",…}`
 * 根因：缓存里存的是**模板串**（`__HIT__` 占位），而 **B3829 的"预压 gzip"压的就是模板串**；
 * 命中路径 `entry.json.replace(...)` 只改了明文那一份 ⇒
 * **带 `Accept-Encoding: gzip` 的客户端（=所有真实浏览器）永远看到 `__HIT__`**。
 * 而 `BottomBar` 正是靠 `_perf.cache === 'hit'` 显示「·缓存」⇒ B3829 之后这个标记再没亮过。
 * `/api/analyze` 侧是另一种错法：命中时发的是**上次未命中**压的包（标着 `miss`）。
 *
 * ## 处置
 * 缓存的**规范文本统一标 `hit`**；未命中响应发送前把 `hit` 就地改成 `miss`；
 * 命中路径只复用 `gzipHit`（明确压自命中文本），旧条目里的 `__HIT__` 读取时归一。
 */
import { describe, expect, it } from 'vitest';
import { gzipSync, gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const SERVER = readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');

describe('B4227 锁1：源码口径（不许再把占位符压进 gzip）', () => {
  it('serveReportBody 有归一工具，且命中/未命中分别用 canonJson / missJson', () => {
    expect(SERVER).toContain('const canonJson = (s: string) => s.replace(TEMPLATE_RE, CANON);');
    expect(SERVER).toContain("const missJson = (s: string) => canonJson(s).replace(HIT_LABEL_RE, '\"cache\":\"miss\"')");
    expect(SERVER).toContain('const hitJson = canonJson(entry.json);');
    // 未命中：先改标、再压、再发（顺序不能反）
    const i = SERVER.indexOf('const missText = missJson(body);');
    const j = SERVER.indexOf("send(missText, gz, etag, 'miss');", i);
    expect(j).toBeGreaterThan(i);
    expect(SERVER.slice(i, j)).toContain('zlib.gzipSync(Buffer.from(missText');
  });

  it('反证：不许再把模板串直接压/发（那正是本批的 bug）', () => {
    expect(SERVER).not.toContain("send(body.replace('\"cache\":\"__HIT__\"', '\"cache\":\"miss\"'), gz, etag, 'miss');");
    // 命中路径不许复用 miss 的包
    expect(SERVER).toContain('let gz = entry.gzipHit;');
  });
});

describe('B4227 锁2：行为等价（用真 gzip 走一遍标签替换）', () => {
  /** 复刻 server.ts 里的两个替换（保持同一实现口径） */
  const TEMPLATE_RE = /"cache":"__HIT__"/g;
  const HIT_RE = /"cache":"hit"/g;
  const canon = (s: string) => s.replace(TEMPLATE_RE, '"cache":"hit"');
  const miss = (s: string) => canon(s).replace(HIT_RE, '"cache":"miss"');

  it('模板串/旧条目 → hit；hit → miss；互不串味', () => {
    const tpl = '{"a":1,"_perf":{"compileMs":5,"cache":"__HIT__"}}';
    expect(canon(tpl)).toContain('"cache":"hit"');
    expect(canon(tpl)).not.toContain('__HIT__');
    expect(miss(canon(tpl))).toContain('"cache":"miss"');
    const hit = '{"_perf":{"cache":"hit"}}';
    expect(miss(hit)).toContain('"cache":"miss"');
    // 幂等：已经 miss 的不再变
    expect(miss(miss(hit))).toBe(miss(hit));
  });

  it('压缩的是"改标后的文本"：解压出来必须是 hit / miss，而不是 __HIT__', () => {
    const tpl = '{"_perf":{"cache":"__HIT__","x":"y"}}';
    const hitGz = gzipSync(Buffer.from(canon(tpl), 'utf8'));
    const missGz = gzipSync(Buffer.from(miss(canon(tpl)), 'utf8'));
    expect(gunzipSync(hitGz).toString('utf8')).toContain('"cache":"hit"');
    expect(gunzipSync(missGz).toString('utf8')).toContain('"cache":"miss"');
    expect(gunzipSync(hitGz).toString('utf8')).not.toContain('__HIT__');
  });
});
