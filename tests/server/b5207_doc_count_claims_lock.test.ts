/**
 * B5207 —— **文档里的"步数/条数"也要与代码对拍**（B5206 的教训做成判据）
 *
 * 现场：发布检查清单写过「`preflight` 十六/十七步」（实际 17/18）、「代码卫生 31 条」（实际 33）。
 * 这类"数错了"不会让任何测试变红，却会让照着做的人**少跑一步**。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { countHygieneChecks, countPreflightSteps, claimsFromDoc } from '../../scripts/audit_doc_count_claims.mjs';

describe('B5207 文档数字对拍', () => {
  it('① 真跑：三项全部一致（exit 0）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_doc_count_claims.mjs'], { encoding: 'utf8' });
    expect(out).toContain('步数/条数与代码一致');
    // 不写死条数（B5233 加了一条 na 注册表 ⇒ 33→34）：只要两边同数即算一致
    const hygieneLine = out.split(String.fromCharCode(10)).find((l) => l.includes('代码卫生条目')) ?? '';
    const nums = hygieneLine.replace(/[^0-9 ]/g, ' ').trim().split(/\s+/).map(Number).filter((n) => Number.isFinite(n));
    expect(hygieneLine).not.toBe('');
    expect(nums.length).toBeGreaterThanOrEqual(2);
    expect(nums[0], `代码 ${nums[0]} 条 vs 文档 ${nums[1]} 条`).toBe(nums[1]);
    expect(out).toMatch(/代码 18/);
    expect(out).toMatch(/代码 17/);
  });

  it('② 计数器本身：`script:` 条目与 `run(` 调用（含 skipBuild 分支）', () => {
    const hyg = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(countHygieneChecks(hyg)).toBeGreaterThanOrEqual(30);
    const pre = fs.readFileSync('scripts/preflight.mjs', 'utf8');
    const st = countPreflightSteps(pre);
    expect(st.total).toBe(st.skipBuild + st.buildOnly);
    expect(st.buildOnly).toBe(1);          // 只有"vite build"那一步受 --skip-build 控制
  });

  it('③ 反证·解析器对"没写数字"的文档返回 NaN（不是猜一个）', () => {
    const c = claimsFromDoc('# 空文档\n');
    expect(Number.isNaN(c.hygiene)).toBe(true);
    expect(Number.isNaN(c.steps)).toBe(true);
  });

  it('④ 口径：不数 `verify:prod` 的"六条"（内部有条件 record，静数会把 10 当 6）', () => {
    const src = fs.readFileSync('scripts/audit_doc_count_claims.mjs', 'utf8');
    expect(src).toContain('条件 record');
    expect(src).not.toContain('countVerify');
  });
});
