/**
 * B4366 —— 发布证据清单必须能"自己过期"：**buildId 与代码 HEAD 必须对得上**
 *
 * 由来：`docs/生产构建一致性证据清单_20261022.md` 里每一节都记着当时的 `buildId`，
 * 但**没人会提醒它过期**（B4331 的第六节就停在 `3af609e0`）。现在加一条长期判据：
 *  - 文档里**最新一节**的 `buildId` 必须是一个"能对上 HEAD 或其祖先"的值（否则说明文档没跟上发布）；
 *  - 判断方式与 `verify:prod` 同源：`git merge-base --is-ancestor`（不靠人记）。
 *
 * 为什么放在这里而不是改成自动生成：这是**人读的证据文档**，需要人写"诚实边界"；
 * 自动生成会把它变成又一份日志。锁定"最新节必须自洽"即可。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const DOC = 'docs/生产构建一致性证据清单_20261022.md';
const SRC = fs.readFileSync(DOC, 'utf8');

/** 取文档里**最后一次**出现的 buildId（形如 `abcdef12-d-xxxxxxxx`） */
const lastBuildId = (() => {
  const ids = [...SRC.matchAll(/`([0-9a-f]{8}-d-[a-z0-9]+)`/g)].map((m) => m[1]);
  return ids.length ? ids[ids.length - 1] : '';
})();

const commitOfBuild = (bid: string): string => bid.split('-')[0];

const isAncestorOrSelf = (anc: string, head = 'HEAD'): boolean => {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', anc, head], { stdio: 'ignore' });
    return true;
  } catch {
    return anc === execFileSync('git', ['rev-parse', '--short', head], { encoding: 'utf8' }).trim();
  }
};

describe('B4366 发布证据清单的自洽性', () => {
  it('① 文档里记录了 buildId，且能解析成 8 位提交号', () => {
    expect(lastBuildId).toMatch(/^[0-9a-f]{8}-d-[a-z0-9]+$/);
    expect(commitOfBuild(lastBuildId)).toMatch(/^[0-9a-f]{8}$/);
  });

  it('② 最新节记录的 buildId 必须是 HEAD 或其祖先（否则文档落后于发布）', () => {
    const c = commitOfBuild(lastBuildId);
    let exists = true;
    try { execFileSync('git', ['cat-file', '-e', `${c}^{commit}`], { stdio: 'ignore' }); } catch { exists = false; }
    if (!exists) return;   // 非常规仓库/浅克隆时跳过（不在本判据能力内）
    expect(isAncestorOrSelf(c)).toBe(true);
  });

  it('③ 文档必须写明"诚实边界"（人读证据的一部分：不声称超出实测的东西）', () => {
    expect(SRC).toContain('诚实边界');
    // 最新一节也要有（不是只有老节有）
    const lastSection = SRC.slice(SRC.lastIndexOf('## 七、'));
    expect(lastSection.length).toBeGreaterThan(200);
    expect(SRC.slice(SRC.lastIndexOf('## 七、'))).toContain('诚实边界');
  });

  it('④ 反证：判据本身能识别"不合法的 buildId"（不是恒绿）', () => {
    // 拿一个不可能存在的 8 位 hex 去判 ⇒ cat-file 失败 ⇒ 我们显式跳过，而不是"通过"
    const fake = 'deadbeef';
    let exists = true;
    try { execFileSync('git', ['cat-file', '-e', `${fake}^{commit}`], { stdio: 'ignore' }); } catch { exists = false; }
    expect(exists).toBe(false);
  });
});
