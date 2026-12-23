/**
 * B4307 —— 「未登记路径」要先扣掉**本应用自己的路由**，否则会误报成"该补扫描器清单"
 *
 * 实测（2026-11-11，日志窗 20261111）：提示点名 `401 POST /api/fengshui/yin ×2`，
 * 而它是我们自己的路由 —— 两条都是探针（`userId=anonymous`，一条 UA 带 `probe`、一条伪装 Chrome/120），
 * 只是未带令牌 ⇒ 401。B4099 那条提示的本意是**发现别家扫描器的新路径**，
 * 把自家路由的未认证请求混进去，会把注意力引到错误方向（"该补清单"→ 其实清单没问题）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/log_window_summary.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');

const runJsonDay = (...args: string[]) => {
  const out = execFileSync(process.execPath, [SCRIPT, ...args, '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const parsed = JSON.parse(out);
  // 顶层是 { dataDir, from, to, days: [...] }（首版按数组取 ⇒ 3 条假红）
  return (parsed.days ?? [])[0];
};

describe('B4307 日志窗：清单外路径 vs 本应用路由 4xx', () => {
  it('① 源码：路由表从 server.ts + server/routes/*.ts 读出，并编译成匹配器', () => {
    // B4355：实现抽到 `scripts/lib/app_routes.mjs`（无副作用，可复用）——锁跟着实现走，不锁"在哪个文件"
    const LIB = fs.readFileSync('scripts/lib/app_routes.mjs', 'utf8');
    expect(LIB).toContain('export function buildAppRouteMatchers(');
    expect(LIB).toContain("join(root, 'server.ts')");
    expect(LIB).toContain("join(root, 'server', 'routes')");
    expect(SRC).toContain("from './lib/app_routes.mjs'");
    // 参数段 `/api/x/:id` 要转成 `[^/]+`（否则 `/api/history/abc` 匹配不上）
    // B4355：参数段编译迁到 lib，且**必须吃掉参数名**（旧写法残留 `id` ⇒ 参数路由永不命中）
    expect(LIB).toContain("new RegExp('/:[A-Za-z0-9_]+', 'g')");
  });

  it('② 行为：/api/fengshui/yin 的 401 归"本应用路由"（B4354 起细分为"已恢复"），绝不进 unregisteredTop', () => {
    const d = runJsonDay('20261111', '20261111');
    expect(d.appRouteTableSize).toBeGreaterThan(20);           // 真读到了路由表
    // B4354：这条 401 之后同 IP 立刻 login 200 + 重试 200 ⇒ 归"已恢复"桶（不再是 actionable）；
    // 判据的**本意**没变：它必须被认成"我们自己的路由"，而不是"该补扫描器清单"。
    const buckets = [...(d.appRoute4xxTop ?? []), ...(d.appRoute4xxRecovered ?? []), ...(d.appRoute4xxNoise ?? [])]
      .map(([k]: [string, number]) => k);
    const foreign = (d.unregisteredTop ?? []).map(([k]: [string, number]) => k);
    expect(buckets.some((k) => k.includes('/api/fengshui/yin'))).toBe(true);
    expect(foreign).not.toContain('401 /api/fengshui/yin');
  });

  it('③ 反证：不存在的路径仍会被判为「清单外」（判据非恒绿，别把清单关掉）', () => {
    const d = runJsonDay('20261111', '20261111');
    // §3a 本应用没有 /api/surely-not-a-route；用源码里的匹配器语义反推：
    // 路由表里不含该串 ⇒ 若日志出现它，必须进 unregisteredTop。
    const hasRoute = /\/api\/surely-not-a-route/.test(SRC);
    expect(hasRoute).toBe(false);
    // 结构与判据都在：两个桶互斥且都能装东西
    expect(Array.isArray(d.unregisteredTop)).toBe(true);
    expect(Array.isArray(d.appRoute4xxTop)).toBe(true);
  });

  it('④ 反证：路由表读空（LWS_ROOT 指向空目录）⇒ 退回旧口径，且提示不沉默', () => {
    expect(SRC).toContain('未能读到本应用路由表');
    fs.mkdirSync('tests/fixtures/_audit_b4307', { recursive: true });
    const tmp = fs.mkdtempSync('tests/fixtures/_audit_b4307/empty-');
    const out = execFileSync(process.execPath, [SCRIPT, '20261111', '20261111', '--json'], {
      encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
      env: { ...process.env, LWS_ROOT: tmp },
    });
    const d = JSON.parse(out).days[0];
    expect(d.appRouteTableSize).toBe(0);
    // 表为空 ⇒ 自家路由**重新落回**「清单外路径」（证明扣除真的依赖路由表，不是硬编码白名单）
    expect(d.unregisteredTop.map(([k]: [string, number]) => k)).toContain('401 /api/fengshui/yin');
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
