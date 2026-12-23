/**
 * B4228 — 前端计算耗时打点**恒 0**（"打点恒零"陷阱）
 *
 * ## 现场（2026-11-10，全量 `user_activity-*.jsonl` 的 `type='calc'`，1,681 条）
 * | engine | n | ms |
 * |---|---|---|
 * | `fengshui-yin` | 1,029 | p50 4,637 / p90 22,833 |
 * | `xingpan` | 90 | p50 5,717 |
 * | `fengshui-yang` | 13 | p50 255 |
 * | **`yin`** | **494** | **全 0** |
 * | **`store-layout`** | **37** | **全 0** |
 * | **`yang`** | **18** | **全 0** |
 * 三个面板的 `reportActivity('calc', …)` **根本没传 `ms`** ⇒ 任何据此得出的
 * "这几个面板瞬间出结果"都是读数假象（与 B3754「osmTimings 恒 0」同族）。
 *
 * ## 处置
 * `src/utils/calc_timer.ts`：`markCalcStart(engine)`（发起计算处）+ `takeCalcMs(engine)`（结果回调处，取完即清）。
 * **口径：缺 `ms` = 没测到，不是 0 毫秒** —— 取不到时**省略字段**，不写假 0。
 */
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { markCalcStart, resetCalcTimerForTest, takeCalcMs } from '../../src/utils/calc_timer.ts';

const YIN_PANEL = readFileSync(new URL('../../src/components/panels/FengshuiYinPanel.tsx', import.meta.url), 'utf8');
const YANG_PANEL = readFileSync(new URL('../../src/components/panels/FengshuiYangPanel.tsx', import.meta.url), 'utf8');
const STORE_PANEL = readFileSync(new URL('../../src/components/panels/FengshuiStoreLayoutPanel.tsx', import.meta.url), 'utf8');
const YIN_HOOK = readFileSync(new URL('../../src/components/panels/yin/useYinAnalysis.ts', import.meta.url), 'utf8');
const YANG_HOOK = readFileSync(new URL('../../src/components/panels/yang/useYangDerived.ts', import.meta.url), 'utf8');

afterEach(() => resetCalcTimerForTest());

describe('B4228 锁1：计时器语义', () => {
  it('打点后取用时 = 差值（四舍五入到毫秒）', () => {
    markCalcStart('yin', 1_000);
    expect(takeCalcMs('yin', 4_637)).toBe(3_637);
  });

  it('取完即清：第二次取返回 undefined（不许把旧起点用到下一次）', () => {
    markCalcStart('yin', 0);
    expect(takeCalcMs('yin', 100)).toBe(100);
    expect(takeCalcMs('yin', 200)).toBeUndefined();
  });

  it('没打过点 ⇒ undefined（**不是 0**，调用方据此省略字段）', () => {
    expect(takeCalcMs('store-layout')).toBeUndefined();
  });

  it('时钟回拨（负数）⇒ 当作没测到，不上报负数', () => {
    markCalcStart('yang', 5_000);
    expect(takeCalcMs('yang', 4_000)).toBeUndefined();
  });

  it('不同引擎互不影响（同页可能先后算两个面板）', () => {
    markCalcStart('yin', 0);
    markCalcStart('yang', 10);
    expect(takeCalcMs('yang', 60)).toBe(50);
    expect(takeCalcMs('yin', 100)).toBe(100);
  });
});

describe('B4228 锁2：三处打点必须带 ms，且不许写假 0', () => {
  it('面板的 calc 打点从计时器取 ms，取不到就展开空对象（省略字段）', () => {
    for (const [name, src, engine] of [
      ['阴宅', YIN_PANEL, 'yin'],
      ['阳宅', YANG_PANEL, 'yang'],
      ['门店', STORE_PANEL, 'store-layout'],
    ] as const) {
      expect(src, name).toContain(`takeCalcMs('${engine}')`);
      expect(src, name).toContain('...(ms === undefined ? {} : { ms })');
      // 反证：不许再出现"写死 0"的打点
      expect(src, name).not.toContain(`reportActivity('calc', { engine: '${engine}', phase: 'done', ok: true })`);
    }
  });

  it('起点打点在**发起计算**处（三个入口各一次）', () => {
    expect(YIN_HOOK).toContain("markCalcStart('yin')");
    expect(YANG_HOOK).toContain("markCalcStart('yang')");
    expect(STORE_PANEL).toContain("markCalcStart('store-layout')");
  });

  it('阴宅起点在 runPass 开头（与 clientTimings 同源），不是结果回调里临时取', () => {
    const i = YIN_HOOK.indexOf('const __tPassStart = Date.now();');
    const j = YIN_HOOK.indexOf("markCalcStart('yin')");
    expect(j).toBeGreaterThan(i);
    expect(j - i).toBeLessThan(400);
  });
});

// ─────────────────────────────────────────────────────────────
// B4228b：错误路径的 calc 打点也要带 ms（否则"失败请求耗时"同样不可见）
// ─────────────────────────────────────────────────────────────
import { readFileSync as read2 } from 'node:fs';
const GATEWAY = read2(new URL('../../src/services/analysis_gateway.ts', import.meta.url), 'utf8');

describe('B4228 锁3：所有 calc 打点都带 ms（错误路径也不例外）', () => {
  it('gateway 的 5 条 calc（done + payload/network/auth/server 错误）都带 ms', () => {
    const calcLines = GATEWAY.split('\n').filter((l) => l.includes("reportActivity('calc'"));
    expect(calcLines.length).toBeGreaterThanOrEqual(5);
    for (const l of calcLines) {
      // 这些都在 postJsonWithMeta 里，`startedAt` 已存在
      if (l.includes('startedAt') || GATEWAY.includes('const startedAt = Date.now();')) {
        expect(l, l.trim().slice(0, 80)).toContain('ms');
      }
    }
    const errorRows = GATEWAY.split('\n').filter((l) => l.includes("reportActivity('calc'") && l.includes("phase: 'error'"));
    expect(errorRows.length).toBeGreaterThanOrEqual(4);
    for (const l of errorRows) expect(l).toContain('ms: Date.now() - startedAt');
  });
});
