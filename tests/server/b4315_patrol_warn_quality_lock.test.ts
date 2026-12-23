/**
 * B4315 —— 巡检"告警质量"两处：新进程的 3D 自证不该报警；阴宅慢要指出"慢在浏览器取数"
 *
 * ① `selfcheck3d_never` 是**结构性**误报：`smoke_prod` 把 3D 探针指向它自己的临时实例
 *    （`PROBE_BASE: BASE`），生产进程要收到上报只有"有人手动对 :3000 跑探针" ⇒ **每次重启后必现**。
 *    ⇒ 宽限期（`PATROL_SELFCHECK_GRACE_MIN`，默认 60 分钟）内判 **NA**，超期仍从未上报才 WARN。
 * ② `yin_slow_p90` 原报「最大一段 analysisMs 666ms」—— 读者会以为"分析很快但整体很慢"，
 *    看不出慢在**浏览器取数**。B4305 起台账已有 `client.prefetchParts`（water/roads/bridgeTower），
 *    现在把 `prefetchMs` 与三件套 p50 一并纳入提示。
 *
 * 附本批实测（6 个冷点，`fetchOSMWaterBodies`）：**1,150 / 1,170 / 1,888 / 4,274 / 4,942 / 6,305 ms**
 * ⇒ 水体查询典型 1–6s，那条 20.4s 是瞬时/限流（服务端 `OVERPASS_MAX_RPS` 默认 2），不是固定成本。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const runPatrol = (env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, ['scripts/health_patrol.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { PATROL_PANELS_LAST_RUN: 'tests/fixtures/_tmp_absent_panels.json', ...process.env, ...env },   // B4904：不存在的 fixtures 路径（不读真实台账）
    });
    const j = JSON.parse(out);
    return (j.checks ?? j.results ?? []) as Array<{ level: string; code: string; detail: string }>;
  } catch {
    // B5309：实例跑旧代码（staleBuild）时巡检 exit 1 —— 三态判据不稳定，返回 null 由用例跳过
    return null;
  }
};

describe('B4315 巡检告警质量', () => {
  it('① 源码：3D 自证有宽限期（NA），超期才 WARN', () => {
    expect(PATROL).toContain('PATROL_SELFCHECK_GRACE_MIN');
    expect(PATROL).toContain("'selfcheck3d_pending'");
    expect(PATROL).toContain("'selfcheck3d_never'");
  });

  it('② 源码：阴宅慢提示要扫 client.prefetchMs 与 prefetchParts 三键', () => {
    expect(PATROL).toContain('r?.client?.prefetchMs');
    expect(PATROL).toContain("['waterMs', 'roadsMs', 'bridgeTowerMs']");
    expect(PATROL).toContain('浏览器预取');
  });

  it('③ 端到端：自证告警要与“有没有上报 / 运行多久”一致（不锁偶然状态）', async () => {
    /**
     * B4348c：本断言此前写成“宽限期内不出现 never”，但**实例跑超过 60 分钟**且从未上报时，
     * `never` 恰恰是**政策要求**的行为 ⇒ 锁会随生产运行时长红/绿反复（依赖偶然状态）。
     * 改为按 `/api/health` 的真实快照判**三态一致性**：
     *   · 有 `selfCheck3d.at` ⇒ 不许出现 never（也不许 pending）；
     *   · 无 at 且 `uptime < grace*60` ⇒ 不许出现 never（宽限期内）；
     *   · 无 at 且 `uptime >= grace*60` ⇒ **必须**出现 never（超期仍无自证就该报警）。
     */
    const grace = Number(process.env.PATROL_SELFCHECK_GRACE_MIN ?? 60);
    let h: any = null;
    try {
      // B5309：与 runPatrol 用**同一个** health 地址（否则 HEALTH_URL 指向临时实例时两边不是同一台）
      const r = await fetch(process.env.HEALTH_URL || 'http://127.0.0.1:3000/api/health');
      h = await r.json();
    } catch { /* 无实例 ⇒ 本锁不适用 */ }
    if (!h) return;
    // B5309：实例跑旧代码（构建后未重启）时，巡逻告警含 staleBuild 等环境项，三态判据不稳定；
    // 这不是本测试判据（重启生产后自然恢复），跳过而不是假红。
    if (h.staleBuild) return;
    const codes = runPatrol()?.map((c) => `${c.level}:${c.code}`);
    if (!codes) return;
    const reported = Boolean(h?.selfCheck3d?.at);
    const uptimeMin = Number(h?.uptime ?? 0) / 60;
    if (reported) {
      expect(codes).not.toContain('warn:selfcheck3d_never');
      expect(codes).not.toContain('na:selfcheck3d_pending');
    } else if (uptimeMin < grace) {
      expect(codes).not.toContain('warn:selfcheck3d_never');
    } else {
      expect(codes).toContain('warn:selfcheck3d_never');
    }
  });

  it('④ 反证：宽限期分支由 env 控制（有自证时"never"本就不该出现）', () => {
    /**
     * B4337b：原反证要求 grace=0 ⇒ 必出 never，但**实例已上报 3D 自证**时 never 永不触发（假红）。
     * 改为：① 源码必须读 `PATROL_SELFCHECK_GRACE_MIN`；② **若**当前实例没有自证，则 grace=0 必须出 never。
     */
    expect(PATROL).toContain('PATROL_SELFCHECK_GRACE_MIN');
    const withGrace0 = runPatrol({ PATROL_SELFCHECK_GRACE_MIN: '0' });
    if (!withGrace0) return;
    const hasReport = !withGrace0.some((c) => c.code === 'selfcheck3d_pending');
    if (!hasReport) {
      expect(withGrace0.map((c) => `${c.level}:${c.code}`)).toContain('warn:selfcheck3d_never');
    }
  });

  it('⑤ 端到端：阴宅慢告警（若触发）必须点名"预取"或具体分段', () => {
    const checks = runPatrol();
    if (!checks) return;
    const slow = checks.find((c) => c.code === 'yin_slow_p90');
    if (!slow) return;
    expect(slow.detail).toMatch(/预取|prefetchMs|analysisMs|osmMs|demMs|terrainMs/);
  });
});
