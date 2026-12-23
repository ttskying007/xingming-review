/**
 * B3750 — 服务端跑引擎时，`/api/geo/overpass-proxy` 相对路径在 Node 下无效 → OSM 整体拉取失败
 *
 * 实机证据：线上阴宅报告 `osmDegraded:true, osmDegradedDetail:"全部"`。
 * 根因：`TILE_PROXY_ENABLED = import.meta.env.VITE_TILE_PROXY_ENABLED !== 'false'`，
 *   服务端构建里 `import.meta.env` 为 undefined → 恒 true → `fetch('/api/geo/overpass-proxy')`；
 *   而 Node 的 fetch 对相对 URL 直接抛 `Failed to parse URL` → 每次尝试即刻 null → 三级重试全败。
 * 后果：3D 里只剩 DEM 推测水系，**真实河道/道路从来没进来过**（用户所说"真实元素缺失/不准"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DEM_CLIENT = () => fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'dem_client.ts'), 'utf8');

describe('B3750 OSM 代理绝对地址', () => {
  it('锁1：Node 侧必须拼**绝对** URL（回环 base + 路径）', () => {
    const s = DEM_CLIENT();
    // B3755 迁移：回环基址收口到 utils/self_url（dem_client 只保留 SELF_BASE 名字）——
    // 按**能力**断言：必须经由 selfBase() 拿到基址，且拼装仍是 base+path 绝对形式。
    expect(s).toContain('const SELF_BASE = selfBase();');
    expect(s).toContain('`${SELF_BASE}${OVERPASS_PROXY_URL}`');
    const helper = fs.readFileSync(path.join(process.cwd(), 'src', 'utils', 'self_url.ts'), 'utf8');
    expect(helper).toContain('process.env.XMSY_SELF_BASE');
    // 反证：不许在 Node 分支里直接 fetch 相对路径
    expect(s).not.toContain('? await fetch(OVERPASS_PROXY_URL');
  });

  it('锁2：server.ts 启动时注入回环 base（否则上面的拼装拿不到值）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(s).toContain('process.env.XMSY_SELF_BASE');
    expect(s).toContain('127.0.0.1:${PORT}');
  });

  it('锁3：直连兜底必须带 User-Agent（overpass-api.de 缺 UA 直接 406）', () => {
    const s = DEM_CLIENT();
    expect(s).toContain("'User-Agent': 'xingming-analysis/1.0'");
    expect(s).toContain('406');
  });

  it('锁4：浏览器侧仍走相对路径（同源、零配置，不改既有客户端行为）', () => {
    // B3755 迁移：这条判断在 utils/self_url 里（浏览器 → 返回 ''，于是 selfUrl 原样返回相对路径）
    const helper = fs.readFileSync(path.join(process.cwd(), 'src', 'utils', 'self_url.ts'), 'utf8');
    expect(helper).toContain("if (typeof window !== 'undefined') return '';");
    const s = DEM_CLIENT();
    expect(s).toContain('return SELF_BASE ? `${SELF_BASE}${OVERPASS_PROXY_URL}` : OVERPASS_PROXY_URL;');
  });
});
