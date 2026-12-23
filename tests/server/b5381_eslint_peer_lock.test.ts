/**
 * B5381 —— `eslint-plugin-react-hooks@5.2.0` 的 peer 只到 eslint 9，项目用 eslint 10：
 * `npm ls` 显示 invalid；升级到 7.1.1（peer 已含 ^10.0.0）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5381 eslint peer 兼容', () => {
  it('① package.json 不再钉 5.x，node_modules 的 peer 覆盖 eslint 10', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { devDependencies: Record<string, string> };
    expect(pkg.devDependencies['eslint-plugin-react-hooks']).toMatch(/\^7\./);
    const plugin = JSON.parse(fs.readFileSync('node_modules/eslint-plugin-react-hooks/package.json', 'utf8')) as { peerDependencies?: Record<string, string> };
    expect(plugin.peerDependencies?.eslint ?? '').toContain('^10.0.0');
  });
});
