/**
 * B3808 — 「高程为什么降级」只能有**一个真源**（避免两处文案漂移）
 *
 * B3807 让 `/api/dem/elevation` 的兜底 200 响应带上 `degradedReason`，
 * 而 `/api/health.elevationSource.degradedReason` 早就有同名字段。
 * 两个出口显示同一件事时，最容易发生的缺陷是"两边各写一套文案"——
 * 今天修一处、明天另一处还在说旧话（本项目已多次踩：B3755/B3767 的"两处真源"）。
 *
 * 本锁固定：两处都取 `elevationUpstreamFailNote` / 同一个 `elevationUpstreamFailUntil`，
 * 且 `elevationSourceStatus()` 里不许出现硬编码的"降级"文案。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');

describe('B3808 高程降级原因单一真源', () => {
  it('锁1：health 出口与 elevation 出口都取同一个字段', () => {
    const statusFn = SRC.slice(SRC.indexOf('export function elevationSourceStatus()'), SRC.indexOf('export function elevationSourceStatus()') + 800);
    expect(statusFn).toContain('degradedReason: remainingMs > 0 ? (elevationUpstreamFailNote ||');
    expect(statusFn).toContain('resumeInSec: Math.round(remainingMs / 1000),');
    // elevation 出口（B3807）也取同一字段
    const fallbackBlocks = SRC.split("cache: 'fallback'").slice(1).join('');
    expect((fallbackBlocks.match(/degradedReason: elevationUpstreamFailNote/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('锁2：不许在 health 出口里硬编码另一套降级文案（只能来自真实失败说明）', () => {
    const statusFn = SRC.slice(SRC.indexOf('export function elevationSourceStatus()'), SRC.indexOf('export function elevationSourceStatus()') + 800);
    expect(statusFn).not.toContain("degradedReason: '上游降级'");
    expect(statusFn).not.toContain('降级中');
    // 「上游不可用」这种兜底默认文案只允许作为 || 的兜底（上传原因缺失时）
    expect(statusFn).toContain("(elevationUpstreamFailNote || '上游不可用')");
  });

  it('锁3：`elevationUpstreamFailNote` 在恢复后必须清空（否则"降级原因"会一直挂着）', () => {
    // 冷却结束/成功路径里应有清零（现网实测：resumeInSec 归零后 reason 也应为 null）
    expect(SRC).toContain('elevationUpstreamFailNote = \'\';');
  });
});
