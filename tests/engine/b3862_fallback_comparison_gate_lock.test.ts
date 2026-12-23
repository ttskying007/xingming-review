/**
 * B3862 — 把 B3861 那一类变成**棘轮闸门**："兜底值参与比较"
 *
 * B3861 修的是三元龙一处。形态本身（`const a = TBL[x] ?? 'X'`、`const b = TBL[y] ?? 'X'`，然后 `a === b`）
 * 会让"两侧都缺失"变成"相等" ⇒ 缺数据被读成合格结论。
 *
 * 本批扫了全 `src/engine`，并把判据**层层收紧**（每步都实测过）：
 *   ①"出现 `==` 且提到该变量" ⇒ **290 处**（`i % 10 === ganIdx` 这类噪声）
 *   ②"两侧都是兜底变量" ⇒ 42 处（跨函数误配）
 *   ③+邻近 40 行 ⇒ 40 处
 *   ④**两侧兜底字面量相同** ⇒ **28 处**（这才是 B3861 的毒点：`?? '地元龙'` 各来一次必恒等）
 * 剩下的 28 处需要领域裁定（bazi/date_selection 的五行判定居多），本轮不做完 ⇒
 * 用**棘轮**：数量不超过基线 28 就放行，涨了就红（`FALLBACK_CMP_BASELINE` 可覆盖）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { FALLBACK_CMP_BASELINE_EXPECTED, FALLBACK_CMP_BASELINE_SOURCE } from '../fixtures/fallback_cmp_baseline';

const SRC = fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8');

describe('B3862 兜底值参与比较 · 棘轮闸门', () => {
  it('锁1：当前命中 ≤ 基线（真跑 --gate 通过）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_fallback_comparisons.mjs', '--gate'], { encoding: 'utf8', env: { ...process.env, AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3862', COMPARE_EVIDENCE_FILE: 'tests/fixtures/_audit_b3862/compare.json' } });
    // B3868 起基线为 0（已清零）⇒ 打印"已清零"；此前是"棘轮"
    expect(out).toContain('✓');
  });

  it('锁2（反证）：基线压到 -1 ⇒ 立刻 exit 1（阈值真的生效；B3868 已清零，正常为 0 命中）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/audit_fallback_comparisons.mjs', '--gate'], {
        stdio: 'pipe',
        env: { ...process.env, FALLBACK_CMP_BASELINE: '-1', AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3862', COMPARE_EVIDENCE_FILE: 'tests/fixtures/_audit_b3862/compare.json' },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    expect(code).toBe(1);
  });

  it('锁3（反证）：塞一个"两侧同兜底字面量后互比"必须被计入', () => {
    const dir = 'tests/fixtures/_audit_b3862/_tmp_b3862_drill2'; // B3869: 不进 src/
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      `${dir}/bad.ts`,
      [
        'const TBL: Record<string, string> = {};',
        'export function f(x: string, y: string) {',
        "  const a = TBL[x] ?? '地元龙';",
        "  const b = TBL[y] ?? '地元龙';",
        '  return a === b;',
        '}',
        '',
      ].join(String.fromCharCode(10)),
    );
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/audit_fallback_comparisons.mjs', '--gate'], {
        stdio: 'pipe',
        env: { ...process.env, FALLBACK_CMP_BASELINE: '0', AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3862', COMPARE_EVIDENCE_FILE: 'tests/fixtures/_audit_b3862/compare.json' },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    expect(code).toBe(1); // 1 > 0（B3868 已清零）
  });

  it('锁4：判据与基线的文档在案（口径不许只活在代码里）', () => {
    expect(SRC).toContain(`const BASELINE = Number(${FALLBACK_CMP_BASELINE_SOURCE});`);
    expect(SRC).toContain('B3862e');
    expect(SRC).toContain('两侧兜底到同一个字面量');
  });
});
