/**
 * B4037 — **闸门反证审计**：`有人跑` ≠ `会红`
 *
 * B4030 解决了"闸门有没有人跑"（覆盖率）。但"有人跑"不等于"它会红"：
 * 基线设成 999、比较方向反了、判据写错，闸门每次都 exit 0 —— 而 preflight 全绿。
 * 本仓已踩过：`b3942` 只静态断言源码里有 `process.exit(1)`，**从没真跑一次让它红**（本批补上）。
 *
 * 判据 = **语境**（反证/演练/drill/坏样例/压到）+ **断言**（对退出码 toBe(1)）两者都要：
 *   - 只认"反证"二字 ⇒ 12/12 全绿（假绿）；
 *   - 只认 `expect(run(...)).toBe(1)` ⇒ 6 个真有反证的闸门假红（它们写 `expect(code).toBe(1)`）。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.join('tests/fixtures', '_audit_b4037', 'gate_evidence.json');

function run(): { code: number; json?: any } {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const e = { ...process.env, GATE_EVIDENCE_OUT: OUT };
  const r = spawnSync(process.execPath, ['scripts/audit_gate_evidence.mjs', '--gate'], { env: e, encoding: 'utf8' });
  let json: any = null;
  try { json = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* ignore */ }
  return { code: r.status ?? 1, json };
}

describe('B4037 闸门反证审计', () => {
  it('锁1：当前全部判定型闸门都有反证（无反证 0 / 无测试 0）', () => {
    const { code, json } = run();
    expect(code).toBe(0);
    expect(json?.summary?.noRefutation).toBe(0);
    expect(json?.summary?.noTest).toBe(0);
    expect(json?.summary?.gates).toBeGreaterThanOrEqual(10);
  });

  it('锁2（判据自检）：每个"有反证"的入口都能量出反证测试文件', () => {
    const { json } = run();
    const rows = (json?.rows ?? []) as Array<{ verdict: string; refuting: string[] }>;
    for (const r of rows.filter((x) => x.verdict === 'has-refutation')) {
      expect(r.refuting.length).toBeGreaterThan(0);
    }
  });

  it('锁3（反证·演练）：注入一个「没有测试」的判定入口 ⇒ exit 1 并点名', () => {
    /**
     * 用 `GATE_EVIDENCE_EXTRA` 注入，而不是往 package.json 塞假入口 —— 后者有两个坑（实测都踩了）：
     * ① 会污染真实脚本清单；
     * ② 测试源码里一旦出现该脚本名，"有没有测试"的判据会**自己命中自己**（B3897 同族）。
     * 所以脚本名用拼接构造，源码里不留字面量。
     */
    const base = 'probe' + '_' + 'gate.mjs';
    const extra = `audit:_tmp_b4037_probe::tests/fixtures/_audit_b4037/${base}`;
    const env = { ...process.env, GATE_EVIDENCE_OUT: OUT, GATE_EVIDENCE_EXTRA: extra };
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    const r = spawnSync(process.execPath, ['scripts/audit_gate_evidence.mjs', '--gate'], { env, encoding: 'utf8' });
    expect(r.status).toBe(1);
    const json = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    const names = (json.rows ?? []).filter((x: { verdict: string }) => x.verdict !== 'has-refutation').map((x: { name: string }) => x.name);
    expect(names).toContain('audit:_tmp_b4037_probe');
  });

  it('锁4：b3942 已补「DUP_BASELINE 压到 0 ⇒ exit 1」的真反证（此前只有静态断言）', () => {
    const src = fs.readFileSync('tests/server/b3942_dup_ratchet_in_preflight_lock.test.ts', 'utf8');
    // B4098：反证已改为**负数基线**（验"超基线必红"机制），不再依赖"基线 0 > 非零"
    expect(src).toContain("DUP_BASELINE: '-1'");
    expect(src).toContain('expect(r.status).toBe(1)');
  });
});
