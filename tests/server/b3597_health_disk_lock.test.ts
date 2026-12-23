/**
 * B3597 锁：`/api/health` 要有**磁盘余量**，且低余量警告要节流
 *
 * 为什么：ENOSPC 我们踩过两次（B3556 C: 只剩 23MB → 整套测试"0 test"假崩溃；之后 server/data 涨到 670MB），
 * 而监测手段一直只有 `/api/health`，它只说进程活着、不说磁盘还剩多少。
 *
 * 约束：
 *   - 健康检查**绝不能**因为取不到磁盘信息而失败（`disk: null` 而不是 500）；
 *   - 警告必须**节流**（否则每个 health 请求一行，把真正的错误刷没）；
 *   - 阈值/节流可用环境变量与注入的 `now` 控制（测试不靠 sleep）。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { diskStats, diskWarningLine, resetDiskWarnForTest, diskWarnMb } from '../../server/health_extra.ts';

const ROOT = process.cwd();
const SERVER = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');

beforeEach(() => resetDiskWarnForTest());

describe('B3597 健康检查磁盘余量', () => {
  it('锁1：真读本机磁盘，字段合理（0 ≤ usedPct ≤ 100，free ≤ total）', async () => {
    const st = await diskStats(ROOT);
    expect(st).toBeTruthy();
    expect(st!.totalMb).toBeGreaterThan(0);
    expect(st!.freeMb).toBeGreaterThanOrEqual(0);
    expect(st!.freeMb).toBeLessThanOrEqual(st!.totalMb);
    expect(st!.usedPct).toBeGreaterThanOrEqual(0);
    expect(st!.usedPct).toBeLessThanOrEqual(100);
  });

  it('锁2：取不到磁盘信息时返回 null 而不是抛错（健康检查不能因此失败）', async () => {
    const st = await diskStats(path.join(ROOT, '不存在的目录-xyz'));
    // statfs 对不存在路径通常抛错 → 必须被兜住
    expect(st === null || typeof st.freeMb === 'number').toBe(true);
  });

  it('锁3：低余量给出**一行**警告；正常余量不吵；阈值 0 可关闭', () => {
    const low = { freeMb: 120, totalMb: 100000, usedPct: 99.9 };
    const ok = { freeMb: 20000, totalMb: 100000, usedPct: 80 };
    const line = diskWarningLine(low, { warnMb: 500, throttleMs: 0, target: '/x' });
    expect(line).toContain('磁盘余量偏低');
    expect(line).toContain('120MB');
    expect(line).not.toContain('\n');
    expect(diskWarningLine(ok, { warnMb: 500, throttleMs: 0 })).toBeNull();
    expect(diskWarningLine(low, { warnMb: 0, throttleMs: 0 })).toBeNull();
    expect(diskWarningLine(null, { throttleMs: 0 })).toBeNull();
  });

  it('锁4：节流——节流窗口内第二次不再返回（注入 now，不 sleep）', () => {
    const low = { freeMb: 100, totalMb: 100000, usedPct: 99 };
    const t0 = 1_000_000;
    expect(diskWarningLine(low, { warnMb: 500, throttleMs: 60_000, now: t0, target: 'k' })).toBeTruthy();
    expect(diskWarningLine(low, { warnMb: 500, throttleMs: 60_000, now: t0 + 30_000, target: 'k' })).toBeNull();
    expect(diskWarningLine(low, { warnMb: 500, throttleMs: 60_000, now: t0 + 61_000, target: 'k' })).toBeTruthy();
  });

  it('锁5：阈值默认 500MB，环境变量可覆盖（含非法值回落默认）', () => {
    const old = process.env.DISK_WARN_MB;
    try {
      delete process.env.DISK_WARN_MB;
      expect(diskWarnMb()).toBe(500);
      process.env.DISK_WARN_MB = '2000';
      expect(diskWarnMb()).toBe(2000);
      process.env.DISK_WARN_MB = 'abc';
      expect(diskWarnMb()).toBe(500);
    } finally {
      if (old === undefined) delete process.env.DISK_WARN_MB; else process.env.DISK_WARN_MB = old;
    }
  });

  it('锁7（B5063d）：磁盘低只 warn，**不写服务端错误台账**（否则 verify 的第⑥条会因自己的告警变红）', () => {
    // 现场：卷 99.9% 已用（外部数据 340GB）时，appendServerError(diskWarn) 让
    // "近 10 分钟无真实错误" 变红 —— 磁盘低应由 health.disk / patrol / verify 的磁盘步骤负责
    // 注释里引用旧写法是**说明**，不是代码 ⇒ 先剥注释再断言（B4098 第 N 次的同一坑）
    const NL = String.fromCharCode(10);
    const code = SERVER.replace(/\/\*[\s\S]*?\*\//g, '').split(NL).map((l) => l.replace(/\/\/.*$/, '')).join(NL);
    expect(code).toContain('if (diskWarn) console.warn(diskWarn);');
    expect(code).not.toContain('appendServerError(diskWarn)');
  });

  it('锁6：server.ts 的 health 路由真的带上 disk 字段，且是 async（await 取盘）', () => {
    expect(SERVER).toContain('diskStats()');
    // B3597 自我约束：健康检查的源码段里**不出现路径**（b3504 锁禁止 cwd/__dirname 泄露）
    expect(SERVER).toContain('diskWarningLine(disk)');
    expect(SERVER).toMatch(/app\.get\("\/api\/health", async/);
    const healthBlock = SERVER.slice(SERVER.indexOf('app.get("/api/health"'), SERVER.indexOf('app.use(activityLogMiddleware)'));
    expect(healthBlock).toContain('disk,');
  });
});
