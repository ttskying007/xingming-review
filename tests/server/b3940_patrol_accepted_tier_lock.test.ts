/**
 * B3940 — 巡检新增「已接受」档：把用户侧已知阻塞项从发版噪声里分离，但**保留痕迹**
 *
 * 冒烟里跑巡检后每次都会出现三条 WARN，其中两条是**用户侧已知阻塞**：
 * `elevation_degraded`（open-meteo 免费额度耗尽）与 `config_warning`（未配高德 key）。
 * 它们不是回归信号，却会淹没真的告警（如 `tiles_upstream_miss`）。
 *
 * 处置：`PATROL_ACCEPTED_CODES` 把指定 code 记为 `accepted` 档 —— 仍进结果、仍打印 `◎`、仍写证据
 * （`snapshot.accepted` 单独计数），但**不计入 warn、不影响退出码**。**已接受 ≠ 忽略**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');

describe('B3940 巡检「已接受」档', () => {
  it('锁1：accepted 档只降级 warn（fail 不受影响），且证据里单独计数', () => {
    expect(PATROL).toContain('ACCEPTED_CODES');
    expect(PATROL).toContain("level === 'warn' && ACCEPTED_CODES.has(code) ? 'accepted' : level");
    expect(PATROL).toContain("accepted: results.filter((r) => r.level === 'accepted').length");
    // fail 不能被"已接受"降级（关键字面里没有对 fail 的处理）
    expect(PATROL.includes("level === 'fail' && ACCEPTED_CODES")).toBe(false);
  });

  it('锁2：冒烟只把两条"用户侧已知阻塞"设为已接受，瓦片告警仍照常 WARN', () => {
    expect(SMOKE).toContain("PATROL_ACCEPTED_CODES: 'elevation_degraded,config_warning'");
    expect(SMOKE).not.toContain('tiles_upstream_miss');
  });

  it('锁3：打印口径写明"已接受"数量与 code（人能看到，不是静默）', () => {
    expect(PATROL).toContain('已接受 ${accepted.length}');
    expect(PATROL).toContain("accepted: '◎'");
  });
});
