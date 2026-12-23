/**
 * B5066 —— **文档里的命令必须能跑**：`npm` 用 `tsx` 的脚本，header 不许写成 `node scripts/x.mjs`
 *
 * 现场（2026-11-25，跑完全部 `audit_*` 时）：
 * ```
 * $ node scripts/audit_layout_degenerate.mjs --gate
 * Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../src/engine/fengshui/constants'
 *     imported from .../scripts/audit_layout_degenerate.mjs
 * ```
 * 而它的 header 写着 `用法：node scripts/audit_layout_degenerate.mjs [--json] [--gate]`，
 * `package.json` 里却是 `"audit:layout-degenerate": "tsx scripts/audit_layout_degenerate.mjs --gate"`。
 * 该脚本 `import` 的是 **`.ts`**（`../src/engine/fengshui/constants`）⇒ 只能用 `tsx`。
 *
 * 危害不是"命令跑不起来"，而是**报错长得像"导入写错/文件删了"**（B5064 同族：失败点 ≠ 责任点；
 * B4418：文档里的命令必须真实可执行）。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { docCommandProblems } from '../../scripts/lib/script_doc_commands.mjs';

const readHeader = (file: string): string | null => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};

describe('B5066 文档里的命令必须能跑（tsx 脚本不许写成 node）', () => {
  it('锁1：真实仓库 —— 0 处「npm 用 tsx、header 写 node」', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(docCommandProblems({ scripts: pkg.scripts, readHeader })).toEqual([]);
  });

  it('锁2：反证 —— 造一份违规样本必须被抓到（并给出文件与行）', () => {
    const bad = docCommandProblems({
      scripts: { 'x:thing': 'tsx scripts/fake_thing.mjs --gate' },
      readHeader: () => '/**\n * 用法：\n *   node scripts/fake_thing.mjs [--json]\n */\n',
    });
    expect(bad).toHaveLength(1);
    expect(bad[0].file).toBe('scripts/fake_thing.mjs');
    expect(bad[0].line).toContain('node scripts/fake_thing.mjs');
  });

  it('锁3：只认「tsx scripts/X.mjs」+ 完整路径 —— 别的写法不误伤', () => {
    const scripts = {
      a: 'node scripts/plain.mjs', // 不是 tsx ⇒ 不管
      b: 'tsx scripts/b.mjs', // tsx，但 header 里只提到别的脚本
      c: 'tsx scripts/c.mjs --gate', // tsx 且 header 用 npx tsx / npm run
    };
    const headers: Record<string, string> = {
      'scripts/b.mjs': '/** 用法：node scripts/other.mjs */',
      'scripts/c.mjs': '/** 用法：npx tsx scripts/c.mjs --gate ｜ 或 npm run x */',
    };
    expect(docCommandProblems({ scripts, readHeader: (f) => headers[f] ?? null })).toEqual([]);
  });

  it('锁4：活证据 —— `node` 跑不了、`tsx` 跑得了（这条就是「为什么不能写 node」）', () => {
    const evidence = path.join(os.tmpdir(), `b5066_layout_degen_${process.pid}.json`);
    const env = { ...process.env, LAYOUT_DEGEN_EVIDENCE: evidence };
    // ① node ⇒ 必然 ERR_MODULE_NOT_FOUND（不是断言"能跑"，而是断言"这样跑一定失败"）
    const viaNode = spawnSync(process.execPath, ['scripts/audit_layout_degenerate.mjs', '--gate'], {
      encoding: 'utf8',
      env,
      timeout: 120_000,
    });
    const nodeErr = `${viaNode.stdout ?? ''}${viaNode.stderr ?? ''}`;
    /**
     * **B5236**：B5209 给这类脚本加了 `tsx_guard`（`loadTs`）——
     * 现在 `node` 跑出来的是 `[tsx] 本脚本需要 tsx…` + exit 2，而不再是裸 ERR_MODULE_NOT_FOUND。
     * 判据改为「**跑不了**」这件事本身：非 0 + 明确指出要用 tsx（比裸模块错误更好读）。
     */
    expect(viaNode.status).not.toBe(0);
    expect(nodeErr).toMatch(/ERR_MODULE_NOT_FOUND|Cannot find module|需要 tsx|\[tsx\]/);

    // ② tsx ⇒ 正常出结论（证据落到临时文件，不写仓库）
    const viaTsx = spawnSync('npx', ['tsx', 'scripts/audit_layout_degenerate.mjs', '--gate'], {
      encoding: 'utf8',
      env,
      shell: true, // Windows 上 npx.cmd 需要 shell（CVE-2024-27980 的既定做法）
      timeout: 300_000,
    });
    expect(viaTsx.status, `${viaTsx.stdout ?? ''}${viaTsx.stderr ?? ''}`).toBe(0);
    expect(`${viaTsx.stdout ?? ''}${viaTsx.stderr ?? ''}`).toContain('未登记 0');
    expect(fs.existsSync(evidence)).toBe(true);
    fs.rmSync(evidence, { force: true });
  });

  it('锁5：header 必须写明「不能用 node 直接跑」+ 真实 npm 入口', () => {
    const src = fs.readFileSync('scripts/audit_layout_degenerate.mjs', 'utf8');
    expect(src).toContain('npm run audit:layout-degenerate');
    expect(src).toContain('不能用 `node` 直接跑');
    expect(src).not.toContain(' *   node scripts/audit_layout_degenerate.mjs [--json] [--gate]');
  });
});
