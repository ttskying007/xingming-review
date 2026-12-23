/**
 * B4785 —— Overpass 通道**指数退避**（死源不该每 60 秒让真实用户等 25 秒）。
 *
 * 现场（2026-11-20 `audit:failing-endpoints --days 1`）：
 * `POST /api/geo/overpass-proxy n=3 ｜ p50 25,022ms ｜ max 25,026ms ｜ 全 502`
 * —— 每次都是「60s 冷却到期 → 半开探测 → 再等满 25s 预算」。上游死一整天时，这会每小时烧掉几十个 25 秒。
 *
 * 判据：① 纯函数退避（1→base、2→2×、3→4×、封顶 max、base/max ≤0 → 0）
 * ② 接线（mark 用 `nextChannelCooldownMs`，探测窗口用**实际冷却起点**）
 * ③ 健康面暴露 `failStreak / cooldownMs`（可核对"现在退避到第几档"）
 * ④ 反证：成功必须把 streak 清零（否则恢复后仍按 30 分钟冷却）
 * ⑤ 退避是**降级动作**，只许 `warn` 不许 `console.error`（B3753 口径，否则污染 verify:prod 判据）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { nextChannelCooldownMs } from '../../server/routes/geo_proxy';

const SRC = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
const BASE = 60_000;
const MAX = 30 * 60_000;

describe('B4785 Overpass 通道指数退避', () => {
  it('① 纯函数：1→60s、2→120s、3→240s、封顶 30 分钟', () => {
    expect(nextChannelCooldownMs(1, BASE, MAX)).toBe(60_000);
    expect(nextChannelCooldownMs(2, BASE, MAX)).toBe(120_000);
    expect(nextChannelCooldownMs(3, BASE, MAX)).toBe(240_000);
    expect(nextChannelCooldownMs(4, BASE, MAX)).toBe(480_000);
    expect(nextChannelCooldownMs(10, BASE, MAX)).toBe(MAX);           // 封顶
    expect(nextChannelCooldownMs(1000, BASE, MAX)).toBe(MAX);         // 不 Infinity
  });

  it('② 边界：base/max ≤ 0 ⇒ 0（关闭冷却）；streak 0/负数按 1 档', () => {
    expect(nextChannelCooldownMs(1, 0, MAX)).toBe(0);
    expect(nextChannelCooldownMs(1, BASE, 0)).toBe(0);
    expect(nextChannelCooldownMs(0, BASE, MAX)).toBe(BASE);
    expect(nextChannelCooldownMs(-5, BASE, MAX)).toBe(BASE);
    expect(nextChannelCooldownMs(2.9, BASE, MAX)).toBe(120_000);       // 向下取整
  });

  it('③ 接线：mark 用退避 + 探测窗口用实际冷却起点 + 健康面暴露档位', () => {
    expect(SRC).toContain('const cd = nextChannelCooldownMs(ovpChannelFailStreak, base, overpassChannelMaxCooldownMs());');
    expect(SRC).toContain('ovpChannelDownStart = now;');
    // 反证：探测窗口不许再写 `until - overpassChannelCooldownMs()`（退避后 base ≠ 实际时长）
    expect(SRC).not.toContain('ovpChannelDownUntil - overpassChannelCooldownMs()');
    expect(SRC).toContain('const sinceProbe = Date.now() - ovpChannelDownStart;');
    // 健康面
    expect(SRC).toContain('failStreak: ovpChannelFailStreak');
    expect(SRC).toContain('cooldownMs: remain > 0 ? Math.max(0, ovpChannelDownUntil - ovpChannelDownStart) : 0');
  });

  it('④ 反证：成功必须清零 streak（否则恢复后仍按 30 分钟冷却）', () => {
    expect(SRC).toContain('ovpChannelFailStreak = 0;   // B4785：成功即清零退避');
    // 且 reset 也要清（测试隔离，B4171）
    expect(SRC).toMatch(/resetOverpassChannelForTest[\s\S]{0,220}ovpChannelFailStreak = 0;/);
  });

  it('⑤ 退避是降级动作：只许 warn，不许 console.error', () => {
    const i = SRC.indexOf('Overpass 通道连续失败');
    expect(i).toBeGreaterThan(0);
    const line = SRC.slice(SRC.lastIndexOf('\n', i) + 1, SRC.indexOf('\n', i));
    expect(line).toContain('console.warn');
    expect(line).not.toContain('console.error');
  });

  it('⑦ B4786 反证：NaN/Infinity 不得把冷却静默关掉（必须落到第 1 档）', () => {
    // 若返回 NaN：`Date.now()+NaN` 变 NaN ⇒ `NaN > now` 恒 false ⇒ 冷却永不生效（每个请求白等满预算）
    expect(Number.isFinite(nextChannelCooldownMs(Number.NaN, BASE, MAX))).toBe(true);
    expect(nextChannelCooldownMs(Number.NaN, BASE, MAX)).toBe(BASE);
    expect(nextChannelCooldownMs(Number.POSITIVE_INFINITY, BASE, MAX)).toBe(BASE);
    expect(nextChannelCooldownMs(Number.NEGATIVE_INFINITY, BASE, MAX)).toBe(BASE);
  });

  it('⑧ B4786 健康面必须有读者：smoke_prod 契约 + 巡检规则', () => {
    const smoke = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
    expect(smoke).toContain("overpassProxy.failCache.channel.failStreak");
    expect(smoke).toContain("overpassProxy.failCache.channel.cooldownMs");
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(patrol).toContain("add('warn', 'overpass_channel_cooling'");
    // 三态：无记录不产出（不是 ok 噪音）；冷却中必须点名退避档位
    expect(patrol).toContain('if (ovpChannel && ovpChannel.resumeInSec > 0) {');
    expect(patrol).toContain('退避第 ${ovpChannel.failStreak ?? 0} 档');
    expect(patrol).toContain('已省下 ${ovpChannel.skipped ?? 0} 次出站');
  });

  it('⑥ env 文档：新开关必须写进 .env.example（否则运维不知道能调）', () => {
    const env = fs.readFileSync('.env.example', 'utf8');
    expect(env).toContain('OVERPASS_CHANNEL_MAX_COOLDOWN_MS');
    expect(env).toContain('OVERPASS_CHANNEL_COOLDOWN_MS');
  });
});
