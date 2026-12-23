/**
 * B3943 — 四道「兜底闸门」接进 preflight（「缺数据落成具体结论」首次在发布路径上被强制）
 *
 * 此前这四道闸门只在会话里手动跑（`npm run audit:*`）：族内兜底、兜底互比棘轮、
 * 域型白名单 semantic、域外 verdict。也就是说**这条不变量在发版时没有任何强制**。
 * 本批把它们放在 tsc 之后 / build 之前（纯静态，实测合计 ~5.5s）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PRE = fs.readFileSync('scripts/preflight.mjs', 'utf8');

function before(a: string, b: string) {
  const ia = PRE.indexOf(a);
  const ib = PRE.indexOf(b);
  expect(ia).toBeGreaterThan(-1);
  expect(ib).toBeGreaterThan(-1);
  return ia < ib;
}

describe('B3943 兜底闸门进 preflight', () => {
  it('锁1：四道闸门都在，且都带各自的 gate 参数', () => {
    expect(PRE).toContain("'scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'");
    expect(PRE).toContain("'scripts/audit_fallback_comparisons.mjs', '--gate'");
    expect(PRE).toContain("'scripts/check_fallback_whitelist_domains.mjs', '--classify', '--gate'");
    expect(PRE).toContain("'scripts/audit_domain_fallbacks.mjs', '--gate-verdict'");
  });

  it('锁2：都排在 build 之前（纯静态先跑，构建失败时不必等 150s）', () => {
    expect(before("'--classify', '--gate'", "'vite build + server bundle'")).toBe(true);
    expect(before("'--gate-verdict'", "'vite build + server bundle'")).toBe(true);
  });

  it('锁3：闸门脚本自身仍有 --gate / --gate-verdict 语义（未被改成恒 0）', () => {
    expect(fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8')).toContain('process.exit(1)');
    expect(fs.readFileSync('scripts/audit_domain_fallbacks.mjs', 'utf8')).toContain('process.exit(1)');
    expect(fs.readFileSync('scripts/check_fallback_whitelist_domains.mjs', 'utf8')).toContain('process.exit(1)');
  });
});
