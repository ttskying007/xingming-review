/**
 * B3416：构建产物新鲜度闸门锁
 *
 * 事故背景：B3415 修了阴宅引擎真实回归（B3388 全灭兜底绕过 strict 圆约束，实测交出
 * 420m 外候选 / 上限 201m），改了 `src/engine/fengshui/yin/{index,point_selection}.ts`，
 * 但**没有重新构建**：
 *   - `dist/server.cjs` 停在 17:26（B3414 产物），源文件 20:2x；
 *   - `index.html` build-id 与 `public/sw.js` CACHE_NAME 仍是 `911933d5…`（B3414）。
 * 即：发布物里根本没有这个修复，而 `vitest / tsc / build` 各自「绿」都发现不了。
 *
 * 本锁覆盖：
 *  锁1 版本号解析（干净/脏/ts 回退/垃圾形态）
 *  锁2 仓库内 build-id 与 CACHE_NAME 必须同步且形态合法
 *  锁3 排除规则必须覆盖 server/data（运行时缓存/日志会让 mtime 永远「更新」）
 *  锁4 发布冒烟脚本把它作为前置闸门 + 发布清单已登记
 *  锁5 真实负例：dist 被置旧后检查必须失败并指出文件（只读，不跑构建）
 *  锁6 git 语义：build-id 早于最后一次代码提交必须失败；SW 收敛提交（只动构建产物）不算陈旧
 */
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, utimesSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractGitHash,
  newestMtime,
  checkBuildFreshness,
  INPUT_EXCLUDE_PREFIXES,
  INPUT_ROOTS,
  CODE_COMMIT_PATHS,
  PARSE_ERROR,
} from '../../scripts/check_build_freshness.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B3416 构建产物新鲜度', () => {
  it('锁1：版本号解析三态（干净 hash / 脏指纹 / ts 回退 / 垃圾）', () => {
    expect(extractGitHash('88a118e6')).toBe('88a118e6');
    expect(extractGitHash('88a118e6-d-mvi97nnd')).toBe('88a118e6');
    expect(extractGitHash('ts-mvi97nnd')).toBeNull();
    expect(extractGitHash('')).toBe(PARSE_ERROR);
    expect(extractGitHash('not a version')).toBe(PARSE_ERROR);
    expect(extractGitHash(null)).toBe(PARSE_ERROR);
  });

  it('锁2：仓库内 index.html build-id 与 sw.js CACHE_NAME 同步且形态合法', () => {
    const buildId = /<meta name="build-id" content="([^"]*)"/.exec(read('index.html'))?.[1];
    const cacheName = /CACHE_NAME\s*=\s*['"]([^'"]+)['"]/.exec(read('public/sw.js'))?.[1];
    expect(buildId).toBeTruthy();
    expect(cacheName).toBeTruthy();
    expect(cacheName!.replace(/^xmsy-/, '')).toBe(buildId);
    expect(extractGitHash(buildId)).not.toBe(PARSE_ERROR);
  });

  it('锁3：排除规则覆盖 server/data（运行时缓存/日志不参与新鲜度）', () => {
    expect(INPUT_EXCLUDE_PREFIXES).toContain('server/data');
    // newestMtime 对排除目录必须零贡献
    const tmp = mkdtempSync(join(tmpdir(), 'b3416-'));
    mkdirSync(join(tmp, 'src'), { recursive: true });
    mkdirSync(join(tmp, 'server/data'), { recursive: true });
    writeFileSync(join(tmp, 'src/a.ts'), 'a');
    writeFileSync(join(tmp, 'server/data/cache.bin'), 'x');
    const old = new Date('2020-01-01T00:00:00Z');
    const recent = new Date('2026-01-01T00:00:00Z');
    utimesSync(join(tmp, 'src/a.ts'), old, old);
    utimesSync(join(tmp, 'server/data/cache.bin'), recent, recent);
    const acc = newestMtime(join(tmp, 'server'), INPUT_EXCLUDE_PREFIXES, tmp);
    expect(acc.file).toBeNull();
    const srcAcc = newestMtime(join(tmp, 'src'), INPUT_EXCLUDE_PREFIXES, tmp);
    expect(srcAcc.file?.endsWith('a.ts')).toBe(true);
  });

  it('锁4：冒烟脚本以前置闸门调用 + 发布清单已登记', () => {
    const smoke = read('scripts/smoke_prod.mjs');
    expect(smoke).toContain('check_build_freshness.mjs');
    expect(smoke).toContain('spawnSync');
    expect(smoke).toMatch(/freshness\.status\s*!==\s*0/);

    const doc = read('docs/发布检查清单.md');
    expect(doc).toContain('node scripts/check_build_freshness.mjs');
    expect(doc).toContain('B3415');
  });

  it('锁7：依赖/构建配置也算代码提交（B3421：改 package.json 不重建必须判陈旧）', () => {
    expect(INPUT_ROOTS).toContain('package.json');
    expect(INPUT_ROOTS).toContain('package-lock.json');
    expect(CODE_COMMIT_PATHS).toContain('package.json');
    expect(CODE_COMMIT_PATHS).toContain('package-lock.json');
    expect(CODE_COMMIT_PATHS).toContain('vite.config.ts');
  });

  it('锁8：先 build 后 commit 的误报要有解释（B3598）', () => {
    // 现实顺序问题：先 build（dist=旧HEAD+脏标记）→ 再 commit（HEAD 前进）→ 闸门判"陈旧"。
    // 内容其实一致，但不提示的话很容易被读成"线上跑的是旧代码"（我今天差点这么判）。
    // 安全上仍然判失败（无法反证内容一致），但必须给出这条解释与判据。
    const src = readFileSync('scripts/check_build_freshness.mjs', 'utf8');
    expect(src).toContain('先 build、后 commit');
    expect(src).toContain('X-Build-Id');
    expect(src.includes('buildIdAtBoot') || src.includes('/api/health.buildId')).toBe(true);
  });

  it('锁6：git 语义——build 早于最后代码提交判陈旧，SW 收敛提交不判陈旧', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'b3416-git-'));
    const git = (args: string[]) =>
      execFileSync('git', args, { cwd: tmp, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    try {
      git(['init', '-q']);
      git(['config', 'user.email', 'probe@local']);
      git(['config', 'user.name', 'probe']);
      mkdirSync(join(tmp, 'src'), { recursive: true });
      mkdirSync(join(tmp, 'public'), { recursive: true });
      mkdirSync(join(tmp, 'dist'), { recursive: true });
      writeFileSync(join(tmp, 'src/code.ts'), 'v1');
      git(['add', '.']);
      git(['commit', '-qm', 'code']);
      const codeHash = git(['rev-parse', '--short', 'HEAD']);

      // 用代码提交 hash 构建设物（新鲜）
      writeFileSync(join(tmp, 'index.html'), `<meta name="build-id" content="${codeHash}" />`);
      writeFileSync(join(tmp, 'public/sw.js'), `const CACHE_NAME = 'xmsy-${codeHash}';`);
      writeFileSync(join(tmp, 'dist/server.cjs'), 'x');
      writeFileSync(join(tmp, 'dist/index.html'), 'x');
      expect(checkBuildFreshness(tmp).problems).toEqual([]);

      // 只提交构建产物（SW 收敛）：不改变代码 → 仍判新鲜
      git(['add', '.']);
      git(['commit', '-qm', 'sw convergence']);
      expect(checkBuildFreshness(tmp).problems).toEqual([]);

      // 再改代码但不重建 → build-id 早于最后代码提交 → 必须报陈旧
      writeFileSync(join(tmp, 'src/code.ts'), 'v2');
      git(['add', '.']);
      git(['commit', '-qm', 'code v2']);
      const problems = checkBuildFreshness(tmp).problems;
      expect(problems.some((p: string) => p.includes('早于最后一次代码提交'))).toBe(true);
    } finally {
      // 临时目录随系统清理（不递归删，避免 Windows 句柄占用报错）
    }
  }, 180_000);   // B3487：临时 git 仓库多轮 init/commit/add，并行分片下 30s 会假超时（实测超时，单跑 ~8s）

  it('锁8：缺 dist 时必须提示先 build（而非静默判新鲜）', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'b3416-nodist-'));
    mkdirSync(join(tmp, 'public'), { recursive: true });
    writeFileSync(join(tmp, 'index.html'), '<meta name="build-id" content="88a118e6" />');
    writeFileSync(join(tmp, 'public/sw.js'), "const CACHE_NAME = 'xmsy-88a118e6';");
    const { problems } = checkBuildFreshness(tmp);
    expect(problems.some((p: string) => p.includes('缺少 dist/server.cjs') && p.includes('npm run build'))).toBe(true);
  });

  it('锁5：负例——dist 早于构建输入时必须报错并指出文件', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'b3416-neg-'));
    mkdirSync(join(tmp, 'src'), { recursive: true });
    mkdirSync(join(tmp, 'public'), { recursive: true });
    mkdirSync(join(tmp, 'dist'), { recursive: true });
    writeFileSync(join(tmp, 'index.html'), '<meta name="build-id" content="88a118e6" />');
    writeFileSync(join(tmp, 'public/sw.js'), "const CACHE_NAME = 'xmsy-88a118e6';");
    writeFileSync(join(tmp, 'src/engine.ts'), 'x');
    writeFileSync(join(tmp, 'dist/server.cjs'), 'x');
    writeFileSync(join(tmp, 'dist/index.html'), 'x');
    const old = new Date('2020-01-01T00:00:00Z');
    const recent = new Date('2026-01-01T00:00:00Z');
    utimesSync(join(tmp, 'dist/server.cjs'), old, old);
    utimesSync(join(tmp, 'dist/index.html'), old, old);
    utimesSync(join(tmp, 'index.html'), old, old);
    utimesSync(join(tmp, 'src/engine.ts'), recent, recent);

    const { problems } = checkBuildFreshness(tmp);
    const stale = problems.find((p: string) => p.includes('dist 早于构建输入'));
    expect(stale).toBeTruthy();
    expect(stale).toContain('src/engine.ts');
  });
});
