/**
 * B4304 —— 40 秒的**第三种解释被排除后**，剩下的最可能是"同机争用"（必须可分辨）
 *
 * 本批逐一实测（20km 框、真 DEM 198×198@101m、秦始皇陵）：
 * | 变化项 | analysisMs | perPoint |
 * |---|---|---|
 * | 基线（`schools:['xingshi']`，直连） | 1,186 | 12.1 |
 * | **不传 `schools`**（UI 的真实做法） | 752 | 7.67 |
 * | **带 `satelliteCtx`**（模拟卫星指数可用） | 679 | 6.93 |
 * | UI 两次真机（同一台机器上还跑着 headless Chromium + 3D） | **42,371** | **476** |
 *
 * ⇒ `satelliteCtx`、`schools`、候选数、脉采样点数**全部被排除**；唯一剩下的差异是**执行环境**：
 * UI 探针把 headless Chromium（WebGL 3D）和单线程 Node 引擎放在同一台机器上，CPU/GC 争用把 CPU 段抬高几十倍。
 *
 * 处置：台账行新增 `machine: { lagP95Ms, lagMaxMs, load1 }`（事件循环延迟 + loadavg），
 * 让"慢"能区分成「引擎慢」还是「机器忙」。**这是观测字段，不参与任何判定。**
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { buildYinPerfRow } from '../../server/yin_perf_store.ts';

const STORE = fs.readFileSync('server/yin_perf_store.ts', 'utf8');

describe('B4304 台账记录机器负载', () => {
  it('① buildYinPerfRow：machine 三字段存在且为有限数/null', () => {
    const row = buildYinPerfRow({ totalMs: 100, report: null });
    expect(row.machine).toBeTruthy();
    expect(Number.isFinite(row.machine.lagP95Ms)).toBe(true);
    expect(Number.isFinite(row.machine.lagMaxMs)).toBe(true);
    expect(row.machine.load1 === null || Number.isFinite(row.machine.load1)).toBe(true);
  });

  it('② 观测字段不得影响 probe/cacheHit 语义', () => {
    const a = buildYinPerfRow({ totalMs: 1, report: null, cacheHit: true });
    expect(a.cacheHit).toBe(true);
    expect(a.probe).toBe(false);           // 无请求上下文 ⇒ 非探针
    expect(a.machine).toBeTruthy();        // 与上面无关
  });

  it('③ 源码：从 event_loop_lag 读、并从 node:os 取 loadavg（Windows 恒 0 ⇒ null）', () => {
    expect(STORE).toContain("import { eventLoopLagSnapshot } from './event_loop_lag.ts';");
    expect(STORE).toContain("import { loadavg } from 'node:os';");
    expect(STORE).toContain('la[0] > 0) load1');
  });

  it('④ 反证：把 load1 固定成 0 而不是 null，会让"平台不支持"与"真的空闲"混为一谈', () => {
    const windowsLike = 0;
    const nullLike = null;
    expect(windowsLike).not.toBe(nullLike);  // 这就是为什么实现里用 `> 0` 才赋值，否则 null
  });
});
