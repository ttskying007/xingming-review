/**
 * B4108 — **OSM 通道冷却等待**（共享工具，单一真源）
 *
 * 由来：B4085 实测「47 名墓连跑有 28 个取数降级」、B4107 实测「探针连跑 4 次后 roads 空」——
 * 同一物理原因：服务端有 **OSM 通道级冷却**（`OSM_FAIL_COOLDOWN_MS` 120s，B3766/B3768），
 * 而脚本没有节流 ⇒ 主动踩进冷却，拿到降级数据，数值随之漂移。
 *
 * 原先该逻辑只写在 `audit_famous_tomb_scores.mjs` 里（B4086 加的）；
 * B4107 登记「探针也要用，但别再写第二份」⇒ 抽到这里。
 *
 * 用法：
 * ```js
 * import { waitOsmCooldown, createCooldownTracker } from './lib/osm_cooldown.mjs';
 * const tracker = createCooldownTracker();
 * for (const item of items) { ...; if (tracker.shouldCheck()) await tracker.checkAndWait(); }
 * console.log(tracker.report());  // { waits: 2, totalWaitedMs: 190000 }
 * ```
 */
import process from 'node:process';

export const DEFAULT_HEALTH_URL = process.env.AUDIT_HEALTH_URL || 'http://127.0.0.1:3000/api/health';

/**
 * 读 `/api/health.osmChannel.failedUntil`（`{ prefix: epochMs }`）并等到解除。
 * @param {string} [url]
 * @param {{ maxWaitMs?: number, log?: (m: string) => void }} [opts]
 * @returns {Promise<{ waited: boolean, waitedMs: number, reason?: string }>}
 */
export async function waitOsmCooldown(url = DEFAULT_HEALTH_URL, opts = {}) {
  const { maxWaitMs = 130_000, log = console.log } = opts;
  try {
    const h = await (await fetch(url)).json();
    const fu = h?.osmChannel?.failedUntil ?? {};
    const now = Date.now();
    const until = Math.max(0, ...Object.values(fu).map((v) => Number(v) || 0));
    const remain = until - now;
    if (remain > 500) {
      if (remain > maxWaitMs) {
        // 冷却比预期长（可能是别的进程触发的长窗口）⇒ 不硬等，如实返回
        return { waited: false, waitedMs: 0, reason: `冷却剩余 ${(remain / 1000).toFixed(0)}s > 上限 ${(maxWaitMs / 1000).toFixed(0)}s` };
      }
      log(`   ⏳ OSM 通道冷却中（剩 ${(remain / 1000).toFixed(0)}s），等待解除…`);
      await new Promise((r) => setTimeout(r, remain + 500));
      return { waited: true, waitedMs: remain + 500 };
    }
    return { waited: false, waitedMs: 0 };
  } catch {
    // health 不可达就按原节奏继续（审计工具不该因为读不到 health 而中断）
    return { waited: false, waitedMs: 0, reason: 'health 不可达' };
  }
}

/**
 * 节流器：每 `checkEvery` 次调用检查一次冷却，并累计等待次数/时长。
 * @param {{ checkEvery?: number, url?: string, maxWaitMs?: number, log?: (m: string) => void }} [opts]
 */
export function createCooldownTracker(opts = {}) {
  const { checkEvery = 5, url = DEFAULT_HEALTH_URL, maxWaitMs, log } = opts;
  let n = 0;
  const waits = [];
  const skips = [];
  return {
    /** 每次处理完一个条目后调用（内部按 checkEvery 决定是否真的查） */
    shouldCheck() {
      n += 1;
      return n % checkEvery === 0;
    },
    async checkAndWait() {
      const r = await waitOsmCooldown(url, { maxWaitMs, log });
      if (r.waited) waits.push(r.waitedMs);
      else if (r.reason) skips.push(r.reason);
      return r;
    },
    report() {
      return {
        waits: waits.length,
        totalWaitedMs: waits.reduce((a, b) => a + b, 0),
        skippedChecks: skips.length,
      };
    },
  };
}
