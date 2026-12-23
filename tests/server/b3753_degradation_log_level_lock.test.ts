/**
 * B3753 — **降级不是故障，级别不能是 `console.error`**
 *
 * 实测：`installConsoleErrorCapture()` 把每条 `console.error` 都落进
 * `server/data/server_errors-YYYY-MM-DD.jsonl`，而 `verify:prod` 判据之一是
 * 「近 10 分钟无真实错误」。于是**任何一次正常的降级**（OSM 拿不到、条文 token 生产失败、
 * 穴情补全失败）都会把发布门禁打红 —— 降级一旦变成判据，真故障就被淹了。
 *
 * 本锁同时管两件事：
 *  ① 阴宅引擎里"降级不阻塞"的 catch 一律不许用 `console.error`；
 *  ② 这些降级必须留下**可统计的**打点（`recordAndFlush`），不是凭空消失。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const YIN_INDEX = path.join(ROOT, 'src', 'engine', 'fengshui', 'yin', 'index.ts');

describe('B3753 降级日志级别', () => {
  it('锁1：阴宅引擎里"降级/不阻塞"的日志不许用 console.error', () => {
    const lines = fs.readFileSync(YIN_INDEX, 'utf8').split('\n');
    const offenders = lines
      .map((l, i) => ({ l, n: i + 1 }))
      .filter(({ l }) => /console\.error\(/.test(l) && /降级|不阻塞|跳过|兜底/.test(l));
    expect(offenders.map((o) => `${o.n}: ${o.l.trim()}`)).toEqual([]);
  });

  it('锁2：每一处降级都要有 recordAndFlush 打点（否则降级变成静默）', () => {
    const s = fs.readFileSync(YIN_INDEX, 'utf8');
    // OSM + 五类 token + 穴情 = 7 处
    const expected = ['yin-osm', 'yin-token', 'yin-xueqing'];
    for (const domain of expected) expect(s).toContain(`recordAndFlush('${domain}'`);
    const tokenCount = (s.match(/recordAndFlush\('yin-token'/g) ?? []).length;
    expect(tokenCount).toBeGreaterThanOrEqual(5);
  });

  it('锁3（机制锁）：console.error 会被收进错误日志，console.warn 不会被收', () => {
    const src = fs.readFileSync(path.join(ROOT, 'server', 'error_log.ts'), 'utf8');
    // 捕获只挂 console.error，不得挂 console.warn（否则本批修复会被机制悄悄推翻）
    expect(src).toMatch(/console\.error\s*=\s*\(/);
    expect(src).not.toMatch(/console\.warn\s*=\s*\(/);
  });

  it('锁4：cwd 隔离下 capture 后 warn 不产生错误行、error 产生', async () => {
    const tmp = path.join(ROOT, 'docs', 'evidence', `_tmp_b3753_errlog_${process.pid}.jsonl`);
    const prev = process.env.ERROR_LOG_FILE;
    process.env.ERROR_LOG_FILE = tmp;
    try {
      const mod = await import('../../server/error_log.ts');
      const origErr = console.error.bind(console);
      const origWarn = console.warn.bind(console);
      try {
        console.error = () => {}; console.warn = () => {}; // 静音，但保留 capture 链
        mod.installConsoleErrorCapture();
        console.warn('[degraded] 这是降级，不该落盘');
        const afterWarn = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : '';
        console.error('[real] 这是故障，应该落盘');
        const afterErr = fs.readFileSync(tmp, 'utf8');
        expect(afterWarn.trim()).toBe('');
        expect(afterErr).toContain('这是故障');
      } finally {
        console.error = origErr;
        console.warn = origWarn;
      }
    } finally {
      if (prev === undefined) delete process.env.ERROR_LOG_FILE; else process.env.ERROR_LOG_FILE = prev;
      try { fs.unlinkSync(tmp); } catch { /* 不存在即忽略 */ }
    }
  });
});
