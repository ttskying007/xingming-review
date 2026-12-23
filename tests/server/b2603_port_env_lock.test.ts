import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2603 — prod 服务器端口环境变量化 + esbuild 打包旗标锁
 *
 * 事故/缺口实录（2026-10-09，prod server 实机冒烟）：
 *   ①server.ts 原 `const PORT = 3000` 硬编码——生产换端口（反代/与 dev 并存）必须改代码。
 *     修复：PORT env > 3000 默认；parseInt 合法区间 (0, 65536) 校验，非法回退默认。
 *     实机验证：PORT=4180 NODE_ENV=production node dist/server.cjs → booted on port 4180，
 *     / 200、assets 200、/api/admin/login 401（守卫生效）、/api/fengshui/yin 401；
 *     Playwright 全挂载 0 pageerror（react-vendor 在完整后端形态下无 TDZ，B2601 闭环补强）。
 *   ②手工重建 server.cjs 时漏 `--packages=external` → onnxruntime-node .node 二进制进 bundle
 *     直接 esbuild ERROR（npm run build 命令串含该旗标）。本锁防止旗标被误删。
 */

const read = (p: string): string => readFileSync(join(__dirname, '../..', p), 'utf-8');

/**
 * B3608：`build` 已不只是一条命令，而是 `node scripts/build_all.mjs`（先建到 dist_next 再切换）。
 * 锁「能力」不锁「位置」——把 `build` 指向的脚本内容与回退链 `build:inplace` 一起视为有效构建链。
 */
function effectiveBuildChain(scripts: Record<string, string>): string {
  const build = scripts['build'] ?? '';
  const parts: string[] = [build, scripts['build:inplace'] ?? ''];
  const m = build.match(/node\s+(scripts\/[\w.-]+\.mjs)/);
  if (m) parts.push(read(m[1]));
  return parts.join(String.fromCharCode(10));
}

describe('B2603 prod 端口环境变量化 + esbuild 旗标锁', () => {
  it('server.ts PORT 解析：env 优先 + 区间校验 + 3000 回退（B2603 注释锚）', () => {
    const src = read('server.ts');
    expect(src).toContain('B2603');
    expect(src).toMatch(/Number\.parseInt\(process\.env\.PORT\s*\|\|\s*'',\s*10\)/);
    expect(src).toMatch(/n > 0 && n < 65536/);
    expect(src).toMatch(/\? n : 3000/);
    // app.listen 必须消费 PORT 变量（非字面量 3000）
    // B4818 起监听 host 从 "0.0.0.0"（IPv4-only）改 "::"（双栈）——锁能力不锁字面量
    expect(src).toMatch(/app\.listen\(\s*PORT/);
  });

  it('构建链保留 esbuild --packages=external（防 .node 二进制进 bundle）', () => {
    // B3608：`build` 已改为暂存构建脚本（先建到 dist_next 再切换），旗标落在脚本里；
    // 锁「能力」不锁「位置」——把 `build` 指向的脚本内容与 `build:inplace` 一起视为有效构建链。
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    const chain = effectiveBuildChain(pkg.scripts);
    expect(chain).toContain('esbuild server.ts');
    expect(chain).toContain('--packages=external');
    expect(chain).toContain('--format=cjs');
    expect(chain).toMatch(/--outfile=(\$\{STAGE\}|dist)\/server\.cjs/);
  });
});
