/**
 * B5683（复审 ERR-01）—— 221 个静默兜底候选必须**分类**，不能一刀切判缺陷。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function run(): any {
  const out = execFileSync(process.execPath, ['scripts/triage_silent_fallbacks.mjs', '--json'], {
    cwd: ROOT, encoding: 'utf8', timeout: 180_000, maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(out);
}

describe('B5683 · 静默兜底分诊', () => {
  it('分类之和 = 候选总数；业务类 > 0', () => {
    const j = run();
    const sum = Object.values(j.counts).reduce((a: number, b: any) => a + Number(b), 0);
    expect(sum).toBe(j.total);
    expect(j.counts['business-table']).toBeGreaterThan(0);
    /**
     * B5684：业务表默认值必须**全部已登记**（白名单）——
     * 新增一处 `TBL[x] || '业务默认'` 而未登记时，这条会红（与 silent-fallback 闸门互补）。
     */
    expect(j.businessUnregistered, '有未登记的业务表默认值（先在 SAFE_FALLBACK_TABLES 写 reason）').toBe(0);
  });

  it('221 个候选必须**全部归类**（unclassified 0——新候选要么补规则、要么人工看）', () => {
    const j = run();
    expect((j.unclassified ?? []).length).toBe(0);
  });

  it('业务类必须进清单（带 file:line 与代码）', () => {
    const j = run();
    expect(Array.isArray(j.business)).toBe(true);
    expect(j.business.length).toBe(j.counts['business-table']);
    expect(j.business[0]).toHaveProperty('file');
    expect(j.business[0]).toHaveProperty('line');
    expect(j.business[0]).toHaveProperty('code');
  });

  it('质量元数据类单独列出（精度替代必须可见）', () => {
    const j = run();
    expect(Array.isArray(j.quality)).toBe(true);
    for (const q of j.quality) expect(String(q.table)).toMatch(/ACCURACY|CONFIDENCE|RESOLUTION/i);
  });
});
