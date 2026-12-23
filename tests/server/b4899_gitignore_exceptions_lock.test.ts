import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4899 —— `.gitignore` 的**例外规则**必须真的生效（B3352/B3869 的守卫）
 *
 * 背景：`_tmp_*` 是**全局忽略**（防临时文件入库），但 `docs/evidence/_tmp_*` 是**跟踪证据**
 * （B3352 的例外），`tests/fixtures/_audit_ … /` 是**演练目录**（B3869 的例外，跑完即删）。
 *
 * 这三条规则但凡写反一条：
 * - 证据被忽略 ⇒ **docs/evidence 里的锁证据进不了库**（B3897 的隔离闸门会以为「没有证据」）；
 * - 临时文件不被忽略 ⇒ **每批都往 git 里塞垃圾**（AGENTS 防崩守则 #6）。
 *
 * 实测（2026-11-23）：
 * ```
 * TRACKED: docs/evidence/_tmp_b4899_probe.json   ← 例外生效
 * IGNORED: _tmp_b4899_probe.mjs                  ← 全局规则生效
 * IGNORED: tests/fixtures/_audit_b4899/a.mjs     ← 演练例外生效
 * TRACKED: 批命/App.tsx                          ← 已跟踪不受 /批命/ 影响
 * IGNORED: 补充资料/x.pdf                        ← 用户古籍不入库（AGENTS：任何脚本不许动）
 * ```
 */

/** 包装：execFileSync 在"不被忽略"时抛 ENOENT? 不 —— 退出码 1 抛错 */
function isIgnored(p: string): boolean {
  try {
    execFileSync('git', ['check-ignore', '-q', p], { stdio: ['ignore', 'ignore', 'ignore'] });
    return true;
  } catch {
    return false;
  }
}

describe('B4899 .gitignore 例外规则', () => {
  it('① `docs/evidence/_tmp_*` **不被忽略**（B3352 的例外）', () => {
    expect(isIgnored('docs/evidence/_tmp_b4899_probe.json')).toBe(false);
  });

  it('② 根目录 `_tmp_*` **被忽略**（全局规则）', () => {
    expect(isIgnored('_tmp_b4899_probe.mjs')).toBe(true);
  });

  it('③ `tests/fixtures/_audit_*/` **被忽略**（B3869 演练目录）', () => {
    expect(isIgnored('tests/fixtures/_audit_b4899/a.mjs')).toBe(true);
  });

  it('④ `批命/App.tsx` **不受 `/批命/` 影响**（已跟踪文件照常进库）', () => {
    expect(isIgnored('批命/App.tsx')).toBe(false);
  });

  it('⑤ `补充资料/` **被忽略**（16.1GB 用户古籍，AGENTS：任何脚本不许动）', () => {
    expect(isIgnored('补充资料/x.pdf')).toBe(true);
  });

  it('⑥ **反证**：三条例外注释都在 `.gitignore` 里（防被静默删除）', () => {
    const gi = fs.readFileSync('.gitignore', 'utf8');
    expect(gi).toMatch(/^!docs\/evidence\/_tmp_\*$/m);
    expect(gi).toMatch(/^_tmp_\*$/m);
    expect(gi).toMatch(/^\/tests\/fixtures\/_audit_\*\/$/m);
    expect(gi).toMatch(/^\/补充资料\/$/m);
  });
});
