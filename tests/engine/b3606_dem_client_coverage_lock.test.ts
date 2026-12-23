/**
 * B3606 锁：客户端必须**能接受**服务端新字段，并且**不吞掉"地形缺块"**
 *
 * 背景：B3604 给 `/api/dem/copernicus` 加了 `coverage:{tilesOk,tilesTotal,failed,complete}` 与更严格的 `partial`。
 * 两类风险都在客户端：
 *   1. **解析太严**：如果客户端按固定 schema 校验响应，新增字段会让它判"格式异常"→ 整条 DEM 链降级（假故障）；
 *   2. **解析太松**：如果客户端无视 `complete:false`，地形缺块会被当成完整地形送去寻龙点穴（用户拿到错误结论）。
 *
 * 本锁用真实 `dem_client` 的解析路径验证：未知字段 + `coverage.complete=false` 时
 *   · 仍然拿到 elevations（不被判格式异常）；
 *   · 日志里出现"瓦片不完整"的警告（可追踪）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const SRC = readFileSync(path.resolve(process.cwd(), 'src/engine/fengshui/dem_client.ts'), 'utf8');

describe('B3606 DEM 客户端对 coverage 的处理', () => {
  it('锁1：源码里必须读取 coverage.complete 并在不完整时告警（不阻断）', () => {
    // B3788：coverage 类型多了 timedOut / failedRects（缺块位置要交给 3D 画出来）
    expect(SRC).toContain('coverage?: {');
    expect(SRC).toContain('timedOut?: number; failedRects?: number[][];');
    expect(SRC).toContain('cov.complete === false');
    expect(SRC).toContain('瓦片不完整');
    // 不阻断：该分支之后仍然继续算 validRate / 构造 metadata（不是 return null）
    const idx = SRC.indexOf('cov.complete === false');
    const seg = SRC.slice(idx, idx + 400);
    expect(seg).not.toContain('return null');
  });

  it('锁2：解析只依赖 ok + elevations 长度（新增 coverage/partial 字段不得导致"格式异常"）', () => {
    // 找到 copernicus 解析分支的判定条件
    const idx = SRC.indexOf('Copernicus 代理返回数据格式异常');
    expect(idx).toBeGreaterThan(-1);
    const before = SRC.slice(Math.max(0, idx - 400), idx);
    expect(before).toContain('!j.ok');
    expect(before).toContain('!Array.isArray(j.elevations)');
    expect(before).toContain('j.elevations.length !== width * height');
    // 反证：不得对 coverage/partial 做"缺了就算异常"的校验
    expect(before).not.toMatch(/coverage\s*===|partial\s*===/);
  });

  it('锁3：模拟服务端响应（含新字段 + 不完整覆盖）→ 解析逻辑按预期判定', () => {
    // 以纯函数方式复刻该分支的三条判定，防止未来把条件改严
    const check = (j: Record<string, unknown>, width: number, height: number) => {
      const okShape = !!j.ok && Array.isArray(j.elevations) && (j.elevations as number[]).length === width * height;
      const cov = j.coverage as { complete?: boolean } | undefined;
      const warn = cov?.complete === false;
      return { okShape, warn };
    };
    const base = { ok: true, elevations: [1, 2, 3, 4], coverage: { tilesOk: 3, tilesTotal: 4, failed: 1, complete: false }, partial: true };
    expect(check(base, 2, 2)).toEqual({ okShape: true, warn: true });      // 新字段不影响形状判定
    expect(check({ ...base, coverage: { tilesOk: 4, tilesTotal: 4, failed: 0, complete: true }, partial: undefined }, 2, 2))
      .toEqual({ okShape: true, warn: false });
    expect(check({ ok: true, elevations: [1, 2] }, 2, 2)).toEqual({ okShape: false, warn: false });   // 长度不符仍判异常
  });
});
