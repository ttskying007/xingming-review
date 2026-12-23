/**
 * B3455：测试/类型依赖必须显式声明（防「靠传递提升」再次崩塌）
 *
 * 事故链：
 *  - B3426 升 tiptap 后 `tsc` 报 TS7016 —— devDeps 从未声明 `@types/react`，一直靠传递依赖恰好提升；
 *  - B3455 全量 components+utils 回归出现 **21 个 suite 加载失败**：`Cannot find module '@testing-library/dom'`
 *    —— 它同样是 `@testing-library/react` 的 **peerDependency**（^10.0.0），从未在 devDeps 声明，
 *    依赖树一变（npm install 重排）即消失。
 *
 * 规则：测试/类型强依赖必须写进 devDependencies，不能依赖 hoisting 的偶然结果。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
const dev = pkg.devDependencies ?? {};

describe('B3455 显式依赖声明', () => {
  it('锁1：@testing-library/dom 已在 devDependencies（^10）', () => {
    expect(dev['@testing-library/dom']).toBeDefined();
    expect(String(dev['@testing-library/dom']).replace(/[\^~]/g, '').split('.')[0]).toBe('10');
  });

  it('锁2：@types/react 与 @types/react-dom 已显式声明', () => {
    expect(dev['@types/react']).toBeDefined();
    expect(dev['@types/react-dom']).toBeDefined();
  });

  it('锁3：@testing-library/react 的 peer 均已出现在 devDeps（防再漏）', () => {
    const peer = JSON.parse(readFileSync(join(ROOT, 'node_modules/@testing-library/react/package.json'), 'utf-8')).peerDependencies ?? {};
    const missing = Object.keys(peer).filter((k) => k !== 'react' && k !== 'react-dom' && !(k in dev) && !(k in (pkg.dependencies ?? {})));
    expect(missing).toEqual([]);
  });
});
