/**
 * B3614 锁：部署后自证 —— 六条互不相同的判据，且**该红的时候必须红**
 *
 * 由来：今天三次"以为部署完了其实没有/其实坏了"（B3575 通配杀进程 520、B3592b 会话结束带走进程、
 * B3613 停站后无法启动），共同点都是我把 `/api/health` 200 当成了"部署成功"的唯一判据。
 *
 * 本锁重点不是"脚本存在"，而是：
 *   1. 判据**分得开**（跑的是当前代码 ≠ 站点可达）；
 *   2. 两条容易假警报/假通过的规则被钉住：
 *      · buildId 要与**源码 HEAD** 比（发布尾部那条 `chore: 同步构建产物` 会推进普通 HEAD）；
 *      · 扫描器 `[uri] 400 malformed path` 是良性留痕，不算故障；
 *   3. 真故障必须退出码 1（用不可达端口实跑）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { isBenignErrorRow, splitRecentErrors, buildIdMatchesHead, SOURCE_HEAD_EXCLUDES, CODE_COMMIT_PATHS, sourceHeadArgs, extractBuildHash, ancestryArgs } from '../../scripts/lib/prod_check_rules.mjs';
import { CODE_COMMIT_PATHS as FRESHNESS_CODE_PATHS } from '../../scripts/check_build_freshness.mjs';

const read = (p: string) => readFileSync(path.resolve(process.cwd(), p), 'utf8');
const SRC = read('scripts/verify_prod.mjs');

describe('B3614 部署自证', () => {
  it('锁1：六条判据都在，且"跑的是当前代码"用的是源码 HEAD 排除规则', () => {
    for (const name of ['站点可达', '跑的是当前代码', '公网可达', '磁盘余量', '历史库自洽', '近期无服务端错误']) {
      expect(SRC).toContain(name);
    }
    expect(SRC).toContain('sourceHeadArgs');
    expect(SRC).toContain('buildIdMatchesHead');
    expect(SRC).toContain('splitRecentErrors');
    // 反证：不得再用普通 HEAD 做比较
    expect(SRC).not.toContain("'rev-parse', '--short=8', 'HEAD'");
    expect(SOURCE_HEAD_EXCLUDES).toContain(':!dist');
    expect(SOURCE_HEAD_EXCLUDES).toContain(':!public/sw.js');
  });

  it('锁7（B3622）：buildId 可能**比源码 HEAD 新** —— 相等之外还要允许"后代"（由 git 祖先判定）', () => {
    // 纯函数只判相等
    expect(buildIdMatchesHead('a939894c-d-mvlxxx', '3d5fd0e6')).toBe(false);
    expect(buildIdMatchesHead('3d5fd0e6', '3d5fd0e6')).toBe(true);
    // hash 段提取（脏标记形态也要能取出来）
    expect(extractBuildHash('a939894c-d-mvlxxx')).toBe('a939894c');
    expect(extractBuildHash('3d5fd0e6')).toBe('3d5fd0e6');
    expect(extractBuildHash('ts-mvlxxx')).toBe('');
    // 祖先判定参数形态
    expect(ancestryArgs('3d5fd0e6', 'a939894c')).toEqual(['merge-base', '--is-ancestor', '3d5fd0e6', 'a939894c']);
    // verify_prod 必须真的用祖先判定（否则"先 build 后提交"的发布顺序会永远判红）
    expect(read('scripts/verify_prod.mjs')).toContain('ancestryArgs(head, bh)');
  });

  it('锁2：buildId 前缀匹配（`75b2e060` vs `75b2e060-d-mvlxxx`），空值一律不通过', () => {
    expect(buildIdMatchesHead('75b2e060-d-mvlxxx', '75b2e060')).toBe(true);  // 脏标记形态
    expect(buildIdMatchesHead('75b2e060', '75b2e060')).toBe(true);
    expect(buildIdMatchesHead('fae02cef-d-x', '75b2e060')).toBe(false);
    expect(buildIdMatchesHead('', '75b2e060')).toBe(false);
    expect(buildIdMatchesHead('75b2e060', '')).toBe(false);
  });

  it('锁3：扫描器 400 留痕算良性，真错误算真错误（两个方向都断言）', () => {
    expect(isBenignErrorRow('[uri] 400 malformed path | POST /cgi-bin/%%32%65%%32%65')).toBe(true);
    expect(isBenignErrorRow('[engine_pool] worker 异常，任务已退回主线程：')).toBe(false);
    expect(isBenignErrorRow('Error: ENOENT: no such file or directory')).toBe(false);

    const now = Date.now();
    const { real, benign } = splitRecentErrors([
      { ts: now - 1000, text: '[uri] 400 malformed path | GET /cgi-bin/x' },
      { ts: now - 2000, text: 'TypeError: boom' },
      { ts: now - 60 * 60 * 1000, text: 'old error（超出窗口）' },
    ], now - 10 * 60 * 1000);
    expect(benign).toBe(1);
    expect(real.map((r: { text: string }) => r.text)).toEqual(['TypeError: boom']);
  });

  it('锁4：真故障必须退出码 1（不可达端口实跑，不依赖线上）', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/verify_prod.mjs', '--local'], {
        encoding: 'utf8', env: { ...process.env, PORT: '1' }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000,
      });
      code = 0;
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = `${(e as { stdout?: string }).stdout || ''}`;
    }
    expect(code).toBe(1);
    expect(out).toContain('❌ 站点可达');
  });

  it('锁6（B3622）：源码口径与新鲜度闸门**同一份清单**，docs/产物提交不算代码', () => {
    // 单一事实来源：两处引用同一个常量，避免再次出现"docs 提交让部署自证变红"
    expect(CODE_COMMIT_PATHS).toEqual(FRESHNESS_CODE_PATHS);
    for (const p of ['src', 'server', 'server.ts', 'vite.config.ts', 'package.json', 'package-lock.json']) {
      expect(CODE_COMMIT_PATHS).toContain(p);
    }
    // 反证：docs 不该在"源码"清单里（否则每提交一次台账就假红）
    expect(CODE_COMMIT_PATHS as string[]).not.toContain('docs');
    // git 参数只用代码路径（不再用 ':!dist' 这种"除产物外全都算"的粗口径）
    const args = sourceHeadArgs();
    expect(args).toContain('log');
    for (const p of CODE_COMMIT_PATHS) expect(args).toContain(p);
    expect(args.some((a: string) => a.startsWith(':!'))).toBe(false);
  });

  it('锁5：npm script 已登记', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.scripts['verify:prod']).toBe('node scripts/verify_prod.mjs');
  });
});
