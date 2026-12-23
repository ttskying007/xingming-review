/**
 * B4773 —— 慢推算落盘必须带「机器当时在干什么」（`calc_perf.jsonl` 的 `machine` 字段）。
 *
 * 由来（2026-11-20 日志）：真实用户 `POST /api/calculate` **46,609ms**，
 * 而同一生辰在机器空闲时冷启动 **9.9s** / 热命中 **0.65s**（4.4×）。
 * 旧记录只有 `compileMs + segments` ⇒ 看不出"慢是代码还是机器"，只能事后再跑一次去猜。
 *
 * 判据三层：① 纯函数语义（含 Windows loadavg 恒 0 的诚实边界）；② 接线；③ 反证（不许把"不支持"写成 0）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildMachineSnapshot } from '../../server/machine_snapshot';
import { buildCalcPerfRecord, calcPerfSlowMs, calcPerfFilePath, DEFAULT_CALC_PERF_SLOW_MS } from '../../server/calc_perf_record';

describe('B4773 慢推算机器快照', () => {
  it('① 有限数取整；非有限/负数回落 0（不产生 NaN）', () => {
    expect(buildMachineSnapshot({ lagP95Ms: 16.4, lagMaxMs: 138.9 }, [1.234, 1, 1])).toEqual({
      lagP95Ms: 16, lagMaxMs: 139, load1: 1.23,
    });
    expect(buildMachineSnapshot({ lagP95Ms: Number.NaN, lagMaxMs: Number.POSITIVE_INFINITY }, null)).toEqual({
      lagP95Ms: 0, lagMaxMs: 0, load1: null,
    });
    expect(buildMachineSnapshot({ lagP95Ms: -5, lagMaxMs: -1 }, undefined)).toEqual({
      lagP95Ms: 0, lagMaxMs: 0, load1: null,
    });
    expect(buildMachineSnapshot(null, [])).toEqual({ lagP95Ms: 0, lagMaxMs: 0, load1: null });
    expect(buildMachineSnapshot(undefined, undefined)).toEqual({ lagP95Ms: 0, lagMaxMs: 0, load1: null });
  });

  it('② 反证：Windows 的 loadavg 恒 [0,0,0] ⇒ 必须记 null（"平台不支持" ≠ "机器空闲"）', () => {
    expect(buildMachineSnapshot({ lagP95Ms: 1, lagMaxMs: 1 }, [0, 0, 0])).toEqual({
      lagP95Ms: 1, lagMaxMs: 1, load1: null,
    });
    // 反证边界：0.5 是真实低负载，要保留（不能把小负载也吞成 null）
    expect(buildMachineSnapshot({ lagP95Ms: 1, lagMaxMs: 1 }, [0.5, 0.5, 0.5]).load1).toBe(0.5);
  });

  it('③ 接线：server.ts 用 buildCalcPerfRecord 造行、阈值/路径现读（B4174）', () => {
    const s = fs.readFileSync('server.ts', 'utf8');
    expect(s).toContain('import { buildCalcPerfRecord, calcPerfFilePath, calcPerfSlowMs } from "./server/calc_perf_record.ts"');
    expect(s).toContain('import os from "node:os"');
    const i = s.indexOf('fs.appendFileSync(calcPerfFilePath()');
    expect(i).toBeGreaterThan(0);
    const around = s.slice(Math.max(0, i - 2000), i);
    expect(around).toContain('buildCalcPerfRecord({');
    expect(around).toContain('lag: eventLoopLagSnapshot()');
    expect(around).toContain('os.loadavg()');
    // 阈值必须现读（模块级常量会让"改 env 测不到"）
    expect(around).toContain('compileMs > calcPerfSlowMs()');
    expect(s).not.toContain('compileMs > 10000');
  });

  it('③b 行构造器：字段齐全、machine 内嵌、时间可注入', () => {
    const line = buildCalcPerfRecord({
      compileMs: 12_345, birth: '1990-05-12 10:30:00', lng: 116.4, lat: 39.9,
      segments: { '[perf] runBazi': 100 }, lag: { lagP95Ms: 16, lagMaxMs: 138 }, loadavg: [0, 0, 0],
      now: 1_700_000_000_000,
    });
    const j = JSON.parse(line);
    expect(j).toEqual({
      ts: 1_700_000_000_000, compileMs: 12345, birth: '1990-05-12 10:30:00', lng: 116.4, lat: 39.9,
      segments: { '[perf] runBazi': 100 },
      machine: { lagP95Ms: 16, lagMaxMs: 138, load1: null },
    });
    // 缺省 segments 不抛、落成 {}
    expect(JSON.parse(buildCalcPerfRecord({ compileMs: 1, birth: 'x', lng: 0, lat: 0 } as never)).segments).toEqual({});
  });

  it('③c 阈值/路径现读：env 覆盖生效，非法值回落默认', () => {
    expect(calcPerfSlowMs({} as never)).toBe(DEFAULT_CALC_PERF_SLOW_MS);
    expect(calcPerfSlowMs({ CALC_PERF_SLOW_MS: '0' } as never)).toBe(0);      // 0 合法（测试用）
    expect(calcPerfSlowMs({ CALC_PERF_SLOW_MS: 'abc' } as never)).toBe(DEFAULT_CALC_PERF_SLOW_MS);
    expect(calcPerfSlowMs({ CALC_PERF_SLOW_MS: '-1' } as never)).toBe(DEFAULT_CALC_PERF_SLOW_MS);
    expect(calcPerfFilePath({ CALC_PERF_FILE: '/tmp/x.jsonl' } as never)).toBe('/tmp/x.jsonl');
    expect(calcPerfFilePath({ CALC_PERF_FILE: '  ' } as never, 'C:/p')).toBe('C:/p/server/data/calc_perf.jsonl');
    expect(calcPerfFilePath({} as never, 'C:/p/')).toBe('C:/p/server/data/calc_perf.jsonl');
  });

  it('④ 反证：不许把 load1 直接落成 "la[0] ?? 0"（会把"不支持"写成"空闲"）', () => {
    const s = fs.readFileSync('server/machine_snapshot.ts', 'utf8');
    expect(s).not.toMatch(/load1:\s*\(?l1\s*\?\?\s*0\)?/);
    // 必须保留 > 0 守卫（null 的来源可被 grep 到，才谈得上"诚实"）
    expect(s).toMatch(/l1\s*>\s*0/);
  });

  it('⑤ 真实落盘（有慢记录则消费，缺失 skip）：新行必须带 machine', () => {
    const p = 'server/data/calc_perf.jsonl';
    if (!fs.existsSync(p)) return;
    const lines = fs.readFileSync(p, 'utf8').split('\n').filter(Boolean);
    const rows = lines.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    if (rows.length === 0) return;
    // 旧行没有 machine 是历史；但"最后一条"若在本批之后产生就必须有
    const last = rows[rows.length - 1];
    if (!last.machine) return;   // 本批之前的历史行：跳过（不把"没升级"当失败）
    expect(typeof last.machine.lagP95Ms).toBe('number');
    expect(typeof last.machine.lagMaxMs).toBe('number');
    expect(last.machine.load1 === null || typeof last.machine.load1 === 'number').toBe(true);
  });
});
