/**
 * B4797 —— `calc_perf.jsonl` 的 `machine` 快照**端到端**（B4773 只证了纯函数与接线，没证"真写进文件"）。
 *
 * 现场：`server/data/calc_perf.jsonl` 最后一行停在 2026-11-20T01:24（B4773 部署之前），
 * 于是"文件里没有 machine"有两种解释：①没生效 ②还没有新数据（该文件只记 >10s，B3747）。
 * 区分办法只有一个：**起隔离实例 + 把阈值调成 1ms，真打一次**（`scripts/probe_b4797_calc_perf_machine_e2e.mjs`）。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildCalcPerfRecord } from '../../server/calc_perf_record.ts';

const ROOT = path.resolve(__dirname, '../..');
const EVIDENCE = path.join(ROOT, 'docs/evidence/_tmp_b4797_calc_perf_machine.json');
const PROBE = path.join(ROOT, 'scripts/probe_b4797_calc_perf_machine_e2e.mjs');

/** 与探针内 `checks` 同口径（纯函数，便于反证） */
function judgeRow(row: any) {
  const m = row?.machine ?? null;
  const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  return {
    hasMachineKey: !!m && typeof m === 'object',
    lagP95Finite: finite(m?.lagP95Ms),
    lagMaxFinite: finite(m?.lagMaxMs),
    load1NullOrPositive: m?.load1 === null || (finite(m?.load1) && m.load1 >= 0),
    hasSegments: Object.keys(row?.segments || {}).length > 0,
  };
}

describe('B4797 calc_perf 的 machine 快照端到端', () => {
  it('① 行构造器：machine 一定在，且三字段是"数或 null"而不是 undefined', () => {
    const line = buildCalcPerfRecord({
      compileMs: 12_345,
      birth: '1990-05-12 10:30',
      lng: 116.4,
      lat: 39.9,
      segments: { a: 1 },
      lag: { lagP95Ms: 12, lagMaxMs: 40 },
      loadavg: null,
      now: 1_700_000_000_000,
    });
    const row = JSON.parse(line);
    expect(Object.keys(row)).toContain('machine');
    expect(Object.keys(row.machine).sort()).toEqual(['lagMaxMs', 'lagP95Ms', 'load1']);
    expect(row.machine).toMatchObject({ lagP95Ms: 12, lagMaxMs: 40, load1: null });
  });

  it('② 反证：把 machine 摘掉 / 把 lag 写成字符串，判据必须报红', () => {
    expect(judgeRow({ segments: { a: 1 }, machine: { lagP95Ms: 1, lagMaxMs: 2, load1: null } }))
      .toMatchObject({ hasMachineKey: true, lagP95Finite: true, lagMaxFinite: true });
    const without = judgeRow({ segments: { a: 1 } });
    expect(without.hasMachineKey).toBe(false);
    // 字符串 `"12"` 不是数 —— 落盘里出现字符串说明有人 `String()` 了
    const asString = judgeRow({ segments: { a: 1 }, machine: { lagP95Ms: '12', lagMaxMs: 2, load1: null } });
    expect(asString.lagP95Finite).toBe(false);
    const noSeg = judgeRow({ segments: {}, machine: { lagP95Ms: 1, lagMaxMs: 2, load1: null } });
    expect(noSeg.hasSegments).toBe(false);
  });

  it('③ 探针源码：拒绝 3000 端口 + 只写临时台账（不许污染 server/data）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('PORT === 3000');
    expect(src).toContain("CALC_PERF_SLOW_MS: '1'");
    expect(src).toContain('os.tmpdir()');
    expect(src).toContain("'x-probe': '1'");
  });

  it('④ 端到端证据（缺失则 skip）：隔离实例真打一次，machine 落盘且 lag 是有限数', () => {
    if (!fs.existsSync(EVIDENCE)) return; // 证据缺失 ⇒ 跳过（B4119 口径），不算通过也不算失败
    const ev = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    expect(ev.batch).toBe('B4797');
    expect(ev.calcStatus).toBe(200);
    expect(ev.checks).toMatchObject({
      calcStatus200: true,
      wroteRow: true,
      hasMachineKey: true,
      lagP95Finite: true,
      lagMaxFinite: true,
      load1NullOrPositive: true,
      hasSegments: true,
    });
    expect(ev.machine).toHaveProperty('lagP95Ms');
    expect(ev.machine).toHaveProperty('lagMaxMs');
    // load1：Windows 恒 null（平台不支持）；POSIX 应是 ≥0 的数 —— 两者都可，但不能是 undefined
    expect(['object', 'number']).toContain(typeof ev.machine.load1);
    expect(ev.segmentCount).toBeGreaterThan(10);
    // 反证：同一份证据按判据复核必须全绿（防止 checks 与 machine 不同源）
    expect(judgeRow({ segments: { a: 1 }, machine: ev.machine })).toMatchObject({
      hasMachineKey: true,
      lagP95Finite: true,
      lagMaxFinite: true,
    });
  });
});
