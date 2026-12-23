/**
 * B5064 永久测试：**构建前先看磁盘余量**（ENOSPC 会伪装成"代码报错"）
 *
 * 现场（2026-11-24 夜，见台账 B5063e）：
 *   · 卷 369GB 已用 **99.8%**，1 小时内剩余从 6,067MB → **449MB**；
 *   · `git gc` 在 450MB 余量下 `Out of diskspace` 并残留 **471MB** 临时包，余量一度 **1MB**；
 *   · 构建要写 `dist_next/` ≈190MB（线上 `dist/` 同时存在）⇒ 余量不足时爆在 vite/esbuild 深处。
 *
 * 判据：
 *   ① 纯函数边界（399/400、1199/1200、取不到 → 不阻断）；
 *   ② `build_all.mjs` 在**任何写盘之前**先判（位置断言），阻断时 exit 1 且提示可动作；
 *   ③ 真跑一次"极小上限"：必须 exit 1、且 **dist 未被改动**（压测不碰线上）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { classifyDiskHeadroom, DEFAULT_BUILD_MIN_FREE_MB, DEFAULT_BUILD_WARN_FREE_MB } from '../../scripts/lib/disk_headroom.mjs';

const BUILD = readFileSync('scripts/build_all.mjs', 'utf8');
const ENV_EXAMPLE = readFileSync('.env.example', 'utf8');

describe('B5064 构建磁盘余量闸', () => {
  it('① 边界：<400 阻断 / 400–1199 警告 / ≥1200 通过 / 取不到不阻断', () => {
    expect(DEFAULT_BUILD_MIN_FREE_MB).toBe(400);
    expect(DEFAULT_BUILD_WARN_FREE_MB).toBe(1200);

    expect(classifyDiskHeadroom({ freeMb: 399 }).level).toBe('block');
    expect(classifyDiskHeadroom({ freeMb: 400 }).level).toBe('warn'); // 等于下限：够构建，但仍偏紧
    expect(classifyDiskHeadroom({ freeMb: 1199 }).level).toBe('warn');
    expect(classifyDiskHeadroom({ freeMb: 1200 }).level).toBe('ok');
    expect(classifyDiskHeadroom({ freeMb: null }).level).toBe('unknown');
    expect(classifyDiskHeadroom({ freeMb: Number.NaN }).level).toBe('unknown');
    // 口径：取不到磁盘信息不阻断构建（与 /api/health.disk 同一条）
    expect(classifyDiskHeadroom({ freeMb: undefined }).level).toBe('unknown');
  });

  it('② 自定义阈值：min 优先；warn 不允许低于 min（否则出现"block 之后又 warn"的乱序）', () => {
    expect(classifyDiskHeadroom({ freeMb: 50, minMb: 100, warnMb: 50 })).toMatchObject({ level: 'block', minMb: 100, warnMb: 100 });
    expect(classifyDiskHeadroom({ freeMb: 150, minMb: 100, warnMb: 'x' }).level).toBe('warn');
    expect(classifyDiskHeadroom({ freeMb: -1 }).level).toBe('block'); // 负数也算"没空间"，不许当 unknown
  });

  it('③ 提示必须可动作（量/清/人工决定三类都给）', () => {
    const blocked = classifyDiskHeadroom({ freeMb: 10 });
    expect(blocked.message).toContain('audit_disk_usage');
    expect(blocked.message).toContain('prune_tmp_artifacts');
    expect(blocked.message).toContain('dem_cache');
    expect(blocked.message).toContain('backup');
    expect(blocked.message).toContain('190MB'); // 说清"为什么不够"
  });

  it('④ 接线：余量闸在**任何写盘之前**，阻断默认 exit 1，可显式放行', () => {
    const guard = BUILD.indexOf("step('⓪ 磁盘余量闸（B5064）')");
    const firstWrite = BUILD.indexOf("rmSync(stageAbs");
    const versionInject = BUILD.indexOf("step('① 版本注入（public/sw.js）')");
    expect(guard).toBeGreaterThan(0);
    expect(versionInject).toBeGreaterThan(guard);
    expect(firstWrite).toBeGreaterThan(guard);
    expect(BUILD).toContain('ALLOW_LOW_DISK_BUILD');
    expect(BUILD).toContain('classifyDiskHeadroom');
    expect(BUILD).toContain('线上 dist/ 未被改动');
  });

  it('⑤ 开关写进 `.env.example`（运维要知道能调）', () => {
    for (const k of ['BUILD_MIN_FREE_MB', 'BUILD_WARN_FREE_MB', 'ALLOW_LOW_DISK_BUILD']) {
      expect(ENV_EXAMPLE).toContain(k);
    }
  });

  it('⑥ 真跑：极小上限 ⇒ exit 1、console 说明原因，**dist 未被改动**', () => {
    const stamp = () => readdirSync('dist').map((f) => `${f}:${statSync(`dist/${f}`).mtimeMs}`).join('|');
    const before = stamp();
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/build_all.mjs'], {
        encoding: 'utf8',
        /**
         * **B5192c**：必须同时放行**脏构建闸**。
         * 实测（整片并行跑）：别的测试会写 `server/data/*`，`build_all` 的「构建输入未提交」闸会**先**报错，
         * stderr 里是 `[build] ⚠ 有 1 处**构建输入**尚未提交` 而不是「磁盘余量」——
         * 与 B5135 给 `b5113` 打的同一个补丁（断言要测到本判据，不是邻居）。
         */
        env: {
          ...process.env,
          BUILD_MIN_FREE_MB: '99999999',
          BUILD_WARN_FREE_MB: '99999999',
          ALLOW_DIRTY_BUILD: '1',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 120_000,
      });
    } catch (e) {
      code = e.status ?? 1;
      out = `${e.stdout ?? ''}${e.stderr ?? ''}`;
    }
    expect(code).toBe(1);
    expect(out).toContain('磁盘余量');
    expect(out).toContain('ALLOW_LOW_DISK_BUILD');
    expect(stamp()).toBe(before);
  });
});
