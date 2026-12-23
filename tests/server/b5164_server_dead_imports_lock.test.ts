/**
 * B5164 —— **B5163 的 17 条 `no-unused-vars`：清掉 7 个纯死 import，剩下 10 条上棘轮**
 *
 * B5163 把 lint 扩到 `server/**` 后首扫 17 条。本批逐个核对（grep 计数：1 次出现 = 只有 import 本身）：
 *
 * | 符号 | 位置 | 处置 |
 * |---|---|---|
 * | `compileFullReport` | `server.ts` | **删**（只在注释里被提到） |
 * | `requestShutdown` | `server.ts` | **删**（保留 `registerShutdownController` / `startShutdownRequestWatcher`） |
 * | `slimReportForResponse` | `server.ts` | **删**（保留 `slimReportForResponseWith`） |
 * | `RULE_BASE` | `server.ts` | **删**（保留 `VERIFIED_RULES`） |
 * | `getAllEngines` | `server.ts` | **删**（保留 `createEngineManifest`/`getEngine`/`healthCheckAll`） |
 * | `recordFallback` | `server.ts` | **删**（保留 `recordServerFallback`；前者只在注释里） |
 * | `loadConfig` | `server.ts` | **删**（保留 `configPublicView`） |
 * | `mLeap` / `fLeap` / `hasParagraphLevelRule` / `httpServer` / `adminCredentialConfigured` | 服务端逻辑 | **保留**（值级/参数级，需要领域判断；`httpServer` 可能是签名约定） |
 * | `GEOCODE_TIMEOUT` / `GEOCODE_TTL` / `amapKeysCache` / `ELEVATION_PRIMARY_TIMEOUT_MS` / `ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS` | `tile_proxy.ts` | **保留**（疑似阈值常量，删前要看它们是否被注释掉的旧逻辑引用） |
 *
 * 17 → **10**，并加棘轮 `SERVER_UNUSED_BASELINE = 10`（只许降）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRV = fs.readFileSync('server.ts', 'utf8');
const AUDIT = fs.readFileSync('scripts/audit_lint_errors.mjs', 'utf8');

describe('B5164 server 死 import 清理 + 棘轮', () => {
  it('① 7 个死 import 已从 server.ts 移除', () => {
    for (const sym of ['compileFullReport', 'requestShutdown', 'slimReportForResponse', 'RULE_BASE', 'getAllEngines', 'loadConfig']) {
      // 允许出现在注释里，但不许出现在 import 语句里
      const importLines = SRV.split('\n').filter((l) => l.trim().startsWith('import '));
      const hit = importLines.some((l) => new RegExp(`[{,\\s]${sym}[,\\s}]`).test(l));
      expect(hit, `${sym} 仍在 import 里`).toBe(false);
    }
    expect(SRV).toContain('slimReportForResponseWith');
    expect(SRV).toContain('VERIFIED_RULES');
    expect(SRV).toContain('recordServerFallback');
    expect(SRV).toContain('configPublicView');
  });

  it('② 棘轮：基线 10、计数变量与门禁判定都在', () => {
    expect(AUDIT).toContain('SERVER_UNUSED_BASELINE');
    expect(AUDIT).toContain('serverUnused');
    expect(AUDIT).toContain('server 未使用符号棘轮');
    expect(AUDIT).toMatch(/serverUnused > SERVER_UNUSED_BASELINE/);
  });

  it('③ 计数只统计 server 侧的 no-unused-vars（不许把 src 的算进来）', () => {
    expect(AUDIT).toContain("rel.includes('/server/')");
    expect(AUDIT).toContain("'@typescript-eslint/no-unused-vars'");
  });

  it('④ 反证·基线不能被设成"永远绿"（≤ 20；且必须 ≥ 1 以免与"零容忍"混淆）', () => {
    const m = /const SERVER_UNUSED_BASELINE = Number\(process\.env\.LINT_SERVER_UNUSED_BASELINE \?\? (\d+)\)/.exec(AUDIT);
    expect(m, '基线必须有默认值').toBeTruthy();
    const n = Number(m![1]);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(20);
  });

  /**
   * **B5165**：再清 4 条 —— 两个纯死常量（`GEOCODE_TTL`/`amapKeysCache`，引用次数=1）
   * 与两个解构别名（`mLeap`/`fLeap`，合婚不消费闰月标记）⇒ 用 `_` 前缀显式豁免，不删字段。
   */
  it('④b 纯死常量已删、解构别名用 `_` 前缀显式豁免（不是删字段）', () => {
    const TILE = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');
    expect(TILE).not.toContain('const GEOCODE_TTL');
    expect(TILE).not.toContain('amapKeysCache');
    expect(SRV).toContain('isLeapMonth: _mLeap');
    expect(SRV).toContain('isLeapMonth: _fLeap');
    // 反证：不许把字段整个删掉（那会改变解构语义、丢掉文档价值）
    expect(SRV).toContain('knownEvents: mEvents');
    expect(SRV).toContain('knownEvents: fEvents');
  });
});
