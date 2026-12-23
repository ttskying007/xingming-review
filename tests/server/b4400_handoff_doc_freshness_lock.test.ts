/**
 * B4400 —— 交接文档必须**对得上当前代码**（否则它比没有更危险）
 *
 * 由来：B4383 的交接文档只写了"结论"，本批（B4390–B4399）又改了 10 批，
 * 文档里的"可复跑命令 / 闸门位置 / 基线数字"必须与仓库现状一致。
 *
 * 判据（都要求"能对上"而不是"写了字"）：
 *  ① 文档里提到的每个 `npm run xxx` 必须在 `package.json` 里真实存在；
 *  ② 文档里的脚本路径（`scripts/xxx.mjs`）必须存在；
 *  ③ 文档声称的 `preflight` 步数必须等于 `scripts/preflight.mjs` 的实际步数；
 *  ④ 文档提到的锁文件名（`tests/.../*.test.ts`）必须存在；
 *  ⑤ **反证**：往文档里塞一条不存在命令的副本必须被抓到（用临时副本文档演练）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = 'docs/交接_20261114_B4390-B4399.md';
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const PREFLIGHT = fs.readFileSync('scripts/preflight.mjs', 'utf8');

const text = fs.readFileSync(DOC, 'utf8');

describe('B4400 交接文档新鲜度', () => {
  it('① 文档里的 npm 入口都真实存在', () => {
    const names = [...text.matchAll(/npm run ([a-z0-9:\-_]+)/gi)].map((m) => m[1]).filter((n) => !n.includes('--'));
    expect(names.length).toBeGreaterThan(3);
    const missing = names.filter((n) => !pkg.scripts[n]);
    expect(missing).toEqual([]);
  });

  it('② 文档里的脚本路径都存在', () => {
    const files = [...new Set([...text.matchAll(/scripts\/[A-Za-z0-9_\-.]+\.mjs/g)].map((m) => m[0]))];
    expect(files.length).toBeGreaterThan(2);
    expect(files.filter((f) => !fs.existsSync(f))).toEqual([]);
  });

  it('③ 文档声称的 preflight 步数 = 实际 run( 次数', () => {
    const claimed = Number((text.match(/preflight[^\n]*?(\d+)\s*步/i)?.[1]) ?? NaN);
    /**
     * 口径与 `b3653` 锁8 **一致**（不各写一份）：只数**行首**的 `run(`（无条件步）
     * 与 `if (!skipBuild) run(`（条件 build 步），不数 `function run(` 与 shard 内部调用。
     */
    const ls = PREFLIGHT.split(String.fromCharCode(10));
    const actual = ls.filter((l) => l.startsWith('run(')).length;
    const cond = ls.filter((l) => l.startsWith('if (!skipBuild) run(')).length;
    expect(cond).toBe(1);
    expect(claimed).toBe(actual);
  });

  it('④ 文档提到的锁文件都存在', () => {
    const files = [...new Set([...text.matchAll(/tests\/[A-Za-z0-9_\-/]+\.test\.(?:ts|tsx)/g)].map((m) => m[0]))];
    // 文档未必逐一列锁；列了就必须真存在
    expect(files.filter((f) => !fs.existsSync(f))).toEqual([]);
  });

  it('⑤ 反证：塞一条不存在的命令必须被抓到（复刻①的判据）', () => {
    const drift = text + '\nnpm run definitely-not-a-real-script\n';
    const names = [...drift.matchAll(/npm run ([a-z0-9:\-_]+)/gi)].map((m) => m[1]).filter((n) => !n.includes('--'));
    const missing = names.filter((n) => !pkg.scripts[n]);
    expect(missing).toEqual(['definitely-not-a-real-script']);
  });
});
