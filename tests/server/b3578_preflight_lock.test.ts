import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * B3578 — 发布门禁一键跑（`npm run preflight` / `preflight:full`）
 *
 * 由来：门禁步骤一直散在文档里（tsc → build → 新鲜度 → 冒烟；四片必须串行；build 后必须重启），
 * 靠人记住就会漏（B3575 是"没重启"的变体事故）。脚本把这些固化成命令，并把三条硬规则写死：
 *  ① 四片**串行**，且额外硬校验 `Test Files N failed` 必须为 0（只看 `Tests passed` 会漏整文件加载失败）；
 *  ② build 之后**必须**过新鲜度闸门（产物陈旧直接失败，而不是"看起来绿"）；
 *  ③ 汇总里明确提醒"build 后要重启生产进程"。
 */
const src = () => readFileSync('scripts/preflight.mjs', 'utf8');

describe('B3578 发布门禁脚本', () => {
  it('锁1：步骤顺序固定（tsc → build → 新鲜度 → 冒烟），且失败立即退出非 0', () => {
    const s = src();
    // 用**调用点**而非注释里的文字定位（注释里也提到这些步骤名）
    const order = ["run('tsc --noEmit'", "run('vite build", "run('构建新鲜度闸门'", "run('生产冒烟"];
    const idx = order.map((k) => s.indexOf(k));
    expect(idx.every((i) => i > -1)).toBe(true);
    expect(idx).toEqual([...idx].sort((a, b) => a - b));            // 顺序递增
    expect(s).toContain('process.exit(1)');
    expect(s).toContain('summarize(false)');
  });

  it('锁2：四片串行 + 硬校验 Test Files failed=0，且**不允许并行**', () => {
    const s = src();
    expect(s).toContain('for (const n of [1, 2, 3, 4])');
    expect(s).toContain('Test Files');
    expect(s).toContain('failedFiles');
    expect(s).toContain('串行');
    // 不得出现 & 并行起四片 / Promise.all 跑 shard
    expect(s).not.toMatch(/Promise\.all\([^)]*shard/);
    expect(s).not.toMatch(/& *npx vitest/);
  });

  it('锁3：--with-tests / --skip-build 语义 + 汇总提醒重启', () => {
    const s = src();
    expect(s).toContain("argv.includes('--with-tests')");
    expect(s).toContain("argv.includes('--skip-build')");
    expect(s).toContain('build 之后必须重启生产进程');
    // 直接调本地 bin（npm exec -- tsc 在 Windows 上会瞬间失败且无输出）
    expect(s).toContain("resolve('node_modules', 'typescript', 'bin', 'tsc')");
    expect(s).toContain("resolve('node_modules', 'vitest', 'vitest.mjs')");
  });

  it('锁4：package.json 暴露 preflight / preflight:full', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.scripts.preflight).toBe('node scripts/preflight.mjs');
    expect(pkg.scripts['preflight:full']).toBe('node scripts/preflight.mjs --with-tests');
  });
});
