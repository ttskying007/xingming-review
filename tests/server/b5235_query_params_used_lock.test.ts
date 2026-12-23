/**
 * B5235 —— **查询参数"读了却没用"的静态闸门**（B5004/B5234 同族：参数被接受但没被满足）
 *
 * 负结论（本批实测）：仓库 **0 处**死查询参数（75 个 server 侧 .ts）—— 这是"负结论也要上锁"，
 * 否则下一个 PR 加参数时没人再查。
 *
 * 本批自己踩的两个坑（都写进反证）：
 *  ① 正则 `'\b'` 被 heredoc 吃成退格符 ⇒ 全仓"48 处死参数"全是假红；
 *  ② `QUERY_PARAMS_ROOT` 指到 fixtures 时仍按 `server/routes` 结构找 ⇒ **扫描 0 文件却 ✅**。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SRC = fs.readFileSync('scripts/audit_query_params_used.mjs', 'utf8');
const run = (env: Record<string, string>) => {
  let code = 0;
  let out = '';
  try {
    out = execFileSync(process.execPath, ['scripts/audit_query_params_used.mjs', '--gate'], {
      encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env },
    });
  } catch (e) {
    code = (e as { status?: number }).status ?? 1;
    out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
  }
  return { code, out };
};

describe('B5235 查询参数读了就要用', () => {
  it('① 真仓：0 处死参数（负结论）', () => {
    const { code, out } = run({});
    expect(code).toBe(0);
    expect(out).toContain('无"读了不用"');
    expect(out).toMatch(/扫描 \d+ 个文件/);
  });

  it('② 反证：fixtures 里的死参数必须被抓（并且是 exit 1）', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b5235-'));
    fs.writeFileSync(path.join(tmp, 'bad.ts'), [
      'export function b(req: any) {',
      '  const radiusKm = Number(req.query.radiusKm) || 2;',
      "  const bbox = String(req.query.bbox || '');",
      "  return bbox.split(',');",
      '}',
    ].join(String.fromCharCode(10)));
    const { code, out } = run({ QUERY_PARAMS_MIN_FILES: '1', QUERY_PARAMS_ROOT: tmp });
    expect(code).toBe(1);
    expect(out).toContain('radiusKm');
    expect(out).not.toContain('bbox'); // bbox 被用了，不该报
  });

  it('③ 反证：扫描面过小时必须红（零文件扫描的绿等于没扫）', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b5235-empty-'));
    const { code, out } = run({ QUERY_PARAMS_MIN_FILES: '5', QUERY_PARAMS_ROOT: tmp });
    expect(code).toBe(1);
    expect(out).toContain('只扫到 0 个');
  });

  it('④ 实现细节：标识符边界必须用后行断言（不是字符串转义出来的 \b）', () => {
    expect(SRC).toContain('[A-Za-z0-9_$]');
    expect(SRC).not.toContain("'\\b'");
  });
});
