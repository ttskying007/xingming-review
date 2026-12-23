/**
 * B3634 锁：发布切换**不许让线上出现"dist 不存在"的窗口**
 *
 * 现场证据（`server/data/prod.log` 第 499 行，真实用户请求，不是探针）：
 *   `Error: ENOENT: no such file or directory, stat 'D:\星命溯源命盘分析系统\dist\index.html'`
 * 时间正是 B3631 那次 `npm run build` 的切换时刻。旧切换是两条 rename：
 *   `rename(dist → dist_prev)` → `rename(dist_next → dist)` —— 中间有亚毫秒的"dist 不存在"。
 * B3608 当时用 600ms 轮询 `GET /` 311 次全 200，只是没撞上（窗口太短），**不等于没有窗口**。
 *
 * 两级处置，本锁各锁一半：
 *   ① `scripts/build_all.mjs`：先拷非指针文件 → **最后**原子替换指针（index.html/sw.js/manifest）；
 *      并**反证**不许再用 `rename(dist → dist_prev)` 的路子。
 *   ② `server/static_gap.ts`：SPA fallback 读 index.html 时对"暂时不可读"短重试，仍失败 → **503 + Retry-After**
 *      （而不是 500 堆栈），且只对可恢复错误重试（不许掩盖真 bug）。
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  retryTransient,
  isTransientFsError,
  sendIndexWithGapRetry,
  INDEX_GAP_ATTEMPTS,
} from '../../server/static_gap.ts';

const ROOT = process.cwd();
const BUILD = fs.readFileSync(path.join(ROOT, 'scripts', 'build_all.mjs'), 'utf8');
const SERVER = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');

describe('B3634 发布切换空窗', () => {
  it('锁1：构建侧不再"把 dist 挪走再挪进来"（反证），且指针最后替换', () => {
    // 反证：不许再出现 rename(dist → dist_prev)
    expect(BUILD).not.toMatch(/renameSync\(liveAbs,\s*backupAbs\)/);
    // 指针清单必须包含 index.html / sw.js
    expect(BUILD).toContain("const POINTERS = ['index.html', 'sw.js'");
    // 顺序：非指针拷贝循环在指针替换之前（字面顺序即语义）
    const copyLoop = BUILD.indexOf('for (const rel of nonPointer)');
    const pointerLoop = BUILD.indexOf('for (const name of POINTERS)');
    expect(copyLoop).toBeGreaterThan(-1);
    expect(pointerLoop).toBeGreaterThan(copyLoop);
    // 原子替换实现：临时文件 + rename
    expect(BUILD).toContain('function atomicReplaceFile(');
    expect(BUILD).toMatch(/cpSync\(src,\s*tmp\)/);
    expect(BUILD).toMatch(/renameSync\(tmp,\s*dst\)/);
  });

  it('锁2：构建侧失败语义——指针没换就退出，线上仍是上一版', () => {
    expect(BUILD).toContain('指针文件（index.html/sw.js）未被替换 → 线上仍是上一版');
    // 发布失败必须 exit 1（不许"带着半成品继续"）
    const failBlock = BUILD.slice(BUILD.indexOf('✗ 发布失败'), BUILD.indexOf('✗ 发布失败') + 400);
    expect(failBlock).toContain('process.exit(1)');
  });

  it('锁3：只有可恢复错误才重试（不许掩盖真 bug）', async () => {
    expect(isTransientFsError({ code: 'ENOENT' })).toBe(true);
    expect(isTransientFsError({ code: 'EBUSY' })).toBe(true);
    expect(isTransientFsError({ code: 'EACCES' })).toBe(true);
    expect(isTransientFsError({ code: 'EISDIR' })).toBe(false);
    expect(isTransientFsError(new SyntaxError('boom'))).toBe(false);

    const sleep = vi.fn(async () => {});
    // 非可恢复错误：一次即止，不 sleep
    let calls = 0;
    const hard = await retryTransient(async () => { calls += 1; throw Object.assign(new Error('x'), { code: 'EISDIR' }); }, { sleep });
    expect(hard.ok).toBe(false);
    expect(calls).toBe(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('锁4：可恢复错误前两次失败、第三次成功 → 调用 3 次且拿到值', async () => {
    let n = 0;
    const sleep = vi.fn(async () => {});
    const r = await retryTransient(async () => {
      n += 1;
      if (n < 3) throw Object.assign(new Error('gap'), { code: 'ENOENT' });
      return 'index.html';
    }, { sleep, attempts: 5, delayMs: 1 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe('index.html');
    expect(n).toBe(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it('锁5：一直失败时按次数上限放弃（有界，不会挂住请求）', async () => {
    let n = 0;
    const sleep = vi.fn(async () => {});
    const r = await retryTransient(async () => { n += 1; throw Object.assign(new Error('gap'), { code: 'ENOENT' }); }, { sleep, attempts: 3, delayMs: 0 });
    expect(r.ok).toBe(false);
    expect(n).toBe(3);
    expect(INDEX_GAP_ATTEMPTS).toBeGreaterThan(1);
  });

  it('锁6：index.html 缺席时 SPA fallback 回 503 + Retry-After（不是 500 堆栈）', async () => {
    const made = (status: number, payload?: unknown) => {
      const headers: Record<string, string> = {};
      return {
        statusCode: 200, body: payload, headers,
        setHeader: (k: string, v: string) => { headers[k.toLowerCase()] = v; },
        status(c: number) { this.statusCode = c; return this; },
        json(p: unknown) { this.body = p; return this; },
        end() { return this; },
      };
    };
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3634-'));
    const missing = path.join(dir, 'index.html');
    const res1 = made(200);
    await sendIndexWithGapRetry(res1 as never, missing, { attempts: 3, delayMs: 1 });
    expect(res1.statusCode).toBe(503);
    expect(res1.headers['retry-after']).toBe('1');
    expect(JSON.stringify(res1.body)).toContain('正在更新构建产物');
    expect(JSON.stringify(res1.body)).toContain('ENOENT');

    // 半截文件（切换中间态）也算不可用 → 503，而不是把空文档发给浏览器
    const tiny = path.join(dir, 'tiny.html');
    fs.writeFileSync(tiny, '<html>');
    const res2 = made(200);
    await sendIndexWithGapRetry(res2 as never, tiny, { attempts: 2, delayMs: 1 });
    expect(res2.statusCode).toBe(503);

    // 正常文件：直接 200 + no-cache
    const ok = path.join(dir, 'ok.html');
    fs.writeFileSync(ok, `<html>${'x'.repeat(300)}</html>`);
    const res3 = made(200);
    const done = await sendIndexWithGapRetry(res3 as never, ok, { attempts: 2, delayMs: 1 });
    expect(done).toBe(true);
    expect(res3.headers['cache-control']).toBe('no-cache');
    expect(res3.statusCode).toBe(200);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁7：server.ts 真的接到这条兜底上（且不再裸 sendFile 到 index.html）', () => {
    expect(SERVER).toContain("from './server/static_gap.ts'");
    expect(SERVER).toContain('sendIndexWithGapRetry(res, path.join(distPath');
    expect(SERVER).not.toContain('return void res.sendFile(path.join(distPath, "index.html"));');
  });
});
