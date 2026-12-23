import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4834 —— `/api/dem/copernicus` 的 502 要能解释「为什么失败」
 *
 * 现场（11-21 日志窗，真实用户 112 条里 6 次 5xx，全部是这一个端点）：
 * ```
 * 13:47:03.811  502  25005ms  west=114.028 w=198   ← 真失败：烧满 25s
 * 13:47:10.046  502      1ms  west=114.028 w=198   ← 同 bbox：瓦片冷却命中（毫秒级）
 * 13:47:17.678  502  25014ms  west=113.865 w=230   ← 不同 bbox：又烧 25s（并发窗口内）
 * 13:47:21.052  503      1ms  ...                  ← 端点级熔断打开后
 * ```
 * 问题不在"慢"（B3990/B4721 已经处理了熔断与瓦片冷却），而在**响应体分不清**：
 * 三种失败（真超时 / 瓦片冷却 / 端点熔断）都只有一个 `error: 'Copernicus COG 全部读取失败'`。
 *
 * 处置：502 增 `failedTiles / timedOut / cooling / allCooling / cooldownResumeMs`。
 * - `allCooling: true` ⇒ **每一片都在冷却中**（重试无意义，应提示"约 N 秒后再试"）；
 * - `timedOut` 与 `cooling` 分开计数 ⇒ 读日志即可区分「上游挂」与「我们刚失败过」。
 */

const SRC = fs.readFileSync('server/routes/dem_proxy.ts', 'utf8');

describe('B4834 copernicus 502 的失败细分', () => {
  it('① 冷却跳过的瓦片必须单独计数（不再与真超时混在 failedTiles）', () => {
    expect(SRC).toContain('const cooldownTiles: string[] = []');
    const idx = SRC.indexOf('if ((tileFailUntil.get(tileKey) ?? 0) > Date.now()) {');
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 400);
    expect(block).toContain('cooldownTiles.push(tileKey)');
  });

  it('② 502 响应体必须带五个字段（failedTiles / timedOut / cooling / allCooling / cooldownResumeMs）', () => {
    const idx = SRC.indexOf("'Copernicus COG 全部读取失败'");
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 700);
    for (const k of ['failedTiles', 'timedOut', 'cooling', 'allCooling', 'cooldownResumeMs']) {
      expect(block, `502 缺字段 ${k}`).toContain(k);
    }
  });

  it('③ `allCooling` 语义：每一片都在冷却才算（不是"有冷却就算"）', () => {
    expect(SRC).toContain('const allCooling = cooldownTiles.length > 0 && cooldownTiles.length >= failedTiles.length');
  });

  it('④ 反证：`cooldownResumeMs` 取**最早**到期（不是最晚），且只从冷却瓦片里取', () => {
    expect(SRC).toContain('Math.min(...cooldownTiles.map((k) => (tileFailUntil.get(k) ?? 0)))');
  });

  it('⑤ 反证：瓦片冷却的"复位钩子"仍在（否则本条无法被测试/运维复现）', () => {
    expect(SRC).toContain('export function resetDemTileFailCooldownForTest');
    expect(SRC).toContain('export function markDemTileFailedForTest');
  });
});
