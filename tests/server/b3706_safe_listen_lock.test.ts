/**
 * B3706 锁：**测试里起服务不许裸 `listen(0)` 配 `fetch`** —— 系统可能分配到 Fetch 规范禁用的端口
 *
 * 由来：今天 `license_pay.test.ts` 整片红（`TypeError: fetch failed / Caused by: Error: bad port`），
 * 单跑必绿；B3629 也踩过同款（`admin.test.ts`）。根因不是业务：`app.listen(0)` 让系统随便给端口，
 * 而 Fetch 规范**禁止**访问一批端口（6000/6665-6669/10080…），Node 的 `fetch` 直接以 `bad port` 失败。
 *
 * 已有 `tests/fixtures/fetch_safe_server.ts`（`startFetchSafe`：分配到禁区就换端口重试）。
 * 本锁做两件事：
 *   ① 存量清单（`LEGACY_UNMIGRATED`）**只许缩小**——新增文件必须用 helper；
 *   ② helper 的禁区判定本身要有反证（已知坏端口 true、正常高位端口 false）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { isFetchBlockedPort, FETCH_BLOCKED_PORTS } from '../fixtures/fetch_safe_server.ts';

/** 存量未迁移（只许减少；迁移一个就从这里删掉） */
const LEGACY_UNMIGRATED = ['activity_log.test.ts', 'auth.test.ts', 'b1001_dem_multibase_failover.test.ts', 'b1190_dem_terrarium_fallback.test.ts', 'b1264_dem_connect_fail_no_retry.test.ts', 'b1368_elev_fallback_tile_cache_lock.test.ts', 'b1407_dem_serve_stale_on_error.test.ts', 'b1409_telemetry_stay_clamp.test.ts', 'b1574_public_content_endpoint_lock.test.ts', 'b1866_announcement_quad_lock.test.ts', 'b2453_store_wipe_guard.test.ts', 'b2598_login_unlock.test.ts', 'b2630_login_attempts_left_lock.test.ts', 'b3382_terrarium_parallel_fallback_lock.test.ts', 'b3554_history_archive_not_delete_lock.test.ts', 'b3557_archived_history_visibility_lock.test.ts', 'b3564_terrarium_fail_cooldown_lock.test.ts', 'dem_proxy.test.ts', 'geo_cache.test.ts', 'geo_proxy.test.ts', 'history.test.ts', 'input_draft.test.ts', 'knowledge_base.test.ts', 'license.test.ts', 'license_pay_ratelimit.test.ts', 'rate_limit.test.ts', 'roundtable.test.ts', 'vision_assist.test.ts']; // B4024d：tile_proxy.test.ts 已迁走 geo/geocode 用例 ⇒ 不再有 listen(0)+fetch

const SERVER_DIR = path.join(process.cwd(), 'tests', 'server');

function filesNeedingHelper(): string[] {
  const out: string[] = [];
  for (const f of fs.readdirSync(SERVER_DIR)) {
    if (!f.endsWith('.test.ts')) continue;
    const src = fs.readFileSync(path.join(SERVER_DIR, f), 'utf8');
    if (!src.includes('listen(0)')) continue;
    if (!src.includes('fetch(')) continue;
    if (src.includes('startFetchSafe')) continue;
    out.push(f);
  }
  return out.sort();
}

describe('B3706 测试起服务的坏端口', () => {
  it('锁1：未迁移清单**只许缩小**（新增 listen(0)+fetch 的文件必须用 startFetchSafe）', () => {
    const actual = filesNeedingHelper();
    const added = actual.filter((f) => !LEGACY_UNMIGRATED.includes(f));
    expect(added).toEqual([]);
    const stale = LEGACY_UNMIGRATED.filter((f) => !actual.includes(f));
    expect(stale).toEqual([]);
  });

  it('锁2：禁区判定有反证（已知坏端口 true / 正常高位端口 false）', () => {
    expect(isFetchBlockedPort(6000)).toBe(true);
    expect(isFetchBlockedPort(10080)).toBe(true);
    expect(isFetchBlockedPort(6665)).toBe(true);
    expect(isFetchBlockedPort(49500)).toBe(false);
    expect(isFetchBlockedPort(54321)).toBe(false);
    expect(FETCH_BLOCKED_PORTS.size).toBeGreaterThan(50);
  });

  it('锁3：helper 会**换端口重试**而不是直接放弃（能力锁）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'tests', 'fixtures', 'fetch_safe_server.ts'), 'utf8');
    expect(src).toContain('isFetchBlockedPort');
    expect(src).toMatch(/attempts/);
    expect(src).toContain('close(');
  });
});
