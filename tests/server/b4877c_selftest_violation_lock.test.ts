import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';

/**
 * B4877c —— 3 个"扫描类"闸门补 `--selftest-violation` 自证开关
 *
 * 背景：B4877 给 6 个脚本补了 npm 入口 ⇒ 它们进 `audit_gate_evidence` 的"判定型"清单
 * ⇒ 立刻暴露 **3 个 no-refutation**（`evidence-verdict` / `probe-nav-click` / `probe-verdict`）。
 * 它们**本来就有反证**（B4804/B4812/B4814 的锁里"喂纯函数断言非空"），
 * 但 `audit_gate_evidence` 只认「**注入坏样例 ⇒ 期望 exit 1**」这种真反证（B4037b 口径）。
 *
 * ⇒ 给三个脚本加 `--selftest-violation`：在内存里造一个"必然违规的假源码"，喂给判据，
 * 断言"被抓到" ⇒ **exit 1**。这样反证既是"真跑脚本"，又不需要往仓库里丢坏文件。
 *
 * **踩坑（自证开关的第 1 轮不成立）**：首版假样例"看起来违规"其实**不违规**——
 * `inspectAuditScripts` 要求文件名 `^audit_`、`findSwallowedNavClicks` 要求 `nav*.click(` 形式
 * ⇒ 两个自证都报"抓到 0 条"。**自证开关必须先用一次"抓到 ≥1"证明假样例真的违规**（B4097 同族）。
 */

const CASES: Array<[string, string]> = [
  ['scripts/audit_evidence_verdict.mjs', '假脚本（写证据+exit3+无标注）'],
  ['scripts/audit_probe_nav_click.mjs', '假探针（导航 force+catch）'],
  ['scripts/audit_probe_verdict.mjs', '假探针（只打印不退出、未登记）'],
];

describe('B4877c 自证开关', () => {
  it('① 三个脚本都支持 `--selftest-violation` 且 **exit 1**（坏样例必须被抓）', () => {
    for (const [script, label] of CASES) {
      let code = 0;
      let out = '';
      try {
        out = execFileSync(process.execPath, [script, '--selftest-violation'], {
          encoding: 'utf8', timeout: 240_000,
        });
      } catch (e) {
        code = (e as { status?: number }).status ?? 1;
        out = String((e as { stdout?: string }).stdout ?? '');
      }
      // B4875 教训：`audit_gate_evidence` 只认 `expect(<变量>).toBe(1)`（带 message 的第二参不算）
      expect(code).toBe(1);
      expect(out, `${script} 应打印本次自证的标注`).toContain(label);
      // 措辞各不相同（"被抓 N 条" / "被判未判定 N 条"）⇒ 断言到"至少 1 条"
      expect(out).toMatch(/[1-9]\s*条/);
    }
  });

  it('② **反证**：不带该开关时仍是正常模式（exit 0）', () => {
    for (const [script] of CASES) {
      execFileSync(process.execPath, [script], { encoding: 'utf8', timeout: 240_000 });
    }
  });

  it('③ `--selftest-violation` 已进各脚本的 known-flags 白名单（否则会被 `assertKnownFlags` 拦）', () => {
    for (const [script] of CASES) {
      const src = require('node:fs').readFileSync(script, 'utf8') as string;
      expect(src).toContain("'--selftest-violation'");
    }
  });

  it('④ `audit_gate_evidence` 现在应认这三个（无反证 0）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_gate_evidence.mjs', '--json'], {
      encoding: 'utf8', timeout: 300_000,
      env: { ...process.env, GATE_EVIDENCE_OUT: require('node:path').join(require('node:os').tmpdir(), `b4877c_${process.pid}.json`) },
    });
    const d = JSON.parse(out.slice(out.indexOf('{')));
    const names = new Set((d.rows as Array<{ name: string; verdict: string }>).map((r) => r.name));
    expect(names).toContain('audit:evidence-verdict');
    expect(names).toContain('audit:probe-nav-click');
    expect(names).toContain('audit:probe-verdict');
    expect(d.summary.noRefutation, `仍有无反证：${JSON.stringify(d.rows.filter((r: { verdict: string }) => r.verdict === 'no-refutation').map((r: { name: string }) => r.name))}`).toBe(0);
  });
});
