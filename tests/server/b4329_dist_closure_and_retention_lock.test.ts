/**
 * B4329 —— **P0：保留策略造出"面板 chunk 指向已删 index"的破产物**（线上阴宅面板整块加载失败）
 *
 * 现场：浏览器 404 `index-DPxtvwNJ.js`，面板显示 `fengshuiYin加载失败 / Failed to fetch dynamically imported module`。
 * 排查：`dist/index.html` → `index-BBOMBY7o.js`（存在），但**面板 chunk 的 mapDeps 里仍写着旧 index**，
 * 而旧 index 已被保留策略淘汰。
 *
 * 根因不是"删错一个文件"，而是**合并与淘汰各自只看自己那一半**：
 *  - 合并只问"快照里有、新产物没有、未超期"；
 *  - 淘汰只保护 `freshSet`（新产物），不知道"刚合并进来的旧文件"还依赖别的旧文件。
 *
 * 处置两处：
 *  ① `merge_retained_assets.mjs`：合并前算「新产物 ∪ 快照」的**可满足闭包**，闭包不全的一律不合并（并计数）；
 *  ② `check_dist_assets.mjs`：从"只查 index.html"扩到**全仓 chunk 引用闭包**（preflight 以后自己抓得住）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const MERGE = fs.readFileSync('scripts/merge_retained_assets.mjs', 'utf8');
const CHECK = fs.readFileSync('scripts/check_dist_assets.mjs', 'utf8');

describe('B4329 保留合并的引用闭包', () => {
  it('① 合并前算闭包，闭包不全的不合并，并留痕', () => {
    expect(MERGE).toContain('可满足闭包');
    expect(MERGE).toContain('if (!candidate.has(f)) continue;');
    expect(MERGE).toContain('droppedDangling');
    expect(MERGE).toContain('因引用闭包不全跳过');
  });

  it('② 发布物自洽检查覆盖全仓 chunk（不只 index.html）', () => {
    expect(CHECK).toContain('全仓引用闭包');
    expect(CHECK).toContain('danglingCount');
    expect(CHECK).toContain('dangling.length === 0');
  });

  it('③ 反证：判据不许把 CSS 类名/SVG path 当文件（否则永远假红）', () => {
    // 只允许 `assets/` `./` 前缀或词边界起始的 hashed 名，且扩展名限定
    // 只允许 js/css/图片/字体（`map`/`wasm` 会与 CSS 选择器、二进制路径混淆）
    const reLine = CHECK.split(String.fromCharCode(10)).find((l) => l.includes('const re = /')) ?? '';
    expect(reLine).not.toContain('map');
    expect(CHECK).toContain('[A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{8}');
  });

  it('④ 反证（行为）：人为造一个悬空 chunk 引用 ⇒ 检查必须报红', () => {
    mkdirSync('tests/fixtures/_audit_b4329', { recursive: true });
    const tmp = mkdtempSync('tests/fixtures/_audit_b4329/case-');
    mkdirSync(join(tmp, 'assets'), { recursive: true });
    writeFileSync(join(tmp, 'index.html'), '<script src="/assets/index-AAAAAAAA.js"></script>');
    writeFileSync(join(tmp, 'assets', 'index-AAAAAAAA.js'), 'export const x=1; // see index-BBBBBBBB.js');
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/check_dist_assets.mjs', '--json'], { encoding: 'utf8', env: { ...process.env, DIST_DIR: tmp } });
    } catch (e: any) { code = e.status ?? 1; out = String(e.stdout ?? ''); }
    expect(code).toBe(1);
    expect(out).toContain('dangling');
    rmSync(tmp, { recursive: true, force: true });
  });
});
