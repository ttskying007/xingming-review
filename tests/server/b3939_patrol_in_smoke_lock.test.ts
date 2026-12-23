/**
 * B3939 — 把 `patrol:health` 接进发布门禁（在 smoke 的同一个 :3100 实例上跑）
 *
 * 由来：`patrol:health` 一直是"想起来才跑"的手动命令，而它检查的正是冒烟看不见的东西 ——
 * worker 池是否崩过 / 缓存是否真命中 / 瓦片上游归因 / 自证面新鲜度 / 内存水位。
 * 现在 `smoke_prod.mjs` 在收工前对同一实例跑一次：
 *   · exit **1**（FAIL）⇒ 冒烟失败；
 *   · exit **3**（建议性/不适用）与 0（含 WARN）⇒ 放过（WARN 多是"现在不通"这类通道属性）。
 * 证据文件名通过 `PATROL_EVIDENCE_NAME` 隔离，不覆盖日常巡检证据。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B3939 巡检进冒烟门禁', () => {
  it('锁1：smoke 里对同一 BASE 跑巡检，且只在 exit 1 时失败', () => {
    expect(SMOKE).toContain("'scripts/health_patrol.mjs', '--url', `${BASE}/api/health`");
    expect(SMOKE).toContain('if (patrol.status === 1)');
    expect(SMOKE).toContain('stop(1)');
    // exit 3 必须放过（建议性/不适用，不是故障）
    expect(SMOKE).toContain('patrol.status === 3');
  });

  it('锁2：巡检证据名可覆盖（门禁写自己那份，不覆盖日常证据）', () => {
    expect(PATROL).toContain('PATROL_EVIDENCE_NAME');
    expect(SMOKE).toContain("PATROL_EVIDENCE_NAME: '_tmp_health_patrol_smoke.json'");
  });

  it('锁3：巡检的退出码语义仍未被改坏（3=站点不可达 / 1=FAIL / 0=其余）', () => {
    /**
     * B4230 迁移（**锁能力不锁字面量**）：原实现是 `if (nas.length > 0) exit(3)` ——
     * 任何一条 NA（哪怕只是"样本不足"）都会把**真 FAIL** 伪装成"不适用"（exit 3）。
     * 现在：只有 `unreachable` 这一条 NA 才给 3；其余 NA 只是信息；FAIL 优先 ⇒ 1。
     */
    expect(PATROL).toContain('if (fails.length > 0 && !advisory) process.exit(1);');
    // 用双引号包裹整串，避免内部单引号转义（本行曾因转义写坏一次）
    expect(PATROL).toContain("const onlyUnreachableNa = nas.length > 0 && nas.every((r) => r.code === 'unreachable');");
    expect(PATROL).toContain('if (onlyUnreachableNa && !advisory) process.exit(3);');
  });
});
