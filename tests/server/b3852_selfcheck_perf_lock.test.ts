/**
 * B3852 — 把"3D 重建耗时"接进自证面与巡检（性能回归要被看见）
 *
 * 背景：B3845–B3851 把 `buildTotalMs` 从 **676ms 压到 384–392ms**（`hydrology 199→28`、
 * `windField 199→56`、`qiArrows 103→72`、地形在 DEM 未变时直接跳过）。
 * 但这些数字只活在探针输出里：**下一版如果退回秒级，没人会知道**。
 * 处置：`POST /api/ops/3d-selfcheck` 增 `buildTotalMs / terrainSkips`，`/api/health.selfCheck3d` 透出，
 * `patrol:health` 超阈值 WARN（`PATROL_3D_BUILD_MS`，默认 1500 = 实测 4 倍余量）。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';

const ROUTE = fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8');
const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const PROBE = fs.readFileSync('scripts/probe_yin3d_layer_stats.mjs', 'utf8');

describe('B3852 3D 自证面含性能', () => {
  beforeEach(() => { /* 路由是进程内快照，无需额外清理 */ });

  it('锁1：快照类型 / health 透出 / 接收校验都在', () => {
    expect(ROUTE).toContain('buildTotalMs: number | null;');
    expect(ROUTE).toContain('terrainSkips: number | null;');
    expect(ROUTE).toContain('buildTotalMs: lastSnapshot.buildTotalMs,');
    expect(ROUTE).toContain('terrainSkips: lastSnapshot.terrainSkips,');
    // 非有限数不落库（避免 NaN 污染巡检比较）
    expect(ROUTE).toContain("typeof body.buildTotalMs === 'number' && Number.isFinite(body.buildTotalMs)");
  });

  it('锁2：探针会上报、巡检会告警（阈值可覆盖）', () => {
    expect(PROBE).toContain('buildTotalMs: typeof stats.buildTotalMs === \'number\' ? stats.buildTotalMs : undefined,');
    expect(PROBE).toContain('terrainSkips: typeof stats.terrainSkips === \'number\' ? stats.terrainSkips : undefined,');
    expect(PATROL).toContain('build3dMs: Number(process.env.PATROL_3D_BUILD_MS || 1500),');
    expect(PATROL).toContain("add('warn', 'selfcheck3d_slow'");
    expect(PATROL).toContain('sc.buildTotalMs > TH.build3dMs');
  });

  it('锁3（端到端）：上报 buildTotalMs 后 /api/health 能读到（真实进程内状态）', async () => {
    const { opsSelfCheckRouter, getSelfCheck3d, clearSelfCheck3dForTest } = await import('../../server/routes/ops_selfcheck');
    expect(typeof opsSelfCheckRouter).toBe('function'); // express Router 本身是可调用函数
    clearSelfCheck3dForTest();
    expect(getSelfCheck3d().buildTotalMs).toBeNull();
    // 直接走 router 的 handler（不启端口：用假 req/res）
    const handlers = (opsSelfCheckRouter as unknown as { stack: Array<{ route?: { stack: Array<{ handle: (req: unknown, res: unknown) => void }> } }> }).stack;
    const layer = handlers.find((l) => l.route);
    expect(layer).toBeTruthy();
    const handle = layer!.route!.stack[0].handle;
    let payload: Record<string, unknown> = {};
    const res = {
      status(c: number) { payload = { status: c }; return res; },
      json(b: Record<string, unknown>) { payload = b; return res; },
    };
    handle(
      {
        socket: { remoteAddress: '127.0.0.1' },
        headers: {},
        body: { counters: { a: 1 }, emptyIntended: [], subEmpty: [], pageErrors: 0, buildId: 'test', buildTotalMs: 392.4, terrainSkips: 1 },
      },
      res,
    );
    expect(payload.ok).toBe(true);
    const sc = getSelfCheck3d();
    expect(sc.buildTotalMs).toBe(392);
    expect(sc.terrainSkips).toBe(1);
    clearSelfCheck3dForTest();
  });
});
