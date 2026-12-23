/**
 * B4014 — 「产物图」锁的**取样对象必须确定**（不许裸 `files.find(prefix)`）
 *
 * 背景（B4013b 实证）：`dist/assets` 会因 B3841 保留策略留下**同名旧 chunk**（实测 3 份）。
 * 多处锁用 `readdirSync(assets).find(f => f.startsWith(prefix))` —— 取**目录顺序第一份**，
 * 很可能是旧版本 ⇒ **锁的结果取决于文件系统的偶然顺序**（`b3005` 因此假红：旧 chunk 里还留着静态 import）。
 *
 * 本锁：扫 `tests/**`，禁止「对 assets 目录的 readdirSync 结果直接 `.find(prefix)`」这种写法。
 * 允许的替代：
 *  - `tests/fixtures/dist_chunk.ts` 的 `latestChunk/requireLatestChunk`（按 mtime）；
 *  - 或就地按 `mtimeMs` 排序再取（b3005/b3006 的内联写法）；
 *  - 或 `b3729` 那种「按 index.html mtime 过滤本代产物」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const testFiles = walk(path.join(ROOT, 'tests'));
/** 裸取样形态：readdirSync(...) 之后紧跟 .find( 或 `files.find((f) => f.startsWith(` */
const BARE = /files\s*\.\s*find\(\s*\(?\s*f\s*\)?\s*=>\s*f\s*\.\s*startsWith\(/;
const HAS_MTIME = /mtimeMs/;
const USES_HELPER = /dist_chunk/;

const offenders: string[] = [];
for (const f of testFiles) {
  const s = fs.readFileSync(f, 'utf8');
  if (!s.includes('readdirSync')) continue;
  if (!/dist|assets/.test(s)) continue;
  if (HAS_MTIME.test(s) || USES_HELPER.test(s)) continue; // 已按 mtime 取最新 / 用助手
  if (BARE.test(s)) offenders.push(path.relative(ROOT, f));
}

describe('B4014 产物取样确定性', () => {
  it('锁1：没有“裸 files.find(prefix)”取样（否则锁结果取决于目录顺序）', () => {
    expect(offenders).toEqual([]);
  });

  it('锁2：助手按 mtime 取最新（判据单一真源）', () => {
    const helper = fs.readFileSync(path.join(ROOT, 'tests/fixtures/dist_chunk.ts'), 'utf8');
    expect(helper).toContain('export function latestChunk(prefix: string): string | undefined');
    expect(helper).toContain('mtimeMs');
    expect(helper).toContain('.sort((a, b) => b.t - a.t)');
  });

  it('锁3（反证）：已知的同族锁都在用 mtime 或助手', () => {
    for (const rel of [
      'tests/engine/b2969_eager_graph_lock.test.ts',
      'tests/engine/b2970_eager_static_chain_lock.test.ts',
      'tests/engine/b3002_dem_cache_admin_lock.test.ts',
      'tests/engine/b3003_ganzhi_light_lock.test.ts',
      'tests/engine/b3005_cross_panel_event_chain_lock.test.ts',
      'tests/engine/b3006_report_sections_split_lock.test.ts',
      'tests/engine/b3729_utils_chunk_no_eager_regression_lock.test.ts',
    ]) {
      const s = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      expect(HAS_MTIME.test(s) || USES_HELPER.test(s), `${rel} 仍可能读到旧 chunk`).toBe(true);
    }
  });
});
