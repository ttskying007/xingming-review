/**
 * B4224 — 等 OSM 预取时**界面不许看起来卡住**（只改进可见性，不动数据）
 *
 * ## 起点（B4223 的读数）
 * 台账首条带客户端计时的记录：**用户等待 16,411ms，其中 OSM 预取 16,411ms**。
 * 而原实现：DEM 回来（~1.5s）后进度停在 45%，**静默 await 预取最长 15 秒**，一个字都不变。
 *
 * ## 本批
 * - `describePrefetchWait(elapsedMs)` 三档文案（<3s / 3–8s / >8s）；
 * - `runPass` 里每秒刷新一次，并在 >8s 档**如实预告**"放弃会缺哪些判据、评分可能偏宽松"
 *   （与 B4086/B4211「降级要说清后果」同口径）；
 * - **不改数据、不改阈值、不缩短等待**（有界预取属产品取舍，见台账 B4223 ⑥）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { describePrefetchWait } from '../../src/components/panels/yin/yin_progress_text.ts';

const HOOK = readFileSync(new URL('../../src/components/panels/yin/useYinAnalysis.ts', import.meta.url), 'utf8');

describe('B4224 锁1：三档文案', () => {
  it('<3s：普通说明，不惊动用户，秒数 0', () => {
    for (const ms of [0, 1, 1_000, 2_999]) {
      const t = describePrefetchWait(ms);
      expect(t.slow).toBe(false);
      expect(t.message).toContain('正在获取水系/道路数据');
      expect(t.seconds).toBe(Math.floor(ms / 1000));
    }
  });

  it('3–8s：说明在等哪三类要素 + 报秒数', () => {
    const t = describePrefetchWait(4_600);
    expect(t.slow).toBe(false);
    expect(t.message).toContain('水系/道路/桥塔');
    expect(t.message).toContain('已 4s');
    expect(t.seconds).toBe(4);
  });

  it('≥8s：明确"上游较慢" + 可行动作 + 如实预告后果', () => {
    const t = describePrefetchWait(16_411);
    expect(t.slow).toBe(true);
    expect(t.message).toContain('上游地图数据较慢');
    expect(t.message).toContain('已 16s');
    expect(t.message).toContain('形煞类判据会缺失');
    expect(t.message).toContain('评分可能偏宽松');
  });

  it('边界：2999→普通 / 3000→报秒 / 7999→报秒 / 8000→慢档（不许出现"卡在 7 秒"）', () => {
    expect(describePrefetchWait(2_999).message).not.toContain('已 ');
    expect(describePrefetchWait(3_000).message).toContain('已 3s');
    expect(describePrefetchWait(7_999).message).toContain('已 7s');
    expect(describePrefetchWait(8_000).slow).toBe(true);
    expect(describePrefetchWait(8_000).message).toContain('已 8s');
  });

  it('脏输入不抛错且按 0 处理（NaN / 负数 / undefined）', () => {
    for (const v of [NaN, -1, undefined as unknown as number]) {
      const t = describePrefetchWait(v);
      expect(t.seconds).toBe(0);
      expect(t.message.length).toBeGreaterThan(0);
    }
  });
});

describe('B4224 锁2：接线（每秒刷新 + 只改可见性）', () => {
  it('await 预取期间挂 1s ticker，并在 finally 里清掉', () => {
    expect(HOOK).toContain("const { describePrefetchWait } = await import('./yin_progress_text');");
    expect(HOOK).toContain('const tick = setInterval(');
    expect(HOOK).toContain('}, 1000);');
    expect(HOOK).toContain('clearInterval(tick);');
    // 计时起点是本段开始（与 clientTimings 的 prefetchMs 同源）
    expect(HOOK).toContain('describePrefetchWait(Date.now() - __tPassStart)');
  });

  it('中途取消时不再 setProgress（abort 后不许继续写状态）', () => {
    expect(HOOK).toContain('if (abortRef.current) return;');
  });

  it('反证：本批不许顺手改数据/阈值（有界预取是产品取舍，不是这里做）', () => {
    // 预取结果仍然是"原样等待并透传"，不许出现"超时就当没有"
    expect(HOOK).not.toContain('Promise.race([__prefetchSettled');
    expect(HOOK).toContain('prefetchedMerged = await __prefetchSettled;');
  });
});

// ─────────────────────────────────────────────────────────────
// B4224 锁3：真机证据（不是只跑单测）
// 做法：playwright + `page.route` 把 `/api/geo/overpass-proxy` **延迟 9s**，
// 确定性地制造"慢预取"，再记录界面进度文案的时间线。
// ─────────────────────────────────────────────────────────────
describe('B4224 锁3：真机时间线证据（确定性慢预取）', () => {
  /**
   * 两份证据互补：9s 延迟那次覆盖 **3s–7s 档**，15s 延迟那次覆盖 **10s–19s 档**。
   * 只留一份会漏掉另一档（第一次写锁时就踩到：单次运行只覆盖到 7s）。
   */
  const EVIDS = [
    new URL('../../docs/evidence/_tmp_b4224_progress_timeline_early.json', import.meta.url),
    new URL('../../docs/evidence/_tmp_b4224_progress_timeline.json', import.meta.url),
  ];

  it('证据文件里三档文案都出现过，且秒数逐秒递增', () => {
    const runs = EVIDS.map((u) => JSON.parse(readFileSync(u, 'utf8')) as { timeline: Array<{ ms: number; txt: string }> });
    for (const ev of runs) {
      // 每一份都必须自身单调（时间戳与秒数），否则"逐秒刷新"就是假的
      for (let i = 1; i < ev.timeline.length; i++) expect(ev.timeline[i].ms).toBeGreaterThan(ev.timeline[i - 1].ms);
      const secs = ev.timeline.map((t) => { const m = t.txt.match(/已 (\d+)s/); return m ? Number(m[1]) : -1; }).filter((n) => n >= 0);
      for (let i = 1; i < secs.length; i++) expect(secs[i]).toBeGreaterThanOrEqual(secs[i - 1]);
    }
    const texts = runs.flatMap((ev) => ev.timeline.map((t) => t.txt));
    expect(texts[0]).toContain('正在获取水系/道路数据');
    expect(texts.some((t) => /已 3s|已 4s/.test(t))).toBe(true);
    expect(texts.some((t) => t.includes('上游地图数据较慢'))).toBe(true);
    expect(texts.some((t) => t.includes('形煞类判据会缺失'))).toBe(true);
    // 三档必须都被真机覆盖到（否则"证明"只覆盖了一段）
    expect(texts.some((t) => /正在获取水系\/道路数据/.test(t))).toBe(true);
    expect(texts.some((t) => /已 [3-7]s/.test(t))).toBe(true);
    expect(texts.some((t) => /已 1[0-9]s/.test(t))).toBe(true);
  });
});
