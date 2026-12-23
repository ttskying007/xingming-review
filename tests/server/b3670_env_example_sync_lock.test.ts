/**
 * B3670 锁：`.env.example` 必须与代码里**实际读取**的环境变量同步（至少覆盖本轮新增）
 *
 * 由来：今晚新增了 8 个环境变量（高程预算/冷却/半开/日额度、Overpass 预算、历史库写入豁免、geo keys 覆盖），
 * 但 `.env.example` 还是 8-22 的版本 —— 运维无从发现这些旋钮（也不知道"不配也有默认值"）。
 * 本锁取一份**白名单**（本轮新增 + 关键既有），要求 `.env.example` 里都能找到名字，
 * 并做反证：代码里确实在读它们（避免"文档写了、代码没读"的空文档）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENV_EXAMPLE = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** 本轮新增/关键变量 → 在哪个文件里被读取 */
const VARS: Record<string, string> = {
  ELEVATION_PRIMARY_TIMEOUT_MS: 'server/routes/tile_proxy.ts',
  ELEVATION_FALLBACK_BUDGET_MS: 'server/routes/tile_proxy.ts',
  ELEVATION_429_COOLDOWN_MS: 'server/routes/tile_proxy.ts',
  ELEVATION_HALFOPEN_PROBE_MS: 'server/routes/tile_proxy.ts',
  ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS: 'server/routes/tile_proxy.ts',
  GEO_CELL_BUDGET_MS: 'server/routes/geo_proxy.ts',
  HISTORY_IGNORE_USERS: 'server/routes/history.ts',
  HISTORY_IGNORE_DEVICE_PREFIXES: 'server/routes/history.ts',
  GEO_KEYS_FILE: 'server/routes/tile_proxy.ts',
};

describe('B3670 .env.example 与代码同步', () => {
  it('锁1：每个变量都在 .env.example 里出现（可被运维发现）', () => {
    const missing = Object.keys(VARS).filter((k) => !ENV_EXAMPLE.includes(k));
    expect(missing, `.env.example 缺少：${missing.join(', ')}`).toEqual([]);
  });

  it('锁2（反证）：每个变量在代码里**真的被读取**（不许写空文档）', () => {
    for (const [name, file] of Object.entries(VARS)) {
      const src = read(file);
      expect(src, `${file} 里没有读取 ${name}`).toContain(name);
    }
  });

  it('锁3：本轮新增的预算/冷却都给了默认值说明（不是空占位）', () => {
    // B3683 起"日额度"不再是固定 6h，而是对着 UTC 重置点（上限 12h）
    for (const needle of ['默认 4000ms', '默认 6000ms', '默认 60000ms', '默认 15000ms', '默认 20000ms', 'ELEVATION_DAILY_RESET_UTC_HOUR']) {
      expect(ENV_EXAMPLE, `.env.example 缺少默认值说明「${needle}」`).toContain(needle);
    }
  });
});
