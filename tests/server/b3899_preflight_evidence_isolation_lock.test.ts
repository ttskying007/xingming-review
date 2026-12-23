/**
 * B3899 — 证据隔离闸门进**发布门禁**（不是只在会话里手动跑）
 *
 * 由来：B3894/B3896 那类"测试改写 tracking 证据"单测看不出来（单跑都绿），
 * 只有整片跑完看 `git status` 才看得见；所以必须挂到 preflight 上，让每次发布都被检查一次。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/preflight.mjs', 'utf8');

function idx(needle: string) {
  const i = SRC.indexOf(needle);
  expect(i, `preflight 里找不到：${needle}`).toBeGreaterThan(-1);
  return i;
}

describe('B3899 preflight 含证据隔离闸门', () => {
  it('锁1：步骤存在且调用 --gate', () => {
    expect(SRC).toContain("'证据隔离（测试不许改写 docs/evidence）'");
    expect(SRC).toContain("'scripts/check_evidence_isolation.mjs', '--gate'");
  });

  it('锁2：位置在 tsc 之前（几秒的静态扫描不该排在几十秒的类型检查后面）', () => {
    expect(idx("'scripts/check_evidence_isolation.mjs', '--gate'")).toBeLessThan(idx("run('tsc --noEmit'"));
  });

  it('锁3：npm 入口存在（README/AGENTS 说的 `npm run audit:evidence-isolation`）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:evidence-isolation']).toBe('node scripts/check_evidence_isolation.mjs --gate');
  });
});
