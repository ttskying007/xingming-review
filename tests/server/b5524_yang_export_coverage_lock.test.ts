/** B5524 —— 阳宅导出覆盖闸：真实报告 SSR，NaN/缺派即红 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const run = (args: string[]) => {
  try { return { code: 0, stdout: execFileSync(process.execPath, ['scripts/audit_yang_export_coverage.mjs', ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }) }; }
  catch (e: any) { return { code: e.status, stdout: String(e.stdout ?? '') }; }
};

describe('B5524 阳宅导出覆盖', () => {
  it('① 真实报告 23 派全部出现，无占位/rawBool/NaN', async () => {
    const r = run(['--gate', '--json']);
    expect(r.code).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.schools).toBe(23);
    expect(j.missingSchools).toEqual([]);
    expect(j.emptyDetailSchools).toEqual([]);
    expect(j.rawBool).toBe(0);
    expect(j.nanLike).toBe(0);
    // B5535/B5589b：字段清单快照（23 派 / 158 字段 / 60 具名 / 98 通用）
    // B5589b：named 口径剔除 FS_KEY_LABEL/FS_VALUE_LABEL 文本后，旧的 90 里有 30 个是"只有标签"
    expect(j.keyInventory.length).toBe(23);
    const totals = j.keyInventory.reduce((a: any, x: any) => ({ f: a.f + x.fields, n: a.n + x.named, g: a.g + x.generic }), { f: 0, n: 0, g: 0 });
    expect(totals).toEqual({ f: 158, n: 53, g: 105 });
    // B5554：字段总量棘轮（与脚本基线一致）
    expect(j.keyTotals).toEqual({ fields: 158, named: 53, generic: 105 });
    expect(j.inventoryDrift).toBe(false);
    // B5525：真实报告里的 gender=male / method=parallel-average 必须中文化
    const html = (await import('../../src/utils/report_section_content')).buildFengshuiSectionBlocks({
      type: 'yang', data: JSON.parse(fs.readFileSync('docs/evidence/_tmp_b5524_yang_report.json', 'utf8')) as any,
    }).map((b) => b.bodyHtml ?? '').join(String.fromCharCode(10));
    expect(html).toContain('两派均值');
  });
  it('②b 新增字段未同步裁定 → 字段棘轮红', () => {
    const src = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b5524_yang_report.json', 'utf8'));
    src.results[0].details.brandNewKey = 1;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangkey-'));
    try {
      const p = path.join(dir, 'r.json');
      fs.writeFileSync(p, JSON.stringify(src));
      const r = run(['--report', p, '--gate', '--json']);
      expect(r.code).toBe(1);
      expect(JSON.parse(r.stdout).inventoryDrift).toBe(true);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('② 注入 NaN → exit 1', () => {
    const src = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b5524_yang_report.json', 'utf8'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangcov-'));
    try {
      src.results[0].details.notes = 'NaN 测试';
      const p = path.join(dir, 'r.json');
      fs.writeFileSync(p, JSON.stringify(src));
      const r = run(['--report', p, '--gate', '--json']);
      expect(r.code).toBe(1);
      expect(JSON.parse(r.stdout).nanLike).toBeGreaterThan(0);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('③ 报告缺失 → exit 2', () => {
    expect(run(['--report', 'no/such.json']).code).toBe(2);
  });
});
