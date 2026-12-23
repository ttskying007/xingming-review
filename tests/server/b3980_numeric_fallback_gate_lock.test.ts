/**
 * B3980 — numeric（数字兜底）棘轮接进门禁：基线 3，新增即红
 *
 * numeric 档 = 兜底值是**非零数字**（分数/权重/位权）。它比 proper 更隐蔽：数字看起来天然"中性"，
 * 但它一旦进加权或阈值就会变成结论（B3911 默认值+阈值、B3975 分数兜 50 进 35% 权重、B3974 卦数兜 8 进百位）。
 *
 * 本批收尾后实测 **3** 处，全部是**设计好的三态哨兵**（`-1` + 下游 `>= 0` 守卫）：
 * - `name/yinxingyi.ts` 康熙笔画未知 ⇒ -1（字段注释写明，下游 `strokes > 0` 才用）
 * - `ziwei/ziwei_dayun_enhanced.ts` 六合宫缺 ⇒ -1（`if (liuheIdx >= 0)` 才用）
 * - `huangji/huangji_bazi_integration.ts` 流年分未算 ⇒ -1（B3977 引入，列入 missingSignals）
 *
 * 闸门：`--gate-numeric`（基线 `NUMERIC_FALLBACK_BASELINE`，默认 3），已接进 `preflight` 既有步骤（不新增 run 行）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_domain_fallbacks.mjs';
const PRE = fs.readFileSync('scripts/preflight.mjs', 'utf8');
const SRC = fs.readFileSync(SCRIPT, 'utf8');

function run(env: Record<string, string> = {}): number {
  try {
    execFileSync(process.execPath, [SCRIPT, '--gate-numeric'], {
      stdio: 'ignore',
      env: { ...process.env, AUDIT_CLASSIFY_FILE: 'tests/fixtures/_audit_b3980/classify.json', ...env },
    });
    return 0;
  } catch (e) {
    return (e as { status?: number }).status ?? 1;
  }
}

describe('B3980 numeric 棘轮', () => {
  it('锁1：当前基线通过（numeric ≤ 3，且 verdict/proper 仍为 0）', () => {
    fs.mkdirSync('tests/fixtures/_audit_b3980', { recursive: true });
    expect(run()).toBe(0);
  });

  it('锁2（反证）：把基线压到 2 ⇒ exit 1（棘轮真会红）', () => {
    expect(run({ NUMERIC_FALLBACK_BASELINE: '2' })).toBe(1);
  });

  it('锁3：preflight 复用既有步骤，参数含 --gate-numeric', () => {
    expect(PRE).toContain("'--gate-numeric'");
    const runs = PRE.split(String.fromCharCode(10)).filter((l) => l.startsWith('run(')).length;
    // 同 b3953：不写死总步数（B4022c 教训），只断言「复用既有步骤、不新增 run 行」
    expect(runs).toBeGreaterThanOrEqual(10);
    const numericRuns = PRE.split(String.fromCharCode(10)).filter((l) => l.startsWith('run(') && l.includes('--gate-numeric')).length;
    expect(numericRuns).toBe(1);
    expect(SRC).toContain("process.argv.includes('--gate-numeric')");
    expect(SRC).toContain('NUMERIC_FALLBACK_BASELINE');
  });

  it('锁4：剩余 3 处均为 -1 哨兵（不是默认值冒充具体值）', () => {
    const names = fs.readFileSync('src/engine/name/yinxingyi.ts', 'utf8');
    const lianhe = fs.readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf8');
    const hji = fs.readFileSync('src/engine/huangji/huangji_bazi_integration.ts', 'utf8');
    expect(names).toContain('?? -1');
    expect(names).toContain('a.strokes > 0');          // 下游守卫
    expect(lianhe).toContain('?? -1');
    expect(lianhe).toContain('liuheIdx >= 0');         // 下游守卫
    expect(hji).toContain('return -1');
    expect(hji).toContain('liunianScore >= 0');        // 下游守卫
  });
});
