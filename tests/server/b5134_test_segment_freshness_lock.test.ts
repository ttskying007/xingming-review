/**
 * B5134 —— **「哪一片最久没跑 / 哪一片从来没跑」**（B5133 教训的机制化）
 *
 * 由来：`components + utils` 自 B5124 后一直没跑，**一跑就抓到证据过期**（`b4867` ⑥ 红）。
 * 而旧 `_test_logs/summary.json` **每次分片跑整体覆盖**，只留最后一次那一片
 * ⇒ 「哪片多久没跑 / 哪片从来没跑」**根本看不见**。
 *
 * 本批：
 * 1. `test_segmented.mjs` 改为**按 key 合并**（每片保留最后一次 + `at`）；
 * 2. 新增 `scripts/report_test_freshness.mjs`（`npm run audit:test-freshness`）—— **只陈述事实**，
 *    **不做红/绿**（“几天没跑就红”是时间炸弹，B5065 明确不可用）；
 * 3. 分片 key 清单抽到 `scripts/lib/test_segments.mjs`（单一真源，写入方进来先校验）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { mergeSegmentSummary, inspectSegmentFreshness, TEST_SEGMENT_KEYS } from '../../scripts/lib/test_segments.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B5134 分片新鲜度可见', () => {
  it('① 合并语义：按 key 保留最后一次，且记住每片的 `at`', () => {
    const prev = [{ key: 'engine-1', total: 100, at: '2026-11-20T00:00:00Z' }];
    const ran = [{ key: 'engine-2', total: 200 }];
    const m = mergeSegmentSummary(prev, ran, '2026-11-26T05:00:00Z');
    expect(m.ranThisTime).toEqual(['engine-2']);
    expect(m.segments.map((s: { key: string }) => s.key)).toEqual(['engine-1', 'engine-2']);
    expect(m.segments[0].at).toBe('2026-11-20T00:00:00Z'); // 未跑的片保留旧 at
    expect(m.segments[1].at).toBe('2026-11-26T05:00:00Z'); // 本轮跑过的片刷新 at
  });

  it('② 反证·同 key 再跑会覆盖旧记录（不是无限追加）', () => {
    const prev = [{ key: 'engine-1', total: 100, at: '2026-11-20T00:00:00Z' }];
    const m = mergeSegmentSummary(prev, [{ key: 'engine-1', total: 111 }], '2026-11-26T05:00:00Z');
    expect(m.segments).toHaveLength(1);
    expect(m.segments[0].total).toBe(111);
    expect(m.segments[0].at).toBe('2026-11-26T05:00:00Z');
  });

  it('③ 体检：缺失片要报出来，最旧的一片要能定位', () => {
    const r = inspectSegmentFreshness([
      { key: 'engine-1', at: '2026-11-26T05:00:00Z', total: 10 },
      { key: 'engine-3', at: '2026-11-24T05:00:00Z', total: 30 },
    ], TEST_SEGMENT_KEYS);
    expect(r.missing).toContain('components');
    expect(r.missing).toContain('engine-2');
    expect(r.oldest?.key).toBe('engine-3');
    expect(r.listed.map((x: { key: string }) => x.key)).toEqual(['engine-3', 'engine-1']); // 按 at 升序
  });

  it('④ 反证·全片都有记录时 missing 为空（不能永远报缺失）', () => {
    const segs = TEST_SEGMENT_KEYS.map((k) => ({ key: k, at: '2026-11-26T05:00:00Z', total: 1 }));
    const r = inspectSegmentFreshness(segs, TEST_SEGMENT_KEYS);
    expect(r.missing).toEqual([]);
    expect(r.oldest?.key).toBeTruthy();
  });

  it('⑤ 接线：npm script 在位；写入方用同一份 key 真源（不许两处各写一份）', () => {
    expect(PKG.scripts['audit:test-freshness']).toContain('scripts/report_test_freshness.mjs');
    const seg = fs.readFileSync('scripts/test_segmented.mjs', 'utf8');
    expect(seg).toContain('TEST_SEGMENT_KEYS');
    expect(seg).toContain('mergeSegmentSummary');
    // 写入方不得再自己拼 merged Map（否则等于两份实现）
    expect(seg).not.toContain('const merged = new Map();');
  });

  it('⑥ 口径：这是**报告型**，脚本里不得出现 fail/exit 1 的时间型判定', () => {
    const rep = fs.readFileSync('scripts/report_test_freshness.mjs', 'utf8');
    expect(rep).toContain('不做红/绿');
    expect(rep).not.toMatch(/process\.exit\(1\)/);
  });
});
