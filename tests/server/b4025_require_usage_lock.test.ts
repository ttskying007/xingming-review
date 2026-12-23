/**
 * B4025 — `require()` 使用闸门 + 请求归因/health 字段的**可测性**
 *
 * 背景（B4024e 发现、本批收口）：
 * - `require(...)` 在这套构建里有两副面孔：**src/server 源码走 ESM（vitest/tsx）⇒ 不可用**；
 *   **dist 是 esbuild 打的 CJS bundle ⇒ 可用**。于是 `try { require(...) } catch { null }` 的写法
 *   等于「测试永远测不到，线上却跑得一节」——B4024e 的 `geo_keys_missing` 误报就是这么活了几十批。
 * - 本批：`server.ts` 请求归因（B3694）的 2 处 require 改静态 import（归因能力恢复可测）；
 *   `health_extra` 的 `node:os`/`node:v8` 同样改静态；剩下 3 处**引擎侧大模块**保留并标 `@lazy-require`。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.join('tests/fixtures', '_audit_b4025', 'require.json');

function run(env?: Record<string, string>): { code: number; json?: any } {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const e = { ...process.env, REQUIRE_AUDIT_OUT: OUT, ...(env ?? {}) };
  const gate = spawnSync(process.execPath, ['scripts/audit_require_usage.mjs', '--gate'], { env: e, encoding: 'utf8' });
  let json: any = null;
  try { json = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* ignore */ }
  return { code: gate.status ?? 1, json };
}

describe('B4025 require() 使用闸门', () => {
  it('锁1（闸门当前通过）：0 处「无理由的 require」', () => {
    const { code, json } = run();
    expect(code).toBe(0);
    expect(json?.violationCount).toBe(0);
    expect(json?.filesScanned).toBeGreaterThan(500); // 扫描面不为空
  });

  it('锁2：3 处 `@lazy-require` 都必须写理由（不许只写标记）', () => {
    const { json } = run();
    const lazy = json?.lazyAllowed ?? [];
    // 锁"能力"不锁"当前计数"（B4100 同款）：新增合法的 lazy-require 不该打红，
    // 但**每一处都必须带理由**；保留下限防止判据失效后恒绿。
    expect(lazy.length).toBeGreaterThanOrEqual(3);   // B4350 新增第 4 处
    for (const h of lazy) {
      expect(typeof h.reason).toBe('string');
      expect(h.reason.length).toBeGreaterThan(12); // 至少说出“为什么”
      expect(h.reason).toContain('B4025');
    }
  });

  it('锁3（反证）：临时放一个无标记的 require ⇒ exit 1', () => {
    const tmp = path.join('tests/fixtures', '_audit_b4025', 'bad_require.ts');
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    fs.writeFileSync(tmp, "export const x = () => require('./nope.ts');\n", 'utf8');
    // 脚本只扫 src/ server/ server.ts ⇒ 用 REQUIRE_AUDIT_EXTRA 无法注入，改为临时写进 server 目录再删
    const probe = path.join('server', '_tmp_b4025_probe.ts');
    fs.writeFileSync(probe, "export const y = () => require('./nope.ts');\n", 'utf8');
    try {
      const { code, json } = run();
      expect(code).toBe(1);
      expect(json?.violationCount).toBeGreaterThanOrEqual(1);
    } finally {
      fs.rmSync(probe, { force: true });
      fs.rmSync(tmp, { force: true });
    }
  });

  it('锁4（能力回归）：请求归因与 health 的关键模块已改静态 import', () => {
    const NL = String.fromCharCode(10);
    const strip = (src: string) => src.split(NL).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(NL);
    const serverSrc = strip(fs.readFileSync('server.ts', 'utf8'));
    expect(serverSrc).not.toContain('require("./server/license_core.ts")');
    expect(serverSrc).not.toContain('require("./server/middleware/authGuard.ts")');
    const healthRaw = fs.readFileSync('server/health_extra.ts', 'utf8');
    // 行内注释里会提到旧写法（`原为 require('node:os')`），所以去掉**行尾**注释再判
    const health = healthRaw.split(NL)
      .map((l) => l.split('//')[0])
      .filter((l) => !l.trim().startsWith('*'))
      .join(NL);
    expect(health).not.toContain("require('node:os')");
    expect(health).not.toContain("require('node:v8')");
    expect(health).toContain("import os from 'node:os'");
    expect(health).toContain("import v8 from 'node:v8'");
    expect(health).toContain('v8.getHeapStatistics()');
  });

  it('锁5：npm 入口存在（B3892 口径）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:require']).toContain('audit_require_usage.mjs');
    expect(pkg.scripts['audit:require:gate']).toContain('--gate');
  });
});
