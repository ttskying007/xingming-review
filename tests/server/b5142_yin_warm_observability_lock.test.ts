/**
 * B5142 —— **一次阴宅实算，点亮 3 条"永远 na"的观测项**（B5141 的同类推广）
 *
 * B5141 之后巡检仍剩 7 条 na，其中三条都只缺"**有过一次阴宅任务**"：
 * `cache_no_traffic fengshui` / `yin_worker_idle` / `satellite_index_unreported`。
 * 本批跑一次真阴宅分析（秦始皇陵一带 2km，DEM 双源历史可用）后实测：
 * ```
 * 跑前：na 7
 * 跑后：na 5 ｜ ✓ [yin_worker] jobs 1｜ok 1 ｜ ✓ 缓存 fengshui 已判
 *       ⚠ [satellite_index_down] 卫星指数源不可用（连续失败 2 次）   ← **此前结构性看不见**
 * ```
 * 也就是说：把路径打通，不只多了一条判据，还**暴露了一条一直存在的真 warn**。
 *
 * 判据（纯函数 `judgeYinWarm`）：2xx 且缓存计数增加 ⇒ ok；502/503 ⇒ **skip（上游，外部依赖不判本仓，B5139 口径）**；
 * 2xx 但计数没动 ⇒ skip；其它 ⇒ fail（通道/授权）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { judgeYinWarm } from '../../scripts/warm_yin_cache.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
const SRC = fs.readFileSync('scripts/warm_yin_cache.mjs', 'utf8');

describe('B5142 阴宅实算点亮观测', () => {
  it('① 2xx 且缓存计数增加 ⇒ ok', () => {
    const j = judgeYinWarm({ requests: 0 }, { requests: 1 }, 200, '{}');
    expect(j.verdict).toBe('ok');
    expect(j.code).toBe('fengshui_cache_judged');
  });

  it('② 反证·上游 502/503 ⇒ skip（外部依赖不判本仓）', () => {
    for (const s of [502, 503]) {
      const j = judgeYinWarm({ requests: 0 }, { requests: 0 }, s, '{"error":"dem"}');
      expect(j.verdict).toBe('skip');
      expect(j.code).toBe('upstream_unavailable');
    }
  });

  it('③ 反证·401/403 ⇒ fail（通道/授权真有问题）', () => {
    for (const s of [401, 403]) {
      const j = judgeYinWarm({ requests: 0 }, { requests: 0 }, s, '{"error":"no grant"}');
      expect(j.verdict).toBe('fail');
      expect(j.code).toBe('request_rejected');
    }
  });

  it('④ 反证·2xx 但计数没动 ⇒ skip（不能说"判过了"）', () => {
    const j = judgeYinWarm({ requests: 3 }, { requests: 3 }, 200, '{}');
    expect(j.verdict).toBe('skip');
    expect(j.code).toBe('no_traffic_reached');
  });

  it('⑤ 接线：npm script + `smoke_prod` 调用 + 可跳过', () => {
    expect(PKG.scripts['audit:warm-yin-cache']).toContain('scripts/warm_yin_cache.mjs');
    expect(SMOKE).toContain('scripts/warm_yin_cache.mjs');
    expect(SMOKE).toContain("SMOKE_SKIP_YIN_WARM === '1'");
    expect(SMOKE).toContain('阴宅实算（点亮观测）');
  });

  it('⑥ 口径：用 fengshui 授权、不用真实用户账号；2xx 之外一律不静默', () => {
    expect(SRC).toContain("module: 'fengshui'");
    expect(SRC).toContain('probe-warm-yin-cache');
    expect(SRC).toContain("process.exit(j.verdict === 'fail' ? 1 : 0)");
  });
});
