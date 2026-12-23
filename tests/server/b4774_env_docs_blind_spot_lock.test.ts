/**
 * B4774 —— 运维开关文档闸门的**盲区**（前缀白名单只覆盖 7 族，54 个开关静默漏过）。
 *
 * 现场：B4773 新增 `CALC_PERF_SLOW_MS` / `CALC_PERF_FILE` 后 `audit:env-docs --gate` **仍然全绿** ——
 * 因为原判据只看 `OVERPASS_/NDWI_/ELEVATION_/TERRARIUM_/DEM_/GEO_/TILE_`，
 * 而 `server/**` + `server.ts` 里还有 `YIN_PERF_*` / `ENGINE_WORKER_*` / `ERROR_LOG_*` / `HISTORY_*` 等 47 个。
 *
 * 判据：① 白名单必须覆盖"运维会去调"的族（逐族断言）；② 运行噪声必须显式列出并写理由；
 * ③ 行为反证：白名单族里**新增且未文档**的名字必须被抓到（否则闸门只是"没看见"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { OPS_PREFIXES, RUNTIME_NOISE, collectOpsEnvNames, documentedEnvNames } from '../../scripts/audit_env_docs.mjs';

const SCRIPT = 'scripts/audit_env_docs.mjs';
const run = (args: string[], env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4774 运维开关文档闸门·盲区收口', () => {
  it('① 白名单覆盖"运维会去调"的各族（逐族断言，防回退）', () => {
    for (const p of [
      'OVERPASS_', 'NDWI_', 'ELEVATION_', 'TERRARIUM_', 'DEM_', 'GEO_', 'TILE_',   // 取数（B4368）
      'ENGINE_', 'PREWARM', 'PORT_BIND_', 'SHUTDOWN_TIMEOUT_MS',                    // 引擎/端口/停机
      'YIN_PERF_', 'YIN_WORKER_', 'CALC_PERF_', 'ERROR_LOG', 'ACTIVITY_LOG_', 'CHAT_LOG_', 'HISTORY_',
      'EVENT_LOOP_', 'HEALTH_PEAK_', 'OPS_TOKEN', 'CONFIG_FILE', 'LICENSE_DATA_FILE',
      'FS_NO_CACHE', 'IMAGERY_', 'TIANDITU_', 'LLM_PREFER_',
    ]) expect(OPS_PREFIXES).toContain(p);
  });

  it('② 运行噪声必须显式列出（每一项都是"不是本项目的运维开关"）', () => {
    expect([...RUNTIME_NOISE].sort()).toEqual(['NODE_ENV', 'PORT', 'VITEST']);
    // 反证：安全类（JWT_SECRET）不在噪声里，也不在白名单族里 —— 它根本不该被本闸门管
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b4774-'));
    try {
      const f = path.join(tmp, 'a.ts');
      fs.writeFileSync(f, ['process.env.JWT_SECRET;', 'process.env.PORT;', 'process.env.CALC_PERF_FILE;'].join('\n'), 'utf8');
      const names = collectOpsEnvNames([f]);
      expect(names).toContain('CALC_PERF_FILE');
      expect(names).not.toContain('PORT');          // 运行噪声（NODE 自带）
      expect(names).not.toContain('JWT_SECRET');    // 安全类，不属运维开关族
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('③ 当前清仓：缺文档 0，且覆盖数 ≥ 90（此前只有 40）', () => {
    const r = run(['--gate']);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/缺文档 0/);
    const m = r.out.match(/源码用到 (\d+) 个/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(90);
  });

  it('③b 反证：白名单族里新增未文档名字 ⇒ 必须判红', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b4774-root-'));
    try {
      fs.mkdirSync(path.join(root, 'server'), { recursive: true });
      fs.writeFileSync(
        path.join(root, 'server', 'x.ts'),
        'const a = process.env.YIN_PERF_BRAND_NEW_KNOB;\n',
        'utf8',
      );
      fs.writeFileSync(path.join(root, '.env.example'), '# 空示例（故意不含新开关）\n', 'utf8');
      const r = run(['--gate'], { ENV_DOCS_ROOT: root });
      expect(r.code).not.toBe(0);
      expect(r.out).toContain('YIN_PERF_BRAND_NEW_KNOB');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('④ 本批新增的两个开关确实写进了 .env.example（注释形式也算）', () => {
    const doc = documentedEnvNames(fs.readFileSync('.env.example', 'utf8'));
    expect(doc.has('CALC_PERF_SLOW_MS')).toBe(true);
    expect(doc.has('CALC_PERF_FILE')).toBe(true);
    // 顺带确认"运维段"成批补进来的族也在
    for (const n of ['YIN_PERF_SLOW_MS', 'ENGINE_WORKERS', 'ERROR_LOG_KEEP_DAYS', 'HISTORY_VOLUME_CAP_MB']) {
      expect(doc.has(n)).toBe(true);
    }
  });
});
