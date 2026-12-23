/**
 * B4762 —— `audit:cache-bump` 必须覆盖"在 yin/index.ts 里 inline 新增报告字段"这一类
 * （旧版清单刻意不含 index.ts ⇒ B4693b/B4705/B4730 三次新增字段都没被盯到）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/audit_cache_version_bump.mjs';

describe('B4762 形状漂移判据', () => {
  it('① 脚本含 shapeDriftSince 与字段行判据', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('function shapeDriftSince');
    expect(s).toContain('function isFieldLine');
    expect(s).toContain('src/engine/fengshui/yin/index.ts');
  });

  it('② 噪声排除（className/type/color… 这些不算字段）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain("'className', 'type', 'color'");
  });

  it('③ 真仓：bump 之后 shapeDrift 为 0（本次 bump 就是为它做的）', () => {
    const out = JSON.parse(require('node:child_process').execFileSync('node', ['scripts/audit_cache_version_bump.mjs', '--json'], { encoding: 'utf8' }));
    expect(out.shapeDrift.length).toBe(0);
    /**
     * B4774 迁移：原来钉死 `2026-11-18-92`，每次 bump 都要改锁（B4435 已判决"锁不要钉死会变的数字"）。
     * 改为能力断言：格式合法 + 与源码常量一致（**递增**由 bump 流程保证，不在这里判）。
     */
    expect(out.version).toMatch(/^\d{4}-\d{2}-\d{2}-\d+$/);
    const src = fs.readFileSync('server/fengshui_cache.ts', 'utf8');
    expect(src).toContain(`export const FS_ENGINE_CACHE_VERSION = '${out.version}'`);
  });

  it('④ 反证：`--since` 回退到上次 bump 之前 ⇒ 必须列出 ≥3 个"新增字段"提交（B4693b/B4705/B4730）', () => {
    const out = JSON.parse(require('node:child_process').execFileSync('node', ['scripts/audit_cache_version_bump.mjs', '--json', '--since', 'e5175266e'], { encoding: 'utf8' }));
    expect(out.shapeDrift.length).toBeGreaterThanOrEqual(3);
    const fields = out.shapeDrift.flatMap((d: { addedFields: string[] }) => d.addedFields).join('|');
    expect(fields).toContain('mountainLayersBasis');
    expect(fields).toContain('curtainSpreadBasis');
  });
});
