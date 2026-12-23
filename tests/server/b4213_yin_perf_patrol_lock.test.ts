/**
 * B4213 — 阴宅慢请求台账必须有**自动读者**（否则 B4210 只是"多了一个没人看的文件"）
 *
 * AGENTS 老口径：**"没有读者的观测等于没有观测"**（B3791 就是这么把 `/api/health` 接进巡检的）。
 * B4210 把 `details.osmTimings` 落成 `server/data/yin_perf-*.jsonl`，但只有手工
 * `npm run logs:yin-perf` 会读 —— 那等于"等人想起来"。
 *
 * 本锁保四件事：
 *  1. 巡检真的读台账（`patrol:health` 输出 `yin_slow_p90` / `yin_slow_insufficient`）；
 *  2. **探针不计入**（B4171 的教训：分母脏了结论就是反的）；
 *  3. **样本不足给 NA 而不是给结论**（B4116：缩样只能说明"这批样本"）；
 *  4. 阈值可覆盖，且越界/未越界两条分支都能走通（反证）。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.resolve('scripts/health_patrol.mjs');

let dir: string;
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), 'b4213-')); });
afterEach(() => { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } });

function writeRows(rows: unknown[]): void {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  writeFileSync(path.join(dir, `yin_perf-${day}.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
}

const row = (over: Record<string, unknown> = {}) => ({
  ts: Date.now() - 60_000,
  pid: 1,
  totalMs: 25_000,
  engineTotalMs: 24_000,
  lat: 30, lng: 120, bboxSpanKm: 2,
  prefetched: true, demFromClient: false,
  breakdown: { totalMs: 24_000, demMs: 4_000, terrainMs: 200, osmMs: 18_000, analysisMs: 500, earlyWaterMs: 3_900, wall: 18_000 },
  demSource: 'fetch', demSynthetic: false,
  osmDegraded: false,
  counts: {},
  probe: false,
  ...over,
});

/** 跑巡检，返回 stdout（站点不可达时脚本会 exit 3，这里只关心台账那几行） */
function runPatrol(env: Record<string, string> = {}): string {
  try {
    return execFileSync(process.execPath, [SCRIPT, '--json'], {
      env: { ...process.env, YIN_PERF_DIR: dir, ...env },
      encoding: 'utf8',
      timeout: 60_000,
    });
  } catch (e) {
    const out = (e as { stdout?: string }).stdout ?? '';
    if (out) return out;
    throw e;
  }
}

/** 从 --json 输出里取某个 code 的条目 */
function pick(jsonText: string, code: string): { level: string; detail: string } | undefined {
  const start = jsonText.indexOf('{');
  const j = JSON.parse(jsonText.slice(start));
  return (j.results as Array<{ code: string; level: string; detail: string }>).find((r) => r.code === code);
}

describe('B4213 锁1：巡检读台账并给出结论', () => {
  it('真实样本 p90 > 阈值 ⇒ WARN，并指出最大一段', () => {
    writeRows([row(), row({ totalMs: 26_000 }), row({ totalMs: 27_000 })]);
    const r = pick(runPatrol(), 'yin_slow_p90');
    expect(r?.level).toBe('warn');
    expect(r?.detail).toContain('osmMs');   // 最大一段（p50 18000）
    expect(r?.detail).toContain('n=3');
  });

  it('p90 未越界 ⇒ OK（阈值可覆盖；反证：同一批数据可绿可黄）', () => {
    writeRows([row(), row({ totalMs: 26_000 }), row({ totalMs: 27_000 })]);
    const r = pick(runPatrol({ PATROL_YIN_P90_MS: '100000' }), 'yin_slow_p90');
    expect(r?.level).toBe('ok');
    expect(r?.detail).toContain('≤');
  });
});

describe('B4213 锁2：分母必须干净（探针不计入）', () => {
  it('只有探针样本 ⇒ NA（样本不足），不许拿探针去报警', () => {
    writeRows([
      row({ probe: true, totalMs: 60_000 }),
      row({ probe: true, totalMs: 70_000 }),
      row({ probe: true, totalMs: 80_000 }),
    ]);
    const out = runPatrol();
    expect(pick(out, 'yin_slow_p90')).toBeUndefined();
    const na = pick(out, 'yin_slow_insufficient');
    expect(na?.level).toBe('na');
    expect(na?.detail).toContain('0 条');
  });

  it('真实 2 条 + 探针 5 条 ⇒ 仍 NA（下限按真实样本算）', () => {
    writeRows([
      row(), row({ totalMs: 30_000 }),
      row({ probe: true }), row({ probe: true }), row({ probe: true }),
    ]);
    const na = pick(runPatrol(), 'yin_slow_insufficient');
    expect(na?.detail).toContain('2 条');
  });
});

describe('B4213 锁3：不判 FAIL（慢 ≠ 坏）', () => {
  it('极端慢也只到 WARN，退出码不含 fail', () => {
    writeRows([row({ totalMs: 300_000 }), row({ totalMs: 300_000 }), row({ totalMs: 300_000 })]);
    const out = runPatrol();
    const r = pick(out, 'yin_slow_p90');
    expect(r?.level).toBe('warn');
    // 结果列表里不应因为这条而出现 fail
    const j = JSON.parse(out.slice(out.indexOf('{')));
    const fails = (j.results as Array<{ code: string; level: string }>).filter((x) => x.level === 'fail');
    expect(fails.some((f) => f.code.startsWith('yin_'))).toBe(false);
  });
});

describe('B4213 锁4：源码接线（阈值有标定依据，不许拍脑袋）', () => {
  it('阈值来自实测标定，且可被 env 覆盖', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(SCRIPT, 'utf8');
    expect(src).toContain('PATROL_YIN_P90_MS');
    expect(src).toContain('PATROL_YIN_MIN_SAMPLES');
    // 标定依据必须是实测数字（177ms p50 / 22,749ms p90），不是"感觉 20 秒差不多"
    expect(src).toContain('22,749');
    expect(src).toContain('177ms');
  });
});
