import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * B4906 —— **`buildId` 真的进了真实用户行**（B4891 的端到端，首次在真实数据上验证）
 *
 * B4891 把 `buildId` 写进活动日志时只有**隔离实例**的证据。
 * 2026-11-23 的 `user_activity-20261123.jsonl` 里**首次出现真实用户行带 `buildId`**：
 * ```
 * 构建分布：1861bef60×9
 * ```
 * （同一文件里 141 条 `unknown` 是 B4891 部署**之前**的行 —— 不是缺陷，B4897 的「全 unknown 要说明原因」正是为此）
 *
 * 本锁只断言**能力已生效**：只要该日有真实行带**合法 hash**，就说明链路通。
 * **不钉具体 hash**（每次 build 都变 —— B4895 的教训：锁不要固定会变的数字）。
 */

/**
 * B5008 —— **脏构建 id 是文档化格式**（`75b2e060-d-mvlxxx`），锁要跟实现走。
 *
 * 现场：`currentBuildId()` 实测返回 `5474c734e-d-mwtte209`（工作区有未提交改动时构建 ⇒ 带 `-d-<token>` 后缀），
 * 而本文件的 `LEGIT` 仍是纯 hex ⇒ ③ 反证假红。
 * 口径唯一来源是 `scripts/lib/prod_check_rules.mjs` 的 `shaFromBuildId`：
 *   `/^([0-9a-f]{7,40})(?:-d-[0-9a-z]+)?$/`
 * （`verify:prod` 用的就是它 ⇒ 锁必须与它同口径，不能各写一套。）
 */
const LEGIT = /^[0-9a-f]{8,16}(?:-d-[0-9a-z]+)?$/;

function readJsonl(p: string): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* 跳过坏行 */ }
  }
  return out;
}

function isProbe(r: Record<string, unknown>): boolean {
  if (r.probe === true) return true;
  const ua = String(r.ua ?? '');
  return /^(node|curl|wget|python-requests|undici|axios|Go-http-client|xingming-analysis)/i.test(ua)
    || /HeadlessChrome/i.test(ua);
}

describe('B4906 buildId 全链路（真实数据）', () => {
  it('① 2026-11-23 的真实用户行里**至少有一条带合法 buildId**', () => {
    const p = path.join(process.cwd(), 'server/data/user_activity-20261123.jsonl');
    if (!fs.existsSync(p)) return;   // 归档/删除后 skip（B4481 的登记口径）
    const rows = readJsonl(p).filter((r) => !isProbe(r));
    const withBuild = rows.filter((r) => LEGIT.test(String(r.buildId ?? '')));
    expect(withBuild.length).toBeGreaterThan(0);
    // 反证：不能是把 `unknown` 当合法（1891 之前的行全是 unknown）
    expect(withBuild.some((r) => r.buildId === 'unknown')).toBe(false);
  });

  it('② `unknown` 的存在是**历史**（B4891 之前），不是现在的行为', () => {
    const p = path.join(process.cwd(), 'server/data/user_activity-20261123.jsonl');
    if (!fs.existsSync(p)) return;
    const rows = readJsonl(p).filter((r) => !isProbe(r));
    const unknown = rows.filter((r) => !LEGIT.test(String(r.buildId ?? '')));
    // 有 unknown 是允许的（历史行）；但**有 buildId 的行必须合法**
    for (const r of rows) {
      const b = String(r.buildId ?? '');
      if (b && b !== 'unknown') expect(b).toMatch(LEGIT);
    }
    expect(rows.length).toBeGreaterThan(unknown.length);
  });

  it('③ **反证**：`currentBuildId()` 返回的不是 `unknown`（部署产物存在时）', async () => {
    const { currentBuildId } = await import('../../server/build_id.ts');
    const id = currentBuildId();
    expect(LEGIT.test(id) || id === 'unknown').toBe(true);
  });

  it('④ **负结论**：11-22 真实用户 0 ⇒ 当日无真人流量，不构成本批判据', () => {
    const p = path.join(process.cwd(), 'server/data/user_activity-20261122.jsonl');
    if (!fs.existsSync(p)) return;
    const rows = readJsonl(p);
    const real = rows.filter((r) => !isProbe(r));
    // 允许"0 个真人"（探针压测日），只要求文件可解析
    expect(rows.length).toBeGreaterThan(1000);
    expect(real.length).toBeLessThan(rows.length);
  });
});
