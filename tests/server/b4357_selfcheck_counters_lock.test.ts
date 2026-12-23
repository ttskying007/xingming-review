/**
 * B4357 —— **"自证通过"不等于"该画的画出来了"**：3D 自证面必须带层内计数
 *
 * 现场（2026-11-13）：3D 自证 `ok:true / empty [] / subEmpty [] / pageErrors 0` **全绿**，
 * 但 `waterRenderPaths` 只有 **1**（基线 **82**）—— 那次分析的水系查询命中了负缓存（B4356）。
 * 根因不是判据错，而是**数据没出口**：`counters` 一直有上报、也一直在快照里，
 * 但 `getSelfCheck3d()` **不返回它** ⇒ 巡检读不到 ⇒ 等于没上报。
 *
 * 处置：
 *  - `getSelfCheck3d()` 增 `counters`（**白名单 9 个键**，缺的不补 0 —— "没上报"与"是 0"必须能区分）；
 *  - 巡检新增：`waterOsmBodies > 0 && waterRenderPaths === 0` ⇒ `warn:selfcheck3d_water_missing`；
 *    `landmarksUntyped > 0` ⇒ `warn:selfcheck3d_untyped`；其余输出 `ok:selfcheck3d_counters` 信息行。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import {
  opsSelfCheckRouter,
  getSelfCheck3d,
  clearSelfCheck3dForTest,
  pickCounters,
} from '../../server/routes/ops_selfcheck.ts';

let opsBase = '';
let healthBase = '';
let opsSrv: { close: () => Promise<void> } | null = null;
let healthSrv: { close: () => Promise<void> } | null = null;
let healthPayload: any = {};

beforeAll(async () => {
  const a = express();
  a.use(express.json());
  a.use(opsSelfCheckRouter);
  const h1 = await startFetchSafe(() => a.listen(0) as never);
  opsBase = h1.base;
  opsSrv = h1;

  const b = express();
  b.get('/api/health', (_q, r) => r.json(healthPayload));
  const h2 = await startFetchSafe(() => b.listen(0) as never);
  healthBase = h2.base;
  healthSrv = h2;
});

afterAll(async () => {
  clearSelfCheck3dForTest();
  await opsSrv?.close();
  await healthSrv?.close();
});

/** 异步 spawn（`execFileSync` 会阻塞父进程事件循环 ⇒ 假服务连不上，B4352 的教训） */
const runPatrol = (): Promise<Array<{ level: string; code: string; detail: string }>> =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [
      'scripts/health_patrol.mjs', '--json', '--advisory', '--url', `${healthBase}/api/health`,
    ], {
      // B4927：显式落点（闸门判据）
      env: { ...process.env, PATROL_PANELS_LAST_RUN: 'tests/fixtures/_tmp_absent_panels.json' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (d) => { out += String(d); });
    child.on('error', reject);
    child.on('close', () => {
      try {
        const j = JSON.parse(out);
        resolve(j.results ?? j.checks ?? []);
      } catch { reject(new Error(`patrol 输出不是 JSON：${out.slice(0, 160)}`)); }
    });
  });

const healthWith = (counters: Record<string, number>, extra: Record<string, unknown> = {}) => ({
  ok: true, mode: 'production', uptime: 120, buildId: 't', staleBuild: false,
  memory: { rssMb: 200, heapUsedMb: 80, maxHeapMb: 4000 },
  selfCheck3d: { at: new Date().toISOString(), ageSec: 60, ok: true, empty: [], subEmpty: [], pageErrors: 0, buildId: 't', counters },
  ...extra,
});

describe('B4357 3D 自证面必须带层内计数', () => {
  it('① 白名单：只回白名单键（B4377 起 11 个，含形家两项）；缺失的不补 0（"没上报" ≠ "是 0"）', () => {
    const picked = pickCounters({ waterRenderPaths: 82, totalObjects: 169, someUnknownKey: 5 });
    expect(picked).toEqual({ waterRenderPaths: 82, totalObjects: 169 });
    expect('waterOsmBodies' in picked).toBe(false);
    expect(Object.keys(pickCounters({})).length).toBe(0);
  });

  it('② 上报 → health 可读：counters 真的透出（B4356 那次就是这样漏掉的）', async () => {
    clearSelfCheck3dForTest();
    const r = await fetch(`${opsBase}/api/ops/3d-selfcheck`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        counters: { waterRenderPaths: 1, waterOsmBodies: 104, hydrologyRibbons: 27, totalObjects: 120, junk: 1 },
        emptyIntended: [], subEmpty: [], pageErrors: 0, buildId: 'abc',
      }),
    });
    expect(r.status).toBe(200);
    const s = getSelfCheck3d();
    expect(s.counters).toEqual({ waterRenderPaths: 1, waterOsmBodies: 104, hydrologyRibbons: 27, totalObjects: 120 });
    expect(Object.keys(s.counters)).not.toContain('junk');
  });

  it('③ 巡检：有 OSM 输入却 waterRenderPaths=0 ⇒ warn（这正是"数量塌了"的形态）', async () => {
    healthPayload = healthWith({ waterRenderPaths: 0, waterOsmBodies: 104 });
    const codes = (await runPatrol()).map((c) => `${c.level}:${c.code}`);
    expect(codes).toContain('warn:selfcheck3d_water_missing');
  }, 30000);

  it('③b 巡检：形家层"有输入却 0 画出" ⇒ warn（B4377：B4372/B4374 两次栽在这层的空白上）', async () => {
    healthPayload = healthWith({ xingjiaInputs: 5, xingjiaDrawn: 0 });
    const codes = (await runPatrol()).map((c) => `${c.level}:${c.code}`);
    expect(codes).toContain('warn:selfcheck3d_xingjia_missing');
  }, 30000);

  it('③c 反证：形家 inputs>0 且 drawn>0 ⇒ 不告警，且信息行含"形家 5/5"', async () => {
    healthPayload = healthWith({ xingjiaInputs: 5, xingjiaDrawn: 5 });
    const checks = await runPatrol();
    const codes = checks.map((c) => `${c.level}:${c.code}`);
    expect(codes).not.toContain('warn:selfcheck3d_xingjia_missing');
    const line = checks.find((c) => c.code === 'selfcheck3d_counters');
    expect(line?.detail).toMatch(/形家 5\/5/);
  }, 30000);

  it('③d 巡检：水尾迹有、风尾迹 0 ⇒ warn（B4378：用户抱怨的正是"风的粒子"）', async () => {
    healthPayload = healthWith({ flowTrailWaterParticles: 1500, flowTrailWindParticles: 0 });
    const codes = (await runPatrol()).map((c) => `${c.level}:${c.code}`);
    expect(codes).toContain('warn:selfcheck3d_wind_trails_missing');
  }, 30000);

  it('③e 反证：风水都有 ⇒ 不告警，信息行含"尾迹 水1500/风1200"', async () => {
    healthPayload = healthWith({ flowTrailWaterParticles: 1500, flowTrailWindParticles: 1200 });
    const checks = await runPatrol();
    const codes = checks.map((c) => `${c.level}:${c.code}`);
    expect(codes).not.toContain('warn:selfcheck3d_wind_trails_missing');
    const line = checks.find((c) => c.code === 'selfcheck3d_counters');
    expect(line?.detail).toMatch(/水1500\/风1200/);
  }, 30000);

  it('④ 巡检：landmarksUntyped>0 ⇒ warn（B3822 口径进巡检）', async () => {
    healthPayload = healthWith({ waterRenderPaths: 82, waterOsmBodies: 104, landmarksUntyped: 3 });
    const codes = (await runPatrol()).map((c) => `${c.level}:${c.code}`);
    expect(codes).toContain('warn:selfcheck3d_untyped');
  }, 30000);

  it('⑤ 反证：健康计数 ⇒ 无 warn，但有 ok 信息行（数量被看见一次）', async () => {
    healthPayload = healthWith({ waterRenderPaths: 82, waterOsmBodies: 104, waterInferredBands: 1, hydrologyRibbons: 27, totalObjects: 169, landmarksUntyped: 0 });
    const checks = await runPatrol();
    const codes = checks.map((c) => `${c.level}:${c.code}`);
    expect(codes).not.toContain('warn:selfcheck3d_water_missing');
    expect(codes).not.toContain('warn:selfcheck3d_untyped');
    const line = checks.find((c) => c.code === 'selfcheck3d_counters');
    expect(line?.level).toBe('ok');
    expect(line?.detail).toMatch(/water 82/);
  }, 30000);

  it('⑥ 反证：计数字段超过 40 个时，白名单键**不许被截断丢掉**（本批实测的 bug）', async () => {
    clearSelfCheck3dForTest();
    // 构造 60 个计数，把 waterRenderPaths 故意放在**最后**（原实现 slice(0,40) 会丢掉它）
    const counters: Record<string, number> = {};
    for (let i = 0; i < 59; i += 1) counters[`filler_${i}`] = i;
    counters.waterRenderPaths = 82;
    await fetch(`${opsBase}/api/ops/3d-selfcheck`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ counters, emptyIntended: [], subEmpty: [] }),
    });
    expect(getSelfCheck3d().counters.waterRenderPaths).toBe(82);
  });
});
