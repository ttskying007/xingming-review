/**
 * B3868 — 棘轮清零：全 `src/engine` 的「两侧同兜底字面量后互比」= **0 处**
 *
 * 本批清掉最后 10 处（`tieban` 比和 +20、`luopan` 七十二龙 score 90、择日 `nayin/sanyuan/zhengwuxing`、
 * `bazi_structural` 的具名设防），并把基线降到 **0**：任何新增都会立刻红。
 *
 * 同时**三次扩了检测器对"设防"的识别**（每次都有实测依据）：
 *   ①`xxxResolved/xxxValid`（B3866）
 *   ②`x &&` 真值守卫 与 `x === ''` / `x !== ''`（B3868）
 *   ③显式豁免标记 `fallback-cmp-ok`（理由必须就地写在注释里）
 * 括号：检测器每次放宽都必须**同时证明它还能抓到毒点**（下面的反证锁）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { FALLBACK_CMP_BASELINE_EXPECTED, FALLBACK_CMP_BASELINE_SOURCE } from '../fixtures/fallback_cmp_baseline';

const GATE = 'scripts/audit_fallback_comparisons.mjs';

describe('B3868 棘轮清零', () => {
  it('锁1：当前 0 处（打印"已清零"）', () => {
    const out = execFileSync(process.execPath, [GATE, '--gate'], { encoding: 'utf8', env: { ...process.env, AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3868', COMPARE_EVIDENCE_FILE: 'tests/fixtures/_audit_b3868/compare.json' } });
    expect(out).toContain('已清零');
    const d = JSON.parse(execFileSync(process.execPath, [GATE, '--json'], { encoding: 'utf8', env: { ...process.env, AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3868', COMPARE_EVIDENCE_FILE: 'tests/fixtures/_audit_b3868/compare.json' } }));
    expect(d.hits).toBe(0);
  });

  it('锁2（反证）：塞一个无设防的毒点必须 exit 1（宽化后仍抓得到）', () => {
    const dir = 'tests/fixtures/_audit_b3868/_tmp_b3868_drill2'; // B3869: 不进 src/
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      `${dir}/bad.ts`,
      ['const TBL: Record<string, string> = {};', 'export function f(x: string, y: string) {',
        "  const a = TBL[x] ?? '土';", "  const b = TBL[y] ?? '土';", '  return a === b;', '}', ''].join(String.fromCharCode(10)),
    );
    let code = 0;
    try {
      execFileSync(process.execPath, [GATE, '--gate'], { stdio: 'pipe', env: { ...process.env, AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3868', COMPARE_EVIDENCE_FILE: 'tests/fixtures/_audit_b3868/compare.json' } });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    expect(code).toBe(1);
  });

  it('锁3（反证）：加了 Resolved 守卫的同款写法必须**不**被计（防止检测器只会喊）', () => {
    const dir = 'tests/fixtures/_audit_b3868/_tmp_b3868_drill3'; // B3869: 不进 src/
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      `${dir}/ok.ts`,
      ['const TBL: Record<string, string> = {};', 'export function f(x: string, y: string) {',
        "  const aRaw = TBL[x]; const bRaw = TBL[y];", "  const a = aRaw ?? '土';", "  const b = bRaw ?? '土';",
        '  const wxResolved = !!aRaw && !!bRaw;', '  return wxResolved && a === b;', '}', ''].join(String.fromCharCode(10)),
    );
    let code = 0;
    try {
      execFileSync(process.execPath, [GATE, '--gate'], { stdio: 'pipe', env: { ...process.env, AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3868', COMPARE_EVIDENCE_FILE: 'tests/fixtures/_audit_b3868/compare.json' } });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    expect(code).toBe(0); // 已设防 ⇒ 不算风险
  });

  it('锁4：基线为 0，且脚本注释记录了三次宽化与对应反证', () => {
    const src = fs.readFileSync(GATE, 'utf8');
    expect(src).toContain(FALLBACK_CMP_BASELINE_SOURCE);
    expect(src).toContain('B3868');
    expect(src).toContain('fallback-cmp-ok');
  });
});

describe('B3870 基线单一真源（防止"清零一次打红 5 个锁"重演）', () => {
  it('锁5：所有相关锁都不再各写一份基线数字', () => {
    const files = [
      'tests/engine/b3862_fallback_comparison_gate_lock.test.ts',
      'tests/engine/b3863_facing_wuxing_unknown_lock.test.ts',
      'tests/engine/b3864_nianshantou_yanggong_lock.test.ts',
      'tests/engine/b3865_huangji_lifecycle_resolved_lock.test.ts',
      'tests/engine/b3866_dateselection_qizheng_guard_lock.test.ts',
      'tests/engine/b3867_star_element_resolved_lock.test.ts',
      'tests/engine/b3868_ratchet_zero_lock.test.ts',
    ];
    const offenders: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      // 允许注释里提到历史值；只查代码里直接写死的 `FALLBACK_CMP_BASELINE || <数字>`
      const codeLines = src.split(String.fromCharCode(10)).filter((l) => {
        const t = l.trim();
        return !t.startsWith('*') && !t.startsWith('//');
      });
      for (const l of codeLines) {
        if (/FALLBACK_CMP_BASELINE \|\| \d/.test(l)) offenders.push(`${f}: ${l.trim().slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('锁6：`FALLBACK_CMP_BASELINE_SOURCE` 与脚本里的常量一致（改一处即可）', () => {
    const gate = fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8');
    expect(gate).toContain(`const BASELINE = Number(${FALLBACK_CMP_BASELINE_SOURCE});`);
    expect(FALLBACK_CMP_BASELINE_EXPECTED).toBe(0);
  });
});
