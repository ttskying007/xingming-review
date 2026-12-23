/**
 * B5375 —— utils / server 整文件死代码闸（B5369/B5372 的同类覆盖）：
 * `src/utils` 与 `server` 下每个 .ts 的 basename 至少被外部引用一次（自身除外）。
 * 范围含 `server` 目录与根 `server.ts`（B5372 的教训）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const SCOPES = ['src', 'tests', 'scripts', 'server', 'server.ts', 'vite.config.ts'];
/** 纯测试文件（src 下的 .test.ts）由 vitest 直接执行，不算"模块零引用" */
const TEST_FILE = /\.test\.tsx?$/;

function filesIn(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...filesIn(rel));
    else if (e.name.endsWith('.ts') && !TEST_FILE.test(e.name)) out.push(rel);
  }
  return out;
}

describe('B5375 utils/server 文件级零引用闸', () => {
  it('src/utils + server 下没有整文件从未被 import 的模块', () => {
    const files = [...filesIn('src/utils'), ...filesIn('server')];
    expect(files.length).toBeGreaterThan(40);
    const names = files.map((f) => path.basename(f, '.ts'));
    const patFile = path.join(os.tmpdir(), `b5375_patterns_${process.pid}.txt`);
    fs.writeFileSync(patFile, names.join('\n'));
    let hits = '';
    try {
      hits = execFileSync('git', ['grep', '-l', '-F', '-f', patFile, '--', ...SCOPES], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    } catch {
      hits = '';
    } finally {
      fs.rmSync(patFile, { force: true });
    }
    const hitFiles = hits.split(/\r?\n/).filter(Boolean);
    const hitTexts = hitFiles.map((h) => [h, fs.readFileSync(h, 'utf8')] as const);
    const dead = files.filter((f) => {
      const n = path.basename(f, '.ts');
      return !hitTexts.some(([h, c]) => h !== f && c.includes(n));
    });
    expect(dead, `整文件零引用：${dead.join(', ')}`).toEqual([]);
  }, 60_000);
});
