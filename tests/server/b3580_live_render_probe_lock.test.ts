import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * B3580 — 线上**只读**渲染体检探针（不登录、不写库、不触发分析）
 *
 * 由来：`smoke_prod.mjs` 验的是**本机 dist**，而线上是同一产物 + CF 代理 + 真配置。
 * 部署后至少要能证明"首页正常渲染、0 console 错误、导航齐全"，且**绝不产生写入**。
 *
 * 首版两个坑（都已修，锁在此防止回退）：
 *  ① 用 `waitUntil: 'networkidle'` → 线上有持续后台请求，永远到不了 → 45s 超时；改 `domcontentloaded` + 等 `nav button`；
 *  ② 判定必须包含**生产构建特征**（不含 `@vite/client`）与 `staleBuild === false`，否则"能打开"不等于"跑的是新产物"。
 */
describe('B3580 线上只读渲染探针', () => {
  it('锁1：支持 PROBE_BASE、默认本机，且**不做写操作**（无登录/无 calculate/无 history 写）', () => {
    const s = readFileSync('scripts/probe_b3580_live_render.mjs', 'utf8');
    expect(s).toContain('process.env.PROBE_BASE');
    expect(s).toContain('http://127.0.0.1:3000');
    // 只允许 GET health / GET 首页
    expect(s).not.toMatch(/method:\s*'POST'/);
    expect(s).not.toContain('/api/calculate');
    expect(s).not.toContain('/api/auth/login');
    expect(s).not.toContain('/api/history');
  });

  it('锁2：等待策略不用 networkidle（线上永不 idle），且判定含生产特征', () => {
    const s = readFileSync('scripts/probe_b3580_live_render.mjs', 'utf8');
    expect(s).not.toContain("waitUntil: 'networkidle'");
    expect(s).toContain("waitUntil: 'domcontentloaded'");
    expect(s).toContain("hasViteClient");
    expect(s).toContain("staleBuild === false");
    expect(s).toContain('navCount >= 12');
  });
});
