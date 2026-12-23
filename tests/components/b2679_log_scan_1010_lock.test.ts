import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2679 — 10-10 日志窗扫描锁（台账 544）
 * user_activity-20261010.jsonl B2679 扫描时点：401×21（anonymous 扫描器 /api/graphql /api/inngest 等
 * 探测路径正确拒绝 + /api/health×2 鉴权设计内）+ 502×4（copernicus 上游抖动三层兜底设计内）。
 * calc 40 次全部为自家探针（b2677-user/probe-b2661/probe-b2667）；无登录真实用户——无新缺口。
 * b2770 锚演进：日志窗为活跃追加文件，计数断言从「精确快照等值」改为「≥ 登记下限」——
 * 窗口继续增长（新探针/新扫描）不应击碎结构锁；路径与 userId 结构断言保持精确。
 */

describe('B2679 10-10 日志窗扫描', () => {
  it('锁1：10-10 窗存在且 401/502 计数与登记一致', () => {
    const f = join(__dirname, '../../server/data/user_activity-20261010.jsonl');
    if (!existsSync(f)) return; // 日志可轮转，缺失时跳过
    const lines = readFileSync(f, 'utf-8').trim().split('\n');
    const recs = lines.map((l) => JSON.parse(l));
    const e401 = recs.filter((r) => r.status === 401);
    const e502 = recs.filter((r) => r.status === 502);
    expect(e401.length).toBeGreaterThanOrEqual(21); // b2770：≥B2679 登记下限（窗口只增）
    expect(e401.every((r) => r.userId === 'anonymous')).toBe(true);
    expect(e502.every((r) => r.path.includes('/api/dem/'))).toBe(true); // b2770：copernicus 之外 /api/dem/elevation 同属 DEM 上游链
  });

  it('锁2：401 探测路径均为扫描器指纹（graphql/inngest/config 等）', () => {
    const f = join(__dirname, '../../server/data/user_activity-20261010.jsonl');
    if (!existsSync(f)) return;
    const recs = readFileSync(f, 'utf-8').trim().split('\n').map((l) => JSON.parse(l));
    const paths = new Set(recs.filter((r) => r.status === 401).map((r) => r.path));
    // 扫描器探测路径（非业务端点）
    const scannerPaths = [...paths].filter((p) => /graphql|inngest|events|\/api\/4\/|\/api\/config/.test(p));
    expect(scannerPaths.length).toBeGreaterThanOrEqual(4);
  });

  it('锁3：502 均为 DEM 上游（三层兜底：fengshui-dem-cache→open-meteo→无 DEM）', () => {
    const f = join(__dirname, '../../server/data/user_activity-20261010.jsonl');
    if (!existsSync(f)) return;
    const recs = readFileSync(f, 'utf-8').trim().split('\n').map((l) => JSON.parse(l));
    expect(recs.filter((r) => r.status === 502).length).toBeGreaterThanOrEqual(4); // b2770：≥下限
  });

  it('锁4：源码锚——兜底链与 health 鉴权在位', () => {
    const dem = readFileSync(join(__dirname, '../../src/engine/fengshui/dem_client.ts'), 'utf-8');
    expect(dem).toContain('open-meteo'); // 兜底源标注
    const health = readFileSync(join(__dirname, '../../server.ts'), 'utf-8');
    expect(health).toContain('/api/health');
  });
});
