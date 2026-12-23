/**
 * B5233 —— **巡检的 `na` 必须"可翻"或"写明为什么永远翻不了"**
 *
 * 触发点：summary 读 `na 9` 像"9 项坏掉"，实测**两条命令就 9 → 5**：
 *   `npm run audit:warm-engine-cache` + `npm run audit:warm-yin-cache`
 * B5140 只要求"写清为什么不会自己变好"，没要求"写清怎么让它变好"。
 *
 * 闸门盲区（本批自己踩到）：na code 有一部分来自 `scripts/lib/*.mjs`（`level:'na', code:'…'`），
 * 只扫巡检 ⇒ **漏 5 个**却照样 ✅ —— B5137「枚举器自己看不见」同族。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import {
  PATROL_NA_REGISTRY,
  validateRegistry,
  extractNaReasons,
} from '../../scripts/lib/patrol_na_registry.mjs';

const src = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const libs = fs.readdirSync('scripts/lib').filter((f) => f.endsWith('.mjs'))
  .map((f) => fs.readFileSync(path.join('scripts/lib', f), 'utf8'));

describe('B5233 巡检 na 注册表', () => {
  it('① 巡检 + lib 里出现的每个 na reason 都已登记', () => {
    const { all } = extractNaReasons(src, libs);
    const missing = all.filter((r: string) => !(r in PATROL_NA_REGISTRY));
    expect(missing, `未登记：${missing.join(', ')}`).toEqual([]);
  });

  it('② 每条都有 why，且 flip / structural 至少一个', () => {
    expect(validateRegistry()).toEqual([]);
  });

  it('③ 反证·只扫巡检会漏（证明必须扫 lib）', () => {
    const onlyPatrol = extractNaReasons(src, []);
    const withLib = extractNaReasons(src, libs);
    expect(withLib.all.length).toBeGreaterThan(onlyPatrol.all.length);
    expect(onlyPatrol.fromLib).toEqual([]);
    expect(withLib.fromLib.length).toBeGreaterThanOrEqual(2);
  });

  it('⑤ 反证·未登记的 na 必须红（闸门真会红，不是只会在真源上偶然 ✅）', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b5233-'));
    const srcFile = path.join(tmp, 'patrol.mjs');
    const libDir = path.join(tmp, 'lib');
    fs.mkdirSync(libDir);
    fs.writeFileSync(srcFile, "add('na', 'totally_unregistered_reason');" + String.fromCharCode(10), 'utf8');
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/audit_patrol_na_registry.mjs', '--gate'], {
        encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, PATROL_NA_SRC: srcFile, PATROL_NA_LIB_DIR: libDir },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
    }
    expect(code).toBe(1);
    expect(out).toContain('totally_unregistered_reason');
  });

  it('④ 可翻项必须给出**可执行**命令（含 npm run 或 node scripts/）', () => {
    for (const [k, v] of Object.entries(PATROL_NA_REGISTRY) as [string, any][]) {
      if (!v.flip) continue;
      expect(v.flip, `${k} 的 flip 不像命令`).toMatch(/npm run |node scripts\//);
    }
  });
});
