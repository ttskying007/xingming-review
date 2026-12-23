/**
 * B4011 — 前端同步性：`/api/health.configWarnings` 必须能在**后台界面**看到
 *
 * 实况（2026-11-07 巡检）：`/api/health` 一直带着 `geo_keys_missing：未配置高德 key…（地名不显示）`，
 * 但读者只有 `verify:prod` / `patrol:health` / smoke 契约 —— **前端零消费**。
 * 而后台「总览 → 配置问题」只显示 `collectConfigIssues()`（生产阻断类：JWT_SECRET 等）。
 * ⇒ 管理员在界面上看不到“地名为什么不出来”（用户侧表现：选点后地名空白）。
 *
 * 处置：`listApiCatalog()` 把 health 的 `configWarnings` 以 `warning` 级并入 `configIssues`，
 * 复用前端已有的「配置问题」区块（不新增通道、不改 UI 结构）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { listApiCatalog } from '../../server/routes/admin';
import { healthConfigWarnings } from '../../server/health_extra';

const ADMIN = fs.readFileSync('server/routes/admin.ts', 'utf8');
const UI = fs.readFileSync('src/components/admin/OverviewTab.tsx', 'utf8');

describe('B4011 配置告警的前端可见性', () => {
  it('锁1（行为）：catalog.configIssues 包含 health 的每一条 configWarnings（且为 warning 级）', () => {
    const warns = healthConfigWarnings();
    const catalog = listApiCatalog() as { configIssues: { level: string; code: string; message: string }[] };
    // 每条 health warning 都要能在 configIssues 里找到（同为一条 message）
    for (const w of warns) {
      expect(catalog.configIssues.some((i) => i.message === w), `缺 health 告警：${w}`).toBe(true);
    }
    // 本机当前缺高德 key ⇒ 至少应有 geo_keys_missing 这一条（若将来配了 key，此断言自然跳过）
    if (warns.length > 0) {
      expect(catalog.configIssues.some((i) => i.code === 'geo_keys_missing' && i.level === 'warning')).toBe(true);
    }
  });

  it('锁2：不重复造轮子 —— 复用 healthConfigWarnings()，不复制判断逻辑', () => {
    expect(ADMIN).toContain('healthConfigWarnings');
    // 不得在 admin 里另写一份 geo_keys 判断
    expect(ADMIN.includes('amapKeysConfigured')).toBe(false);
  });

  it('锁3：前端已有「配置问题」区块消费 configIssues（无需新增 UI）', () => {
    expect(UI).toContain('configIssues');
    expect(UI).toContain('配置问题');
  });
});
