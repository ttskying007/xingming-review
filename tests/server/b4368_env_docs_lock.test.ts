/**
 * B4368 —— **运维开关必须在 `.env.example` 出现**（否则"能调什么"只活在 commit 历史里）
 *
 * 本批实测：B4173/B4325/B4350/B4356/B4358/B4359 加的 8 个开关
 * （`OVERPASS_MAX_RPS`/`OVERPASS_PROXY_TIMEOUT_MS`/`OVERPASS_FAIL_CACHE_MS`/`OVERPASS_FAIL_PROBE_MS`/
 *  `OVERPASS_CHANNEL_COOLDOWN_MS`/`OVERPASS_MIRRORS`/`NDWI_FAIL_THRESHOLD`/`NDWI_FAIL_COOLDOWN_MS`）
 * **一个都没写进 `.env.example`**；闸门第一跑还额外揪出 14 个更早的 DEM/GEO/TERRARIUM 开关。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { collectOpsEnvNames, documentedEnvNames, OPS_PREFIXES } from '../../scripts/audit_env_docs.mjs';

const SCRIPT = 'scripts/audit_env_docs.mjs';
const ENV_TEXT = fs.readFileSync('.env.example', 'utf8');
const CY_HYGIENE = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');

const run = (args: string[], env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4368 运维开关文档闸门', () => {
  it('① 当前清仓：运维开关族"缺文档 0"（gate 绿）', () => {
    const r = run(['--gate']);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/缺文档 0/);
  });

  it('② 本批 8 个开关都在 .env.example 里（含注释形式 `# X=`）', () => {
    const doc = documentedEnvNames(ENV_TEXT);
    for (const n of [
      'OVERPASS_MAX_RPS', 'OVERPASS_PROXY_TIMEOUT_MS', 'OVERPASS_FAIL_CACHE_MS', 'OVERPASS_FAIL_PROBE_MS',
      'OVERPASS_CHANNEL_COOLDOWN_MS', 'OVERPASS_MIRRORS', 'NDWI_FAIL_THRESHOLD', 'NDWI_FAIL_COOLDOWN_MS',
    ]) expect(doc.has(n)).toBe(true);
  });

  it('③ 判据只扫运维开关族（不把内部常量拖进来）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4368-'));
    try {
      const f = path.join(dir, 'a.ts');
      fs.writeFileSync(f, [
        'const a = process.env.OVERPASS_MAX_RPS;',
        'const b = process.env.NDWI_FAIL_THRESHOLD;',
        'const c = process.env.JWT_SECRET;',        // 安全类，不属"运维开关族"
        'const d = process.env.SOMETHING_ELSE;',
      ].join('\n'), 'utf8');
      const names = collectOpsEnvNames([f]);
      expect(names).toContain('OVERPASS_MAX_RPS');
      expect(names).toContain('NDWI_FAIL_THRESHOLD');
      expect(names).not.toContain('JWT_SECRET');
      expect(names).not.toContain('SOMETHING_ELSE');
      expect(OPS_PREFIXES).toContain('OVERPASS_');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('④ **反证**：源码里出现一个未文档化的运维开关 ⇒ exit 1 并点名（闸门不恒绿）', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b4368b-'));
    try {
      fs.mkdirSync(path.join(root, 'server'), { recursive: true });
      fs.writeFileSync(path.join(root, 'server.ts'), 'export const x = process.env.OVERPASS_BRAND_NEW_KNOB;\n', 'utf8');
      fs.writeFileSync(path.join(root, '.env.example'), '# OVERPASS_OK=1\n', 'utf8');
      const r = run(['--gate'], { ENV_DOCS_ROOT: root });
      expect(r.code).toBe(1);
      expect(r.out).toContain('OVERPASS_BRAND_NEW_KNOB');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('⑤ 已接进 preflight 代码卫生（第 12 条）', () => {
    expect(CY_HYGIENE).toContain('audit_env_docs.mjs');
    expect(CY_HYGIENE).toContain('B4368');
  });
});
