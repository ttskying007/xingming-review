/**
 * B3666 锁：Overpass 网格增量补齐也要有**整体预算**（B3665 同款：`N×M×timeout` 必须封顶）
 *
 * 原实现：缺失单元按批（CHUNK=8）出站，每单元 10s 超时，**批数不设上限**——
 * 半径大 / 缓存冷时 `单元数/8 × 10s` 会到几十秒（客户端早已超时，服务端还在烧出站）。
 * 处置：`GEO_CELL_BUDGET_MS`（默认 20s）到点即停，剩余单元交给「整 ql 出站兜底」（一次 10s，正确性优先），
 * 并留痕 `geoCellBudgetHit`（诊断，不进响应体）。
 *
 * 本锁是**能力/口径**断言（纯逻辑 + 源码结构）：预算检查必须在批次循环内，且耗尽时**不许**返回半套网格。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { geoCellBudgetInfoForTest, resetGeoCellBudgetForTest } from '../../server/routes/geo_proxy.ts';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'geo_proxy.ts'), 'utf8');

describe('B3666 Overpass 网格预算', () => {
  it('锁1：预算可配置且有默认值（20s），诊断计数可读可重置', () => {
    const info = geoCellBudgetInfoForTest();
    expect(info.budgetMs).toBeGreaterThanOrEqual(2000);
    expect(info.budgetMs).toBeLessThanOrEqual(120_000);
    resetGeoCellBudgetForTest();
    expect(geoCellBudgetInfoForTest().hitCount).toBe(0);
  });

  it('锁2：预算检查在批次循环里（不是只在入口查一次）', () => {
    const deadline = SRC.indexOf('const cellDeadline = Date.now() + Math.max(2000, GEO_CELL_BUDGET_MS)');
    const loop = SRC.indexOf('for (let i = 0; i < missing.length; i += CHUNK)');
    const check = SRC.indexOf('if (Date.now() > cellDeadline) { budgetHit = true; break; }');
    expect(deadline).toBeGreaterThan(-1);
    expect(loop).toBeGreaterThan(deadline);
    expect(check).toBeGreaterThan(loop);
  });

  it('锁3：预算耗尽 → 必须走"整 ql 出站兜底"，不许把半套网格当完整结果', () => {
    const idx = SRC.indexOf('if (budgetHit) {');
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 220);
    expect(block).toContain('return outboundFull(');
    // 反证：不许在 budgetHit 分支里直接返回缓存的半套要素
    expect(block).not.toContain('buildOverpassResponse(');
  });
});
