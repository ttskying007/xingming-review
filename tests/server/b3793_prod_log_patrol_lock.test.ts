/**
 * B3793 — 进程日志巡检：把 prod.log 的"启动/退出/重试"变成可读的数
 *
 * 依赖 B3792 的时间戳。第一版用"启动数 − 停机数"算非优雅退出，**当前正在运行的进程**
 * 会被算成"崩溃一次"，于是每跑一次都报 FAIL —— 假红比不报更糟。改为按会话配对：
 * 每个 boot 与下一个 boot 之间若出现 shutdown ⇒ 优雅；否则（且后面还有 boot）⇒ 非优雅；
 * 最后一个 boot 无 shutdown ⇒ 正在运行，不计。
 */
import { describe, it, expect } from 'vitest';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * B3887：**夹具时间必须相对 now**。
 * 原来这里写死 `2026-10-27T..Z`，巡检默认 `--hours 24` —— 到了 10-28 下午，10-27 02:00 已落在窗口外，
 * 于是"正在运行/非优雅"两个锁同时假红（实测 5 failed）。现在按"当前时间往前 N 分钟"生成。
 */
const baseMs = Date.now() - 60 * 60 * 1000; // 1 小时前起算，保证落在 24h 窗口内
const T = (offsetMs: number) => `[${new Date(baseMs + offsetMs).toISOString()}] `;

function run(file: string, extra: string[] = []): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    execFile(process.execPath, ['scripts/prod_log_patrol.mjs', '--file', file, '--hours', '24', ...extra], {
      cwd: process.cwd(), timeout: 60_000,
    }, (err, stdout, stderr) => {
      const code = err && typeof (err as { code?: number }).code === 'number' ? (err as { code: number }).code : 0;
      resolve({ code, out: `${stdout}${stderr}` });
    });
  });
}

function writeLog(lines: string[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3793-'));
  const file = path.join(dir, 'prod.log');
  fs.writeFileSync(file, lines.join('\n'), 'utf8');
  return file;
}

describe('B3793 进程日志巡检', () => {
  it('锁1：正在运行的进程不算非优雅退出（会话配对，而非减法）', async () => {
    const f = writeLog([
      T(0) + '[config] 环境: production',
      T(20) + '[星命易学平台] Fullstack server booted on port 3000',
      T(600020) + '[dem_proxy] 缓存命中 abc…',
    ]);
    const { code, out } = await run(f);
    expect(code).toBe(0);
    expect(out).toContain('[session_open]');
    expect(out).not.toContain('[ungraceful_exit]');
    expect(out).toContain('启动耗时 20ms');
  });

  it('锁2：boot → boot 之间没有 shutdown ⇒ 非优雅（FAIL 1）', async () => {
    const f = writeLog([
      T(0) + '[config] 环境: production',
      T(20) + 'Fullstack server booted on port 3000',
      T(300020) + '[config] 环境: production',          // 第二次启动，上一段没有 shutdown
      T(300040) + 'Fullstack server booted on port 3000',
    ]);
    const { code, out } = await run(f);
    expect(code).toBe(1);
    expect(out).toContain('[ungraceful_exit]');
  });

  it('锁3：优雅停机按原因计数；端口占用重试被单独统计（B3764/B3781 现场）', async () => {
    const f = writeLog([
      T(0) + '[config] 环境: production',
      T(20) + 'Fullstack server booted on port 3000',
      T(60020) + '[shutdown] 收到 restart:prod：停止接收新请求，等待在途请求完成（最多 12s）',
      T(65020) + '[shutdown] 在途请求已结束，进程退出',
      // B5630：重启后的新进程**先打启动标记**，再撞端口占用（真实现场就是这样；
      // 计时锚点只认 `[config] 环境:`，所以夹具必须给出新会话的启动标记）
      T(80000) + '[config] 环境: production',
      T(80020) + '[星命易学平台] 端口 3000 被占用（第 3/46 次，慢重试，B3764/B3781）——15000ms 后重试',
      T(95020) + 'Fullstack server booted on port 3000',
    ]);
    const { code, out } = await run(f);
    expect(code).toBe(0);
    expect(out).toContain('[graceful_exits]');
    expect(out).toContain('restart:prod×1');
    expect(out).toContain('[port_busy_retry]');
    expect(out).toContain('最高第 3/46 次');
  });

  it('锁4：启动 >60s 判 FAIL；>15s 判 WARN', async () => {
    const slow = writeLog([
      T(0) + '[config] 环境: production',
      T(70000) + 'Fullstack server booted on port 3000',
    ]);
    expect((await run(slow)).code).toBe(1);
    expect((await run(slow)).out).toContain('[slow_boot]');

    const mid = writeLog([
      T(0) + '[config] 环境: production',
      T(20000) + 'Fullstack server booted on port 3000',
    ]);
    const midRes = await run(mid);
    expect(midRes.code).toBe(0);
    expect(midRes.out).toContain('[slow_boot]');
  });

  it('锁7（B5630）：`slow_boot` 不许把**停机时长**当启动耗时', async () => {
    /**
     * 真实现场（2026-12-09）：某次重启启动完成（有 shutdown，正常），下一行 `[engine_pool] worker 池就绪`
     * 被当成"下一次启动的第一行"；该进程随后无 shutdown 地消失，6.5 小时后才重新启动
     * ⇒ `slow_boot` 报「启动耗时 23657s」。真相是**进程不在的时长**，不是启动慢。
     */
    const bootNoon = 3600_000;                 // 起算点后 1 小时
    const bootSixHoursLater = bootNoon + 6.5 * 3600_000;
    const f = writeLog([
      T(0) + '[config] 环境: production',
      T(20) + 'Fullstack server booted on port 3000',
      T(40) + '[engine_pool] worker 池就绪=true（ENGINE_WORKERS 默认 1；计算不再阻塞主线程）',
      T(bootSixHoursLater) + '[config] 环境: production',
      T(bootSixHoursLater + 18) + 'Fullstack server booted on port 3000',
    ]);
    const { out } = await run(f);
    expect(out).not.toContain('[slow_boot]');          // 6.5h 是停机，不是启动
    expect(out).toContain('启动耗时 18ms');
    // 上一段会话最后一行（+40s）到这次启动（+7.5h）的间隔 ≈ 450 分钟，如实写出来
    expect(out).toContain('间隔 450 分钟');
  });

  it('锁8（B5630）：没有启动标记 ⇒ 耗时记「未知」并 warn，不拿别的行凑数', async () => {
    const f = writeLog([
      T(0) + '[dem_proxy] 缓存命中 abc…',                        // 窗口起点之前的启动标记不在窗口内
      T(30) + 'Fullstack server booted on port 3000',
    ]);
    const { code, out } = await run(f);
    expect(code).toBe(0);
    expect(out).toContain('[boot_duration_unknown]');
    expect(out).toContain('启动耗时未知（无启动标记）');
    expect(out).not.toContain('[slow_boot]');
  });

  it('锁5：没有时间戳的历史行 → NA(3)；文件不存在也 NA(3)', async () => {
    const legacy = writeLog(['[config] 环境: production', 'Fullstack server booted on port 3000']);
    const r = await run(legacy);
    expect(r.code).toBe(3);
    expect(r.out).toContain('[no_window_lines]');

    const missing = path.join(os.tmpdir(), 'b3793-not-exist', 'prod.log');
    const r2 = await run(missing);
    expect(r2.code).toBe(3);
    expect(r2.out).toContain('[no_log_file]');
  });

  it('锁9（B5630）：无时间戳的行要分「历史」与「worker 实时输出」两类', async () => {
    /**
     * 实测 2026-12-10：`legacy_lines 17201` 里 **17,200 行在首个时间戳之后**
     * （`[perf] compileFullReport` / `[runner:huangji]` / `[寻龙]`）—— 全是 engine worker 的输出，
     * console 补丁只打在主线程。旧文案把它们说成「B3792 之前的历史」，于是既没被统计也没人管。
     */
    const f = writeLog([
      '[config] 环境: production',                       // 真·历史（首个时间戳之前）
      T(0) + '[config] 环境: production',
      T(20) + 'Fullstack server booted on port 3000',
      '[perf] compileFullReport 总计: 8996ms',
      '[perf] runBazi: 2294ms',
      '[runner:huangji] birthDate: 1988-03-14',
    ]);
    const { out } = await run(f);
    expect(out).toContain('[legacy_lines]');
    expect(out).toContain('1 行没有时间戳');
    expect(out).toContain('[no_ts_lines]');
    expect(out).toContain('3 行没有时间戳');
    expect(out).toContain('[perf]×2');
    expect(out).toContain('[runner:huangji]×1');
  });

  it('锁6：`--json` 结构可读；npm 脚本存在', async () => {
    const f = writeLog([
      T(0) + '[config] 环境: production',
      T(20) + 'Fullstack server booted on port 3000',
    ]);
    const { out } = await run(f, ['--json']);
    const parsed = JSON.parse(out.slice(out.indexOf('{'))) as { results: Array<{ code: string }> };
    expect(parsed.results.some((r) => r.code === 'boots')).toBe(true);
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['patrol:log']).toContain('prod_log_patrol.mjs');
    // 挂在"会自然发生的事件"上：restart:prod 里既跑健康巡检也跑日志巡检；
    // 且**不许用 require**（本文件是 ESM，require 不存在 → 被 try/catch 吞掉 = 巡检悄悄不跑）
    const restart = fs.readFileSync('scripts/restart_prod.mjs', 'utf8');
    expect(restart).toContain("'scripts/prod_log_patrol.mjs'");
    expect(restart).not.toContain("require('node:child_process')");
  });
});
