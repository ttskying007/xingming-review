/**
 * B3458：所有实机探针必须支持 `PROBE_BASE`（默认 :3000，可指向 dist :3140）
 *
 * 由来：B3457 发现用户关掉 dev(:3000) 后，多个探针因 BASE 写死无法对 dist 产物复验；
 * 而 `scripts/probe_*.mjs` 曾有 7 个写死 `http://127.0.0.1:3000`。
 *
 * 规则：每个 probe 的 BASE 必须是 `process.env.PROBE_BASE || 'http://127.0.0.1:3000'`，
 * 不得出现「只有硬编码、无回退」的写法。
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const SCRIPTS = join(ROOT, 'scripts');

describe('B3458 探针端口可配置', () => {
  it('锁1：全部 probe_*.mjs 都支持 PROBE_BASE 回退', () => {
    const files = readdirSync(SCRIPTS).filter((f) => f.startsWith('probe_') && f.endsWith('.mjs'));
    expect(files.length).toBeGreaterThan(20);
    const offenders = files.filter((f) => {
      const s = readFileSync(join(SCRIPTS, f), 'utf-8');
      const usesBase = /const BASE\s*=/.test(s);
      if (!usesBase) return false; // 不是基于 HTTP BASE 的探针（如纯文件处理）不算违规
      return !s.includes('PROBE_BASE');
    });
    expect(offenders).toEqual([]);
  });

  it('锁2：不存在「只有硬编码 3000、无 env 回退」的 BASE 定义', () => {
    const files = readdirSync(SCRIPTS).filter((f) => f.startsWith('probe_') && f.endsWith('.mjs'));
    const bad = [];
    for (const f of files) {
      const s = readFileSync(join(SCRIPTS, f), 'utf-8');
      const m = s.match(/const BASE\s*=\s*([^;\n]+);/);
      if (m && !m[1].includes('PROBE_BASE')) bad.push({ f, expr: m[1].trim() });
    }
    expect(bad).toEqual([]);
  });
});
