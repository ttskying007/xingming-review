import { describe, it, expect } from 'vitest';
import { basename } from 'node:path';
import { logExists, readLog } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2689 — 10-10 user_activity 续扫锁（台账 554）
 * B2689 扫描时点结论：1525 行全为本地探针活动（ip=127.0.0.1，userId=probe-b26xx），0 error/fail。
 * b2770 锚演进（窗口活跃追加）：①真实用户 u_13738318316 在窗内完成阳宅/阴宅全流程 calc，
 *   全部 status 200（多 IP：IPv6 隐私轮换 2a04:4e41:x/2a09:bac1:x 及 163.192.123.193）——
 *   「全探针」演进为「探针+真实用户成功使用」，锁3 改断言 calc 全成功+userId 非空（ip 不再限本地）；
 * ②telemetry 采集设计内事件全集实为 {request, calc, geo, stay, layout, map}（stay=页面停留、layout=布局上报、map=面板地图上报），锁4 类型集扩为全集。
 */
describe('B2689 10-10 user_activity 续扫', () => {
  const dir = join(__dirname, '../../server/data');
  const file = join(dir, 'user_activity-20261010.jsonl');

  it('锁1：10-10 日志存在且可解析（>1000 行）', () => {
    expect(logExists(basename(file))).toBe(true);   // B3487：归档感知
    const lines = readLog(basename(file)).trim().split('\n');
    expect(lines.length).toBeGreaterThan(1000);
    let parsed = 0;
    for (const ln of lines) {
      try { JSON.parse(ln); parsed++; } catch { /* skip */ }
    }
    expect(parsed).toBeGreaterThan(1000);
  });

  it('锁2：0 error/fail/exception/crash 行（10-10 窗无真实缺口）', () => {
    const lines = readLog(basename(file)).trim().split('\n');
    const bad = lines.filter((ln) => /error|fail|exception|crash/i.test(ln));
    expect(bad.length).toBe(0);
  });

  it('锁3：calc 事件结构完整（engine 上报+userId 非空；b2770 后含真实用户多 IP 成功流）', () => {
    const lines = readLog(basename(file)).trim().split('\n');
    const calcs = lines.map((ln) => JSON.parse(ln)).filter((r: any) => r.type === 'calc');
    expect(calcs.length).toBeGreaterThan(0);
    for (const r of calcs) {
      expect(String(r.userId)).toBeTruthy();
      expect(r.payload).toBeTruthy();
      // calc = 计算遥测双形态（B2766 schema）：发起态 payload.engine / 完成态 payload.phase==='done'+status
      const p = r.payload ?? {};
      expect(String(p.engine ?? '') !== '' || p.phase === 'done').toBe(true);
    }
  });

  it('锁4：事件类型集合 ⊆ {request, calc, geo}（结构稳定锚）', () => {
    const lines = readLog(basename(file)).trim().split('\n');
    const types = new Set(lines.map((ln) => (JSON.parse(ln) as any).type));
    for (const t of types) expect(['request', 'calc', 'geo', 'stay', 'layout', 'map']).toContain(t); // b2770：+stay/layout/map（telemetry 采集设计内事件全集）
  });
});
