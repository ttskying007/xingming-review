/**
 * B5063 永久测试：**生产日志的一天 18 万行里，67% 没人读**（且 prod.log 从不轮转）
 *
 * 现场（2026-11-24 的 `server/data/prod.log` 实测）：
 * ```
 * 181,510 行 / 13.4MB（不到一天）
 *   [perf] …                      77,679 行（42.9%），其中 ≥200ms 仅 5,905（7.6%）
 *   [TileProxy] serve … -> 200    44,854 行（24.7%）
 *   [XMSY][dem] … 冷却/限流        26,312 行（14.5%）
 * ```
 * 三件事：
 *   ① `[perf]` 逐段计时只在"慢"时才有诊断价值；分段数据本来就有 `takePerfSegments()` → `calc_perf.jsonl`（B1138）。
 *   ② 瓦片"出了多少块/命中率"由 `/api/health.tiles` 的结构化计数给出（B4352），逐块成功行只用于逐块排查。
 *   ③ `prod.log` 由 `start:prod` 以 append 打开、**从不轮转**（`logs:retention` 不含它）。
 *
 * 判据写法说明：这里不锁"绝对行数"（会随流量变），只锁**口径**——
 *   快段不打 / 慢段照打 / 分段照记 / 失败行不静音 / 轮转的改名顺序 / 启动时先轮转后打开。
 */
import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  planProdLogRotation,
  rotateProdLogIfNeeded,
  prodLogMaxBytes,
  prodLogKeep,
} from '../../scripts/lib/prod_log_rotation.mjs';
import { shouldLogTileUpstreamMiss } from '../../server/routes/tile_proxy.ts';
import { perfStart, perfEnd, takePerfSegments } from '../../src/engine/utils/perf_logger.ts';

const SRC_TILE = readFileSync('server/routes/tile_proxy.ts', 'utf8');
const SRC_PERF = readFileSync('src/engine/utils/perf_logger.ts', 'utf8');
const SRC_START = readFileSync('scripts/start_prod.mjs', 'utf8');

const ENV_BACKUP: Record<string, string | undefined> = {};
function rememberEnv(keys: string[]) {
  for (const k of keys) if (!(k in ENV_BACKUP)) ENV_BACKUP[k] = process.env[k];
}
function restoreEnv() {
  for (const [k, v] of Object.entries(ENV_BACKUP)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
    delete ENV_BACKUP[k];
  }
}
afterEach(() => restoreEnv());

/** 捕获同步 console.log（perf_logger 用 console.log 保持 console.timeEnd 的文本格式） */
function captureLogs(fn: () => void): string[] {
  const out: string[] = [];
  const orig = console.log;
  console.log = (...args: unknown[]) => {
    out.push(args.map((a) => String(a)).join(' '));
  };
  try {
    fn();
  } finally {
    console.log = orig;
  }
  return out;
}

describe('B5063 生产日志噪声与轮转', () => {
  it('① perf_logger：快段不打，但**分段仍然累计**（慢推算归因不依赖 stdout）', () => {
    rememberEnv(['PERF_LOG_MIN_MS', 'PERF_LOG_CONSOLE', 'PERF_LOG']);
    process.env.PERF_LOG_MIN_MS = '999999';
    delete process.env.PERF_LOG_CONSOLE;
    delete process.env.PERF_LOG;
    let segs: Record<string, number> = {};
    const logs = captureLogs(() => {
      perfStart('[perf] b5063-fast');
      perfEnd('[perf] b5063-fast');
      segs = takePerfSegments();
    });
    expect(logs.filter((l) => l.includes('b5063-fast'))).toHaveLength(0);
    expect(typeof segs['[perf] b5063-fast']).toBe('number');
  });

  it('② perf_logger：阈值 0 时照打（格式与 console.timeEnd 一致：`label: Nms`）', () => {
    rememberEnv(['PERF_LOG_MIN_MS', 'PERF_LOG_CONSOLE', 'PERF_LOG']);
    process.env.PERF_LOG_MIN_MS = '0';
    delete process.env.PERF_LOG_CONSOLE;
    delete process.env.PERF_LOG;
    const logs = captureLogs(() => {
      perfStart('[perf] b5063-print');
      perfEnd('[perf] b5063-print');
    });
    takePerfSegments();
    const line = logs.find((l) => l.includes('b5063-print'));
    expect(line).toBeTruthy();
    expect(line).toMatch(/^\[perf\] b5063-print: \d+(\.\d+)?ms$/);
  });

  it('③ perf_logger：PERF_LOG_CONSOLE=1 覆盖阈值（排查专用开关）；源码里不再用 console.time 配对', () => {
    rememberEnv(['PERF_LOG_MIN_MS', 'PERF_LOG_CONSOLE', 'PERF_LOG']);
    process.env.PERF_LOG_MIN_MS = '999999';
    process.env.PERF_LOG_CONSOLE = '1';
    delete process.env.PERF_LOG;
    const logs = captureLogs(() => {
      perfStart('[perf] b5063-force');
      perfEnd('[perf] b5063-force');
    });
    takePerfSegments();
    expect(logs.some((l) => l.includes('b5063-force'))).toBe(true);
    // console.time/timeEnd 必须成对；用"结束时才知道耗时"就必然失衡 ⇒ 源码不许再出现
    expect(SRC_PERF).not.toContain('console.time(');
    expect(SRC_PERF).not.toContain('console.timeEnd(');
    // 语义保留：takePerfSegments 取出即清空
    expect(SRC_PERF).toContain('export function takePerfSegments()');
    expect(SRC_PERF).toContain('lastSegments.clear()');
  });

  it('④ 瓦片成功行：默认不打 / 两个开关打开才打；**失败行仍然无条件打印**', () => {
    rememberEnv(['TILE_PROXY_DEBUG', 'TILE_PROXY_LOG_MISSES']);
    delete process.env.TILE_PROXY_DEBUG;
    delete process.env.TILE_PROXY_LOG_MISSES;
    expect(shouldLogTileUpstreamMiss()).toBe(false);
    process.env.TILE_PROXY_DEBUG = '1';
    expect(shouldLogTileUpstreamMiss()).toBe(true);
    delete process.env.TILE_PROXY_DEBUG;
    process.env.TILE_PROXY_LOG_MISSES = '1';
    expect(shouldLogTileUpstreamMiss()).toBe(true);

    // 成功行必须被开关包住（反证：解开后一天 4.5 万行回来）
    // 注意：文档注释里也有同一句话（第 56 行）⇒ 必须锚到**调用处**，否则位置断言指向注释
    const okLog = SRC_TILE.indexOf('console.log(`[TileProxy] serve ${layer}');
    const gate = SRC_TILE.lastIndexOf('if (shouldLogTileUpstreamMiss())', okLog);
    expect(okLog).toBeGreaterThan(0);
    expect(gate).toBeGreaterThan(0);
    expect(SRC_TILE.slice(gate, okLog + 20)).toContain('console.log(');
    // 失败行不许静音：404 那行出现在开关**之前**（"上游失败留痕"是发布排查关键）
    const failLog = SRC_TILE.indexOf('-> 404 (upstream fail)');
    const firstGate = SRC_TILE.indexOf('if (shouldLogTileUpstreamMiss())');
    expect(failLog).toBeGreaterThan(0);
    expect(firstGate).toBeGreaterThan(failLog);
  });

  it('⑤ 轮转规划：未达上限一步不做；达上限按 1..N 从旧到新改名，最旧的被丢弃', () => {
    const file = 'X/prod.log';
    expect(planProdLogRotation({ file, sizeBytes: 99, maxBytes: 100, keep: 3 }).rotate).toBe(false);
    expect(planProdLogRotation({ file, sizeBytes: 100, maxBytes: 100, keep: 3, exists: () => false })).toMatchObject({
      rotate: true,
      drop: [],
      steps: [{ from: file, to: `${file}.1` }],
    });
    const plan = planProdLogRotation({
      file,
      sizeBytes: 100,
      maxBytes: 100,
      keep: 3,
      exists: (p: string) => p === `${file}.1` || p === `${file}.2` || p === `${file}.3`,
    });
    expect(plan.drop).toEqual([`${file}.3`]);
    expect(plan.steps).toEqual([
      { from: `${file}.2`, to: `${file}.3` },
      { from: `${file}.1`, to: `${file}.2` },
      { from: file, to: `${file}.1` },
    ]);
    // keep=1：没有中间改名，只丢旧 .1
    const keep1 = planProdLogRotation({ file, sizeBytes: 100, maxBytes: 100, keep: 1, exists: () => true });
    expect(keep1.drop).toEqual([`${file}.1`]);
    expect(keep1.steps).toEqual([{ from: file, to: `${file}.1` }]);
  });

  it('⑥ 轮转行为（临时目录真跑）：内容进 .1，旧 .1 进 .2，最旧被删，原文件消失', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b5063-rot-'));
    try {
      const file = join(dir, 'prod.log');
      writeFileSync(file, 'NEW-CONTENT');
      writeFileSync(`${file}.1`, 'OLD1');
      writeFileSync(`${file}.2`, 'OLD2');
      const r = rotateProdLogIfNeeded(file, { maxBytes: 4, keep: 2 });
      expect(r.rotated).toBe(true);
      expect(existsSync(file)).toBe(false);
      expect(readFileSync(`${file}.1`, 'utf8')).toBe('NEW-CONTENT');
      expect(readFileSync(`${file}.2`, 'utf8')).toBe('OLD1');
      expect(existsSync(`${file}.3`)).toBe(false); // 超过 keep 的一份被删掉
      // 未达上限时不动任何文件
      writeFileSync(file, 'small');
      const r2 = rotateProdLogIfNeeded(file, { maxBytes: 1024, keep: 2 });
      expect(r2.rotated).toBe(false);
      expect(readFileSync(file, 'utf8')).toBe('small');
      expect(existsSync(`${file}.1`)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('⑦ 阈值/份数可 env 覆盖，且非法值回到安全默认（20MB / 3 份）', () => {
    rememberEnv(['PROD_LOG_MAX_MB', 'PROD_LOG_KEEP']);
    delete process.env.PROD_LOG_MAX_MB;
    delete process.env.PROD_LOG_KEEP;
    expect(prodLogMaxBytes()).toBe(20 * 1024 * 1024);
    expect(prodLogKeep()).toBe(3);
    process.env.PROD_LOG_MAX_MB = '5';
    process.env.PROD_LOG_KEEP = '2';
    expect(prodLogMaxBytes()).toBe(5 * 1024 * 1024);
    expect(prodLogKeep()).toBe(2);
    process.env.PROD_LOG_MAX_MB = 'abc';
    process.env.PROD_LOG_KEEP = '0';
    expect(prodLogMaxBytes()).toBe(20 * 1024 * 1024);
    expect(prodLogKeep()).toBe(3);
  });

  it('⑧ 接线：`start:prod` 必须**先轮转、后打开**（运行中重命名自己的 stdout fd 不安全）', () => {
    const rot = SRC_START.indexOf('rotateProdLogIfNeeded(LOG_FILE)');
    const open = SRC_START.indexOf("openSync(LOG_FILE, 'a')");
    expect(rot).toBeGreaterThan(0);
    expect(open).toBeGreaterThan(0);
    expect(rot).toBeLessThan(open);
    // 失败不阻断启动：只 warn（否则"日志满"会变成"站点起不来"）
    expect(SRC_START).toContain('生产日志轮转跳过');
    expect(SRC_START).toContain('rotateProdLogIfNeeded');
    expect(SRC_START).toContain('describeRotation');
  });

  it('⑨ 保留期：开机真跑一次 `logs:retention --apply`（机制存在但从不执行，B4334 同族）', () => {
    // 现场：`user_activity-20261116.jsonl` 8 天后仍是 20MB 明文；实跑一次回收 19.4MB（20.0MB→0.59MB .gz）
    const call = SRC_START.indexOf("'scripts/log_retention.mjs', '--apply'");
    expect(call).toBeGreaterThan(0);
    // 位置：必须在 spawn 生产进程**之前**（启动即执行，不依赖谁记得）
    const spawnAt = SRC_START.indexOf("spawn(process.execPath, ['dist/server.cjs']");
    expect(spawnAt).toBeGreaterThan(0);
    expect(call).toBeLessThan(spawnAt);
    // 可关 + 失败只 warn（归档不该拦站点启动）
    expect(SRC_START).toContain("LOG_RETENTION_ON_START !== '0'");
    expect(SRC_START).toContain('日志保留策略跳过');
  });

  it('⑩ 磁盘告警必须"可动作"：hint 要能区分"卷上其它数据"与"我们自己的增长"', () => {
    const patrol = readFileSync('scripts/health_patrol.mjs', 'utf8');
    // 现场：卷已用 98.4% / 剩余 6.0GB，而仓库足迹仅 ~17GB（补充资料 13.6GB 是用户资料）
    // ⇒ 旧 hint「看是谁占的」会让人以为是我们占的；必须点明"比仓库足迹 vs 卷已用"
    expect(patrol).toContain("add('warn', 'disk_used_pct'");
    expect(patrol).toContain('仓库足迹 vs 卷已用');
    expect(patrol).toContain('本仓约 17GB / 卷 369GB');
    expect(patrol).toContain('补充资料是用户资料，勿删');
  });

  it('⑫ 面板冒烟：等"内容出现"而不是等固定 1.8 秒（机器忙 ≠ 面板坏了）', () => {
    const probe = readFileSync('scripts/probe_vite7_panel_smoke.mjs', 'utf8');
    // 现场：同一构建两次冒烟分别红 2 个 / 7 个，失败集合不同；单独打开同一面板只要 438ms/790ms
    expect(probe).not.toContain('waitForTimeout(1800)');
    expect(probe).toContain('PANEL_READY_TIMEOUT_MS');
    expect(probe).toContain('isPanelHealthy(mainText)');
    expect(probe).toContain('readyMs');
    expect(probe).toContain('readyStats');
    // 超时仍判失败（不许把"一直加载中"放过）
    expect(probe).toContain('超时未就绪');
  });

  it('⑪ 证据落盘（若存在）：旧构建每次算盘 ~69 段计时行 / 新构建只留慢段', () => {
    const p = 'docs/evidence/_tmp_b5063_log_noise.json';
    if (!existsSync(p)) return; // 证据是可再生的现场快照，缺失时不判红
    const ev = JSON.parse(readFileSync(p, 'utf8'));
    expect(ev.batch).toBe('B5063');
    if (ev.baselineOldBuild?.perfPerCalculation != null) {
      expect(ev.baselineOldBuild.perfPerCalculation).toBeGreaterThan(20);
      expect(ev.currentBuild.perfPerCalculation).toBeLessThanOrEqual(10);
      expect(ev.currentBuild.perfLines).toBeLessThanOrEqual(ev.baselineOldBuild.perfLines);
    }
  });
});
