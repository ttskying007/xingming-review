/**
 * B4210 — 阴宅慢请求耗时台账（可观测性缺口）
 *
 * 起点：2026-11-10 日志窗实测 `POST /api/fengshui/yin` 当天 89 条、**p90 22,749ms / max 67,469ms**，
 * 其中 13 条 >20s —— 但耗时拆分（`details.osmTimings`）只随响应体返回、**从不落盘**，
 * 于是"67 秒里是谁花的"事后无法回答（与 B4185/B4159 同族）。
 *
 * 本锁要保住三件事：
 *  1. **拆分真的从报告里抽出来了**（字段位置：`results[0].details.osmTimings`，不是顶层）；
 *  2. **慢才记**（阈值以下不写盘）—— 否则台账被 p50=177ms 的快请求淹没；
 *  3. **探针可归因**（`probe` 字段），否则统计"真实用户多慢"会重演 B4171 的分母错误。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  appendYinPerf,
  buildYinPerfRow,
  maybeRecordSlowYinAnalysis,
  yinPerfFromReport,
  yinPerfLogPath,
  yinPerfSlowMs,
} from '../../server/yin_perf_store.ts';

const SRC = readFileSync(new URL('../../server/yin_perf_store.ts', import.meta.url), 'utf8');
const SERVER_SRC = readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');

let dir: string;
const saved: Record<string, string | undefined> = {};
const ENV_KEYS = ['YIN_PERF_FILE', 'YIN_PERF_DIR', 'YIN_PERF_LOG', 'YIN_PERF_SLOW_MS'];

/** 与真实响应结构一致的最小报告（位置按 AGENTS §九「阴宅报告字段分层速查」） */
const REPORT = {
  overallScore: 40,
  terrainType: 'mountain',
  results: [{
    score: 40,
    recommendations: [],
    details: {
      osmTimings: {
        demMs: 3500, terrainMs: 185, osmMs: 7749, analysisMs: 371, totalMs: 11675,
        demSource: 'fetch', demSynthetic: false, earlyWaterMs: 4015,
        water: 4012, roads: 7745, bridges: 3577, ndwi: 2744, ndvi: 3050, wall: 7749,
      },
      waterFeaturesList: [{}, {}],
      osmRoads: [{}, {}, {}],
      osmBridges: [{}],
      osmRailways: [],
      osmBuildings: [],
      osmTowers: [],
      osmDegraded: false,
    },
  }],
};

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'b4210-'));
  for (const k of ENV_KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
  process.env.YIN_PERF_DIR = dir;
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
});

describe('B4210 锁1：从报告里抽拆分（位置正确）', () => {
  it('读的是 results[0].details.osmTimings，不是顶层', () => {
    const got = yinPerfFromReport(REPORT);
    expect(got.breakdown.demMs).toBe(3500);
    expect(got.breakdown.osmMs).toBe(7749);
    expect(got.breakdown.wall).toBe(7749);
    expect(got.demSource).toBe('fetch');
    expect(got.demSynthetic).toBe(false);
    expect(got.osmDegraded).toBe(false);
    expect(got.counts).toEqual({ water: 2, roads: 3, bridges: 1, railways: 0, buildings: 0, towers: 0 });
  });

  it('反证：把 osmTimings 放在顶层（错位置）时抽不到 ⇒ 说明本函数确实按分层读', () => {
    const wrong = { osmTimings: REPORT.results[0].details.osmTimings, results: [{ details: {} }] };
    const got = yinPerfFromReport(wrong);
    expect(got.breakdown.demMs).toBeUndefined();
    expect(got.breakdown.osmMs).toBeUndefined();
  });

  it('缺字段/脏数据不抛错（报告降级时也要能写台账）', () => {
    expect(() => yinPerfFromReport(null)).not.toThrow();
    expect(yinPerfFromReport({}).breakdown).toEqual({
      totalMs: undefined, demMs: undefined, terrainMs: undefined, osmMs: undefined,
      analysisMs: undefined, earlyWaterMs: undefined, water: undefined, roads: undefined,
      bridges: undefined, ndwi: undefined, ndvi: undefined, wall: undefined,
    });
    expect(yinPerfFromReport({ results: [{ details: { osmTimings: { demMs: 'x', osmMs: NaN } } }] }).breakdown.demMs).toBeUndefined();
  });
});

describe('B4210 锁2：慢才记（阈值行为）', () => {
  it('默认阈值 10s；低于阈值不写盘，达到阈值写一行', () => {
    expect(yinPerfSlowMs()).toBe(10_000);
    const base = { latitude: 36.19, longitude: 120.63, bbox: [120.62, 36.18, 120.64, 36.20], report: REPORT };

    expect(maybeRecordSlowYinAnalysis({ ...base, totalMs: 9_999 })).toBe(false);
    expect(existsSync(yinPerfLogPath())).toBe(false);

    expect(maybeRecordSlowYinAnalysis({ ...base, totalMs: 10_000 })).toBe(true);
    const lines = readFileSync(yinPerfLogPath(), 'utf8').trim().split('\n');
    expect(lines).toHaveLength(1);
    const row = JSON.parse(lines[0]);
    expect(row.totalMs).toBe(10_000);
    expect(row.breakdown.demMs).toBe(3500);
    expect(row.lat).toBe(36.19);
    // bbox 跨度：0.02° × 111 ≈ 2.2km（用于回答"是不是范围太大"）
    expect(row.bboxSpanKm).toBe(2.2);
  });

  it('YIN_PERF_SLOW_MS 可覆盖；YIN_PERF_LOG=0 关闭', () => {
    process.env.YIN_PERF_SLOW_MS = '100';
    const ctx = { totalMs: 150, latitude: 1, longitude: 2, report: REPORT };
    expect(maybeRecordSlowYinAnalysis(ctx)).toBe(true);

    process.env.YIN_PERF_LOG = '0';
    expect(maybeRecordSlowYinAnalysis({ ...ctx, totalMs: 999_999 })).toBe(false);
    expect(existsSync(yinPerfLogPath())).toBe(true); // 上一行还在（关闭不影响已写）
  });

  it('YIN_PERF_FILE 优先于目录（测试隔离锚点）', () => {
    const explicit = path.join(dir, 'explicit.jsonl');
    process.env.YIN_PERF_FILE = explicit;
    expect(yinPerfLogPath()).toBe(explicit);
    appendYinPerf(buildYinPerfRow({ totalMs: 12_000, report: REPORT }));
    expect(existsSync(explicit)).toBe(true);
  });
});

describe('B4210 锁3：探针可归因 + 写盘失败不影响服务', () => {
  it('行里带 probe 字段（与 server_errors 同一套判据来源）', () => {
    const row = buildYinPerfRow({ totalMs: 11_000, report: REPORT });
    expect(typeof row.probe).toBe('boolean');
    expect(row.pid).toBe(process.pid);
  });

  it('写盘失败不抛错（目录不可用时静默）', () => {
    process.env.YIN_PERF_FILE = path.join(dir, 'no-such-dir', 'x.jsonl');
    // 目录会被 mkdir -p 建出来；换成一个"文件当目录"的极端场景验证 catch
    const notADir = path.join(dir, 'file-as-dir');
    writeFileSync(notADir, 'x');
    process.env.YIN_PERF_FILE = path.join(notADir, 'x.jsonl');
    expect(() => appendYinPerf(buildYinPerfRow({ totalMs: 11_000, report: REPORT }))).not.toThrow();
    expect(appendYinPerf(buildYinPerfRow({ totalMs: 11_000, report: REPORT }))).toBe(false);
  });
});

describe('B4210 锁4：接线与保留期（不许只在单测里成立）', () => {
  it('/api/fengshui/yin 真的调用了台账（且在 return res.json 之前）', () => {
    const at = SERVER_SRC.indexOf("app.post('/api/fengshui/yin'");
    expect(at).toBeGreaterThan(-1);
    /**
     * B4297 迁移：原写法切"handler 起 6000 字"——B4297 在台账调用前加了三行注释就把
     * `return res.json(report)` 挤出窗口 ⇒ `indexOf` 返回 -1 ⇒ 假红。
     * 改为**结构定位**：从 handler 起点往后找「第一次出现」，再找它之后的 return，不比窗口大小。
     */
    const recAt = SERVER_SRC.indexOf('maybeRecordSlowYinAnalysis(', at);
    const retAt = SERVER_SRC.indexOf('return res.json(report)', recAt);
    expect(recAt).toBeGreaterThan(at);
    expect(retAt).toBeGreaterThan(recAt);
    const head = SERVER_SRC.slice(at, recAt);
    // 计时起点必须在 handler 顶部（含缓存查找 = 用户真实等待）
    expect(head).toContain('const __t0 = Date.now();');
    const seg = SERVER_SRC.slice(at, retAt);
    // 透传关键上下文（否则台账答不了"是不是预取/上传了 DEM"）
    expect(seg).toContain('prefetched: Boolean(prefetched)');
    expect(seg).toContain('demFromClient: Boolean(dem)');
  });

  it('保留期白名单含 yin_perf（否则台账永久增长）', () => {
    const retention = readFileSync(new URL('../../scripts/log_retention.mjs', import.meta.url), 'utf8');
    expect(retention).toContain('/^yin_perf-\\d+\\.jsonl$/');
  });

  it('汇总工具有 npm 入口（没有入口的闸门等于不存在）', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    expect(pkg.scripts['logs:yin-perf']).toBe('node scripts/yin_perf_summary.mjs');
  });

  it('模块不自行计时（复用引擎自证字段，避免两个计时互相矛盾）', () => {
    // 只允许读 report 里的数字，不允许再调 performance.now / Date.now 计时
    expect(SRC).not.toMatch(/performance\.now\(/);
  });
});

// ─────────────────────────────────────────────────────────────
// B4240：`bboxSpanKm` 必须乘 cos(纬度) —— 经度 1° ≠ 111km
// ─────────────────────────────────────────────────────────────
describe('B4240 台账跨度的经度换算', () => {
  it('东西向（经度主导）在高纬要按 cos 缩小', () => {
    // 0.1° 经度 @ 北纬 60° ⇒ 111*cos60 = 55.5km（首版会报 11.1km 的 2 倍：11.1? 不，会报 11.1… 见下）
    const lat = 60, d = 0.1;
    const row = buildYinPerfRow({ totalMs: 1, latitude: lat, longitude: 20, bbox: [20 - d / 2, lat - 0.001, 20 + d / 2, lat + 0.001], report: REPORT } as never);
    // 经度 0.1° @60° = 5.55km；纬度 0.002° ≈ 0.22km ⇒ 跨度取 5.5
    expect(row.bboxSpanKm).toBeCloseTo(5.5, 0);
  });

  it('南北向（纬度主导）不受 cos 影响', () => {
    const row = buildYinPerfRow({ totalMs: 1, latitude: 34.6, longitude: 112, bbox: [111.999, 34.5, 112.001, 34.7], report: REPORT } as never);
    // 纬度 0.2° ≈ 22.2km
    expect(row.bboxSpanKm).toBeCloseTo(22.2, 0);
  });

  it('反证：赤道上东西/南北同宽度应几乎相等（cos0=1）', () => {
    const row = buildYinPerfRow({ totalMs: 1, latitude: 0, longitude: 0, bbox: [-0.1, -0.1, 0.1, 0.1], report: REPORT } as never);
    expect(row.bboxSpanKm).toBeCloseTo(22.2, 0);
  });
});
