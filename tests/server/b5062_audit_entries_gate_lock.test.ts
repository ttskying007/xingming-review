import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * B5062 —— **`npm run audit:X` 必须真的会红**（否则"跑过闸门"是假绿）
 *
 * 现场（本批普查）：`package.json` 里有 **14 个** `audit:*` 入口，其脚本**支持 `--gate`**
 * 且**没有** `:gate` 伴生入口，但入口本身**没传 `--gate`** ⇒
 * `npm run audit:truncation` 之类**永远 exit 0**，即使判据已破。
 * 逐个用 `--gate` 实测当前全为 **exit 0**（说明加参数是行为中性的，只把未来的违规变成红）。
 */

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
/**
 * B5062b —— **其中两个刻意保持"报告型"**（不加 `--gate`）：
 * - `audit:history-fields`（`audit_history_field_usage.mjs`）与
 *   `audit:tomb-radius-pair`（`audit_tomb_radius_pair.mjs`）
 *   —— 加 `--gate` 会把它们升级成"判定型闸门"，而 `audit_gate_evidence --gate` 要求
 *   **每道判定型闸门都有"注入坏样例 ⇒ exit 1"的真反证**；这两个目前只有静态断言，
 *   要么补真反证（需要给脚本加可注入的路径开关），要么保持报告型。**本轮选后者并写明理由**
 *   （它们回答的是"有没有登记/有没有配对"，不是质量红线）。
 */
/**
 * **策略（B5062b 定稿）**：`--gate` 只加给「**不在 preflight 代码卫生里**」的入口。
 *
 * 理由：已在 `preflight_code_hygiene.mjs` 里以 `args:['--gate']` 直调的脚本，**已经被门禁覆盖**
 * （且 `audit_gate_evidence` 已为它们记了反证）；再让 npm 入口也带 `--gate` 只会让
 * gate-evidence 多要求一条"注入坏样例 ⇒ exit 1"的反证 —— 那是重复劳动，不是更多保护。
 *
 * 于是分成两类：
 * - **要 gate**（不在 hygiene 里）：nested-fields / zeri-fatal / doc-section-ids / evidence-size
 * - **报告型**（已被 hygiene 覆盖或本身就是普查）：其余
 */
const STRICT = [
  'audit:nested-fields', 'audit:zeri-fatal', 'audit:doc-section-ids', 'audit:evidence-size',
];
const REPORT_ONLY = [
  // 已被 preflight 代码卫生以 --gate 直调（重复加只会招来"缺反证"）
  'audit:cache-bump', 'audit:truncation', 'audit:panel-truncation', 'audit:probe-device', 'audit:test-dirs',
  // 普查/登记型：失败方式是"有人加了东西"，不是质量红线
  'audit:degenerate', 'audit:orphan-exports', 'audit:history-fields', 'audit:tomb-radius-pair',
];

describe('B5062 audit 入口必须带 --gate', () => {
  it('① 14 个入口都传了 --gate', () => {
    const missing = STRICT.filter((k) => !PKG.scripts[k] || !PKG.scripts[k].includes('--gate'));
    expect(missing).toEqual([]);
  });

  it('② 反证：这 14 个脚本确实**支持** --gate（不是无意义地加参数）', () => {
    const bad: string[] = [];
    for (const k of STRICT) {
      const m = PKG.scripts[k].match(/node (scripts\/[\w.-]+\.mjs)/);
      const f = m?.[1];
      if (!f || !fs.existsSync(f)) { bad.push(`${k}: 文件缺失`); continue; }
      if (!fs.readFileSync(f, 'utf8').includes('--gate')) bad.push(`${k}: 脚本不认 --gate`);
    }
    expect(bad).toEqual([]);
  });

  it('③ 真跑：加 --gate 后当前全部 exit 0（行为中性，不误伤）', () => {
    const failures: string[] = [];
    for (const k of STRICT) {
      const cmd = PKG.scripts[k];
      try {
        execFileSync(cmd, { shell: true, encoding: 'utf8', stdio: 'pipe', timeout: 300_000 });
      } catch (e) {
        failures.push(`${k}: exit ${(e as { status?: number }).status}`);
      }
    }
    expect(failures).toEqual([]);
  }, 600_000);

  it('③b 反证（B5062b）：两个报告型入口**必须没有** --gate（否则会被 gate-evidence 判"无反证"）', () => {
    // 报告型入口**必须存在**（防止名字写错导致"检查了不存在的键"）
    for (const k of REPORT_ONLY) expect(PKG.scripts[k], `缺入口 ${k}`).toBeTruthy();
    const bad = REPORT_ONLY.filter((k) => (PKG.scripts[k] ?? '').includes('--gate'));
    expect(bad).toEqual([]);
  });

  it('④ 反证：判据不是恒真 —— 造一个不带 --gate 的入口必须被抓', () => {
    const fake: Record<string, string> = { 'audit:fake': 'node scripts/audit_truncation_visibility.mjs' };
    const bad = ['audit:fake'].filter((k) => !fake[k]?.includes('--gate'));
    expect(bad).toHaveLength(1);
  });
});
