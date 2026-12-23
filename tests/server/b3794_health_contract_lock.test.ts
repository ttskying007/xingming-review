/**
 * B3794 — `/api/health` 契约自检：发布物里的可观测字段不许悄悄消失
 *
 * B3766–B3793 一路往 `/api/health` 加字段，`patrol:health` / 看门狗 / `verify:prod` 都靠它们判断。
 * 但没有任何东西保证"它们还在"：一次重构改名或删分支，巡检就静默失去判据。
 * 现在 `smoke_prod`（`npm run preflight` 的必经步骤）会核对字段清单，缺一个就红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B3794 health 契约', () => {
  it('锁1：契约字段清单覆盖巡检真正依赖的全部顶层字段', () => {
    for (const k of ['pid', 'uptime', 'buildId', 'buildIdAtBoot', 'staleBuild', 'memory', 'disk',
      'enginePool', 'demProxy', 'osmChannel', 'satelliteIndex', 'elevationSource', 'tiles', 'configWarnings']) {
      expect(SMOKE).toContain(`'${k}'`);
      // 巡检里必须真的读了它（否则契约字段就是"锁了个没人用的字段"）
      expect(PATROL).toContain(k);
    }
  });

  it('锁2：子字段也要锁（巡检读的是 h.demProxy.rangeCacheHits 这种层级）', () => {
    for (const sub of ['demProxy.rangeCacheHits', 'demProxy.endpointBreakRemainSec', 'osmChannel.failedUntil', 'satelliteIndex.available',
      'elevationSource.degraded', 'enginePool.disabled']) {
      expect(SMOKE).toContain(sub);
    }
    expect(PATROL).toContain('rangeCacheHits');
    expect(PATROL).toContain('failedUntil');
    expect(PATROL).toContain('available');
    expect(PATROL).toContain('degraded');
  });

  it('锁3：缺字段必须 fail（不是 warn）——否则契约没有约束力', () => {
    const seg = SMOKE.slice(SMOKE.indexOf('HEALTH_CONTRACT'), SMOKE.indexOf('// ① API 层'));
    expect(seg).toContain('fail(`/api/health 缺少契约字段');
    expect(seg).toContain('fail(`/api/health 缺少巡检依赖字段');
    expect(seg).not.toContain('console.warn');
  });

  it('锁4：契约自检发生在"服务就绪"之后、面板冒烟之前（发布物自检要早失败）', () => {
    const iBoot = SMOKE.indexOf('生产服务就绪');
    const iContract = SMOKE.indexOf('HEALTH_CONTRACT');
    const iPanel = SMOKE.indexOf('probe_vite7_panel_smoke.mjs');
    expect(iContract).toBeGreaterThan(iBoot);
    expect(iPanel).toBeGreaterThan(iContract);
  });
});
