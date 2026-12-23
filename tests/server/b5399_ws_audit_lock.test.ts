/**
 * B5399 —— 依赖安全新公告：ws 8.21.0 high（GHSA-37g9-w4hg-h9qr）
 *
 * `@google/genai` 传递依赖 ws；2026-12-01 preflight 的 npm audit 新增 high 1，
 * 阻断 17/17。`npm update ws --legacy-peer-deps` 升到 8.23.1（range 允许）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

function versionAtLeast(v: string, min: string): boolean {
  const a = v.split('.').map(Number);
  const b = min.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
}

describe('B5399 ws 依赖安全', () => {
  it('① 安装的 ws >= 8.23.0（修复自动 pong 内存耗尽）', () => {
    const pkg = JSON.parse(fs.readFileSync('node_modules/ws/package.json', 'utf8')) as { version: string };
    expect(versionAtLeast(pkg.version, '8.23.0')).toBe(true);
  });

  it('② package-lock 里 node_modules/ws 同步为 >= 8.23.0', () => {
    const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, { version?: string }> };
    const v = lock.packages['node_modules/ws']?.version ?? '0.0.0';
    expect(versionAtLeast(v, '8.23.0')).toBe(true);
  });
});
