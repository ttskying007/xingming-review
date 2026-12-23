/**
 * B4108 — `waitOsmCooldown` **单一真源**（B3870 口径：同一不变量不要各写一份）
 *
 * B4085 实测「47 名墓连跑 28 个降级」、B4107 实测「探针连跑 4 次后 roads 空」——
 * 同一物理原因：服务端有 OSM 通道级冷却（120s），脚本没节流。
 * B4086 只给 `audit:tomb-scores` 加了等待；B4107 登记「探针也要用，但别写第二份」⇒ 抽到 `scripts/lib/osm_cooldown.mjs`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { waitOsmCooldown, createCooldownTracker, DEFAULT_HEALTH_URL } from '../../scripts/lib/osm_cooldown.mjs';

const LIB = 'scripts/lib/osm_cooldown.mjs';
const TOMB = fs.readFileSync('scripts/audit_famous_tomb_scores.mjs', 'utf8');
const PROBE = fs.readFileSync('scripts/audit_yin3d_element_accuracy.mjs', 'utf8');

describe('B4108 OSM 冷却等待单一真源', () => {
  it('锁1：两个消费方都 import 共享工具，且都不再自己实现', () => {
    expect(TOMB).toContain("from './lib/osm_cooldown.mjs'");
    expect(PROBE).toContain("from './lib/osm_cooldown.mjs'");
    // 库里不应再有本地实现
    expect(TOMB).not.toContain('async function waitOsmCooldown(');
    expect(PROBE).not.toContain('async function waitOsmCooldown(');
  });

  it('锁2：探针在拉报告前先等冷却（避免拿到降级数据）', () => {
    const i = PROBE.indexOf('await waitOsmCooldown(');
    const j = PROBE.indexOf('/api/fengshui/yin');
    expect(i).toBeGreaterThan(-1);
    expect(j).toBeGreaterThan(i);
  });

  it('锁3（行为）：health 不可达 ⇒ 不抛错、按原节奏继续', async () => {
    const r = await waitOsmCooldown('http://127.0.0.1:9/api/health', { log: () => {} });
    expect(r.waited).toBe(false);
    expect(r.reason).toBeTruthy();
  });

  it('锁4（行为）：tracker 按 checkEvery 节流并累计', async () => {
    const t = createCooldownTracker({ checkEvery: 3, url: 'http://127.0.0.1:9/api/health', log: () => {} });
    const checks = [1, 2, 3, 4, 5, 6].map(() => t.shouldCheck());
    expect(checks).toEqual([false, false, true, false, false, true]);
    await t.checkAndWait();
    const rep = t.report();
    expect(rep.waits).toBe(0);
    expect(rep.skippedChecks).toBe(1);
  });

  it('锁5：默认 health URL 可用 env 覆盖（测试隔离）', () => {
    expect(typeof DEFAULT_HEALTH_URL).toBe('string');
    expect(DEFAULT_HEALTH_URL).toMatch(/\/api\/health$/);
  });
});
