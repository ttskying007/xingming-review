import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3482 — 首页 524 启动阻塞锁（台账 857）
 *
 * 用户实测：https://xm365.top/ 长时间 524 / 首页几乎打不开，控制台大量
 * `.vite/deps/*.js ... 524`、`Failed to resolve dependency: react-router-dom / recharts / @turf/turf`、
 * `ws://xm365.top:24678 Mixed Content`。
 *
 * 根因（日志实据）：
 *  1. B3039 引擎预热是**同步** compileFullReport（实测 51.150s / 预热完成 51295ms），
 *     setImmediate 只让出一次事件循环 → 预热窗口内 Node 单线程被占满，所有 HTTP 排队 → CF 100s 超时 = 524；
 *  2. optimizeDeps.include 里留着 3 个**已卸载且 src 零引用**的包 → 每次启动 Failed to resolve + 依赖重优化；
 *  3. HMR 协议写死 ws，HTTPS 页面必然 Mixed Content。
 *
 * 本锁守住三处修复，防止回退。
 */

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('B3482 启动非阻塞 / 依赖清单 / HMR 协议', () => {
  it('锁1：引擎预热必须显式 PREWARM=1 才执行（默认关闭，避免 50s 同步阻塞）', () => {
    const src = read('server.ts');
    // 开关存在
    expect(src).toContain("process.env.PREWARM === '1'");
    // 未开启时必须早退（跳过预热），且早退发生在 compileFullReport 调用之前
    const gateIdx = src.indexOf("process.env.PREWARM === '1'");
    // B3483 起预热调用改走 runFullReport（worker 池），断言两种写法任一存在
    const callIdx = Math.max(
      src.indexOf('compileFullReport("1984-12-02 10:00:00"'),
      src.indexOf('runFullReport("1984-12-02 10:00:00"'),
    );
    expect(gateIdx).toBeGreaterThan(0);
    expect(callIdx).toBeGreaterThan(gateIdx);
    expect(src.slice(gateIdx, callIdx)).toMatch(/return;/);
    // 支持错峰延迟（PREWARM_DELAY_MS）
    expect(src).toContain('PREWARM_DELAY_MS');
  });

  it('锁2：vite optimizeDeps.include 的每个条目都必须真实存在于 node_modules', () => {
    const cfg = read('vite.config.ts');
    const m = cfg.match(/include:\s*\[([\s\S]*?)\]/);
    expect(m).toBeTruthy();
    const entries = [...(m as RegExpMatchArray)[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    expect(entries.length).toBeGreaterThan(10);
    const pkgName = (spec: string) =>
      spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
    const missing = entries.filter((e) => !existsSync(resolve(root, 'node_modules', pkgName(e))));
    // 失败信息直接给出该删哪些条目（B3482 曾残留 react-router-dom / recharts / @turf/turf）
    expect(missing, `optimizeDeps.include 存在未安装依赖：${missing.join(', ')}`).toEqual([]);
    // 反向：这 3 个历史残留不得回归
    for (const gone of ['react-router-dom', 'recharts', '@turf/turf']) {
      expect(entries).not.toContain(gone);
    }
  });

  it('锁3：HMR 协议按 APP_URL 自动推断 wss（HTTPS 部署不再 Mixed Content）', () => {
    const cfg = read('vite.config.ts');
    expect(cfg).toContain("String(process.env.APP_URL || '').startsWith('https') ? 'wss' : 'ws'");
    expect(cfg).toContain("parseInt(process.env.VITE_HMR_PORT || '443', 10)");
  });
});
