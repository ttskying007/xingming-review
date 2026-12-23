/**
 * B5208 —— **用 node 直跑"需要 tsx"的脚本：给出可执行的下一步，而不是裸 ERR_MODULE_NOT_FOUND**
 *
 * 现场：`node scripts/audit_zeri_degenerate.mjs` 抛
 * `ERR_MODULE_NOT_FOUND … date_selection/zeri_classic_link`（它动态 import TS 引擎），
 * 而文件头注释虽写了"用法（需 tsx）"，**失败信息里没有** —— 与本会话反复强调的
 * 「红的输出要自带下一步」（B5107）同一条。
 *
 * 现：捕获 `ERR_MODULE_NOT_FOUND` / `ERR_UNKNOWN_FILE_EXTENSION`，打印两条正确命令并 exit 2
 * （"环境不对"而不是"审计失败"，与"服务不可用 ⇒ skip"同族）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/audit_zeri_degenerate.mjs', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B5208 zeri 脚本的 tsx 提示', () => {
  it('① node 直跑 ⇒ exit 2 + 两条可执行命令（不是裸 ERR_MODULE_NOT_FOUND）', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/audit_zeri_degenerate.mjs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      const err = e as { status?: number; stdout?: string; stderr?: string };
      code = err.status ?? 1;
      out = `${err.stdout ?? ''}${err.stderr ?? ''}`;
    }
    expect(code).toBe(2);
    expect(out).toContain('需要 tsx');
    expect(out).toContain('[tsx]');
    expect(out).toContain('npm run');                   // B5209 起改为通用文案（helper 不知道具体入口名）
    expect(out).toContain('npx tsx');                      // B5209：通用文案（helper 不知道具体入口）
  });

  it('② 该脚本的 npm 入口**必须用 tsx**（否则等于没入口）', () => {
    expect(PKG.scripts['audit:zeri-degenerate']).toMatch(/^tsx /);
  });

  it('③ 反证·只捕获"环境类"错误（其它异常必须照抛，不许吞）', () => {
    // B5209：捕获逻辑抽到 scripts/lib/tsx_guard.mjs；本文件只需"用 loadTs"且不吞异常
    expect(SRC).toContain('loadTs(import.meta.url');
    const helper = fs.readFileSync('scripts/lib/tsx_guard.mjs', 'utf8');
    expect(helper).toContain("code === 'ERR_MODULE_NOT_FOUND'");
    expect(helper).toMatch(/throw e;/);
  });
});
