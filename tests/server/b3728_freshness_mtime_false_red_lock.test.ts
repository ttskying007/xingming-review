/**
 * B3728 锁：**mtime 会骗人** —— `git checkout`/CRLF 重写让"内容没变"的文件看起来比 dist 新
 *
 * 实测：提交一批文档后 `restart:prod` 判
 *   `dist 早于构建输入：server/health_extra.ts（源文件较新 430s）—— 请重新 npm run build`
 * 而那个文件一字未改（只是被 git 重写刷新了 mtime）。
 * 处置：mtime 判陈旧时，再要一条**内容级证据**——构建输入没脏 且 buildId 对应 HEAD（或其后代）→ 视为新鲜。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SRC = () => fs.readFileSync(path.join(process.cwd(), 'scripts', 'check_build_freshness.mjs'), 'utf8');

function run(): { code: number; out: string } {
  try {
    const out = execFileSync(process.execPath, ['scripts/check_build_freshness.mjs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, out: `${err.stdout ?? ''}${err.stderr ?? ''}` };
  }
}

describe('B3728 新鲜度闸门的假红', () => {
  it('锁1：有内容级兜底，且只在"构建输入不脏"时生效', () => {
    const s = SRC();
    expect(s).toContain('mtimeSaysStale');
    expect(s).toContain('contentSaysFresh');
    expect(s).toContain('!isCodeDirty(root)');
    // 不能用含产物的 trackedDirty（dist/index.html 每build都变，会把兜底永久禁用）
    expect(s).not.toContain('!trackedDirty && !!buildId');
  });

  it('锁2：buildId 判定与 verify:prod 同口径——比**最后一次代码提交**，不是普通 HEAD', () => {
    const s = SRC();
    expect(s).toContain("'merge-base', '--is-ancestor'");
    // 关键：docs/test 提交不该让构建变"旧"（否则就是本轮要修的那种假红）
    expect(s).toContain("run(['log', '-1', '--format=%h', '--', ...CODE_COMMIT_PATHS])");
    expect(s).not.toContain("const head = run(['rev-parse', '--short', 'HEAD']);");
  });

  it('锁3：**行为锁**——只 touch mtime（内容不变）时判新鲜；改内容时判陈旧', () => {
    const target = path.join(process.cwd(), 'server', 'health_extra.ts');
    const before = fs.readFileSync(target, 'utf8');
    // 基线：本地若**本来就**没重建（改了源码还没 build），① 的 "code 0" 断言没有意义——
    // 那不是本闸门的问题，是工作区本来就陈旧。此时只验 ② 的方向性（改内容必须判陈旧），
    // 并把跳过原因打出来（**不许静默假装绿**）。
    const baseline = run();
    const baselineStale = baseline.code !== 0;
    if (baselineStale) console.log('[b3728 锁3] 基线本就不新鲜（工作区有未重建的源码改动）→ 跳过 ①，仅验 ②', baseline.out.trim().split(String.fromCharCode(10)).slice(0, 2).join(' / '));
    try {
      if (!baselineStale) {
        // ① 仅刷新 mtime，内容一字不变
        fs.writeFileSync(target, before, 'utf8');
        const r1 = run();
        expect(r1.code, r1.out).toBe(0);
        /**
         * B4335 迁移：现在**有内容指纹清单时完全忽略 mtime**，提示文案变成"内容指纹一致 … 忽略 mtime"；
         * 旧产物（无清单）才走"mtime 较新但内容一致"的兜底。两者都表示"判新鲜"，但语义更强的是指纹。
         * 锁**能力**：只要 exit 0 且明确写出"新鲜/一致"，不再锁具体措辞。
         */
        expect(r1.out).toMatch(/内容指纹一致|mtime 较新但内容一致/);
      }

      // ② 真改内容 → 必须判陈旧
      fs.writeFileSync(target, before + '\n// b3728-touch\n', 'utf8');
      const r2 = run();
      expect(r2.code).not.toBe(0);
      expect(r2.out).toContain('构建产物不新鲜');
    } finally {
      fs.writeFileSync(target, before, 'utf8');
    }
  });
});

/**
 * 方向性验证（关键）：兜底只该**放过**"mtime 变了但内容没变"，
 * 绝不能放过"真的没重建" —— 即 buildId 早于最后一次代码提交时必须判非当前。
 */
describe('B3728 isBuildIdCurrent 的方向性', () => {
  it('锁4：buildId 早于最后一次代码提交 → false（真陈旧仍会被拦）', async () => {
    const { isBuildIdCurrent } = await import('../../scripts/check_build_freshness.mjs');
    const root = process.cwd();
    const run = (args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
    const head = run(['rev-parse', '--short', 'HEAD']);
    // HEAD 自己作为 buildId → 是"最后一次代码提交的后代"→ true
    expect(isBuildIdCurrent(head, root)).toBe(true);
    /**
     * B4119 - "HEAD~20" 不等于"早于最后代码提交"。
     * 实测：当前 HEAD~20..HEAD 的 14 个文件全是 docs/scripts/tests（0 个代码文件）
     * => 用 HEAD~20 当 buildId 仍被判 true，锁假红。
     * 改为动态定位最后一个代码提交，再取它的父提交。
     */
    const { CODE_COMMIT_PATHS } = await import('../../scripts/lib/prod_check_rules.mjs');
    let oldCodeCommit = '';
    try {
      const paths = Array.isArray(CODE_COMMIT_PATHS) ? CODE_COMMIT_PATHS : ['src', 'server'];
      const lastCode = run(['log', '--format=%h', '-1', '--', ...paths]);
      oldCodeCommit = run(['rev-parse', '--short', lastCode + '~1']);
    } catch { /* 历史太短（没有更早的代码提交）*/ }
    if (oldCodeCommit) {
      expect(isBuildIdCurrent(oldCodeCommit, root)).toBe(false);
    }
    // 非法/空 → false
    expect(isBuildIdCurrent('', root)).toBe(false);
    expect(isBuildIdCurrent('not-a-hash', root)).toBe(false);
  });
});
