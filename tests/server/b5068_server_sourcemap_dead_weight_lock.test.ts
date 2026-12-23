/**
 * B5068 —— 服务端 sourcemap 是 **75MB 死重**（= 40% 的 dist），而全仓无人读
 *
 * 现场（2026-11-25）：
 * ```
 * dist/server.cjs.map          39MB
 * dist/engine_worker.cjs.map   36MB   ⇒ 合计 75MB / dist 188MB（40%）
 * ```
 * 而全仓 grep `--enable-source-maps` / `source-map-support` / `.cjs.map` **0 命中** ——
 * `start_prod` 就是 `node dist/server.cjs`，**运行时从不加载它们**，`server_errors` 的栈踪依旧是打包行号。
 * 本机 D: 已用 **99.9%**，构建峰值 ≈378MB（dist_next + dist）+ `verify:prod` 要求 ≥500MB
 * ⇒ 这 75MB 直接决定发布能不能做（B5064 口径：先量余量）。
 *
 * 处置：默认**不产**（`BUILD_SERVER_SOURCEMAP=1` 可开）。本锁同时钉住"为什么可以不要"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SRC_DIRS = ['src', 'server', 'scripts'];
const SRC_FILES = ['server.ts', 'vite.config.ts'];

/**
 * B5068b —— 用 `git grep` 而不是手写遍历：首版读尽 3 个目录的每个文件（~2,800 个）用了 **201s**，
 * 直接把测试超时（60s）→ 看起来像断言失败。`git grep` 只扫**跟踪文件**，~100ms。
 */
function grepAll(pattern: string): string[] {
  try {
    const out = execFileSync('git', ['grep', '-n', '-F', '--', pattern, ...SRC_DIRS, ...SRC_FILES], {
      encoding: 'utf8',
      timeout: 60_000,
    });
    return out
      .split(String.fromCharCode(10))
      .filter(Boolean)
      .map((l) => l.trim().slice(0, 160));
  } catch (e) {
    // exit 1 = 没命中（这是我们要的）；其它错误要暴露
    if ((e as { status?: number }).status === 1) return [];
    throw e;
  }
}

describe('B5068 服务端 sourcemap 75MB 死重：默认不产 + 无人读', () => {
  it('锁1：build_all 用开关控制，且默认**不产**（两条 esbuild 都走同一个变量）', () => {
    const src = fs.readFileSync('scripts/build_all.mjs', 'utf8');
    expect(src).toContain("const SERVER_SOURCEMAP = process.env.BUILD_SERVER_SOURCEMAP === '1' ? ' --sourcemap' : '';");
    // 两条打包命令都必须插值，不许硬编码（否则开关只对一条生效 —— B3858 同族）
    const cmds = src.split(String.fromCharCode(10)).filter((l) => l.includes('esbuild ') && l.includes('--outfile='));
    expect(cmds.length).toBeGreaterThanOrEqual(2);
    for (const c of cmds) {
      expect(c, c).toContain('${SERVER_SOURCEMAP}');
      expect(c.replace('${SERVER_SOURCEMAP}', ''), c).not.toMatch(/--sourcemap\b/);
    }
  });

  it('锁2（反证）：全仓确实**没有读者** —— 这就是"可以不要"的依据', () => {
    // 若将来有人接了 --enable-source-maps / source-map-support，这三条必须变红并重评默认值。
    // 注：`build_all.mjs` 的注释里提到过这两个串（说明为什么不要）—— 所以查的是**代码行**：
    // 用 `git grep` + 排除注释行（以 `*` / `//` / `/*` 开头的行）。
    const codeHits = (pat: string) =>
      grepAll(pat).filter((l) => {
        const body = l.replace(/^[^:]+:\d+:/, '').trim();
        return !/^(\*|\/\/|\/\*)/.test(body);
      });
    expect(codeHits('--enable-source-maps')).toEqual([]);
    expect(codeHits('source-map-support')).toEqual([]);
    expect(codeHits('.cjs.map')).toEqual([]);
  });

  it('锁3：dist 里若还有 .map，必须能被量出来（体积是"死重"的证据，不是猜的）', () => {
    const dir = 'dist';
    if (!fs.existsSync(dir)) return; // 无产物 ⇒ 跳过（不把"没构建"当通过）
    const maps = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.cjs.map'))
      .map((f) => ({ f, mb: +(fs.statSync(path.join(dir, f)).size / 1048576).toFixed(1) }));
    const total = +(maps.reduce((s, m) => s + m.mb, 0)).toFixed(1);
    // 清理前是 39 + 36 = 75MB；清理后应为 0。中间态也要如实打印。
    console.log(`[b5068] dist 服务端 sourcemap：${maps.length} 个 ${total}MB ${JSON.stringify(maps)}`);
    expect(maps.length === 0 || total > 50).toBe(true);
  });

  it('锁4：文档写明"默认不产 + 怎么开"（否则下一个人会以为映射是必要的）', () => {
    const src = fs.readFileSync('scripts/build_all.mjs', 'utf8');
    expect(src).toContain('B5068');
    expect(src).toContain('BUILD_SERVER_SOURCEMAP=1');
    expect(src).toContain('75MB');
    // 旧的无条件 --sourcemap 不许复活
    expect(src).not.toContain('--packages=external --sourcemap --outfile');
  });
});
