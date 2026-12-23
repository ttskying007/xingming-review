/**
 * B5370 —— 组件零引用闸（B5368/B5369 的固化）：
 * `src/components` 递归下每个 .tsx 的文件名，必须在 `src`/`tests`/`scripts`/根入口
 * 里至少被引用一次（自身除外）。B866/B868 曾漏掉默认导出组件，这里用文件名一次扫全。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const SCOPES = ['src', 'tests', 'scripts', 'server', 'server.ts', 'vite.config.ts'];

function componentFiles(dir = 'src/components'): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...componentFiles(rel));
    else if (e.name.endsWith('.tsx')) out.push(rel);
  }
  return out;
}

describe('B5370 组件零引用闸', () => {
  it('扫描范围覆盖 server 目录与根入口（B5372 教训）', () => {
    expect(SCOPES).toEqual(expect.arrayContaining(['src', 'tests', 'scripts', 'server', 'server.ts', 'vite.config.ts']));
  });

  it('每个 src/components 的 .tsx 都至少有一个外部引用（自身除外）', () => {
    const files = componentFiles();
    expect(files.length).toBeGreaterThan(100);
    const names = files.map((f) => path.basename(f, '.tsx'));
    const args = ['grep', '-n', '-F'];
    for (const n of names) args.push('-e', n);
    args.push('--', ...SCOPES);
    const raw = execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const lines = raw.split(String.fromCharCode(10)).filter(Boolean).map((l) => {
      const clean = l.replace(String.fromCharCode(13), '');
      const i = clean.indexOf(':');
      const j = clean.indexOf(':', i + 1);
      return { file: clean.slice(0, i), text: clean.slice(j + 1) };
    });
    const dormant = files.filter((f) => {
      const n = path.basename(f, '.tsx');
      return !lines.some((l) => l.file !== f && l.text.includes(n));
    });
    expect(dormant, `零引用组件：${dormant.join(', ')}`).toEqual([]);
  }, 60_000);
});
