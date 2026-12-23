/** B5521 —— 阴宅导出字段覆盖闸门：未登记的「不导出」键必须红 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const run = (args: string[]) => {
  try {
    const stdout = execFileSync(process.execPath, ['scripts/audit_yin_export_key_coverage.mjs', ...args], { encoding: 'utf8' });
    return { code: 0, stdout };
  } catch (e: any) {
    return { code: e.status, stdout: String(e.stdout ?? '') };
  }
};

describe('B5521 阴宅导出字段覆盖', () => {
  it('① 真实报告：6 个未出现键全部已登记，--gate 通过', () => {
    const r = run(['--gate', '--json']);
    expect(r.code).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.missing).toBe(6);
    expect(j.unregistered).toEqual([]);
  });
  it('② 新增未登记键 → exit 1', () => {
    const src = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yincover-'));
    try {
      src.report.results[0].details.brandNewField = 1;
      const p = path.join(dir, 'r.json');
      fs.writeFileSync(p, JSON.stringify(src));
      const r = run(['--report', p, '--gate', '--json']);
      expect(r.code).toBe(1);
      expect(JSON.parse(r.stdout).unregistered).toContain('brandNewField');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('③ 报告缺失 → exit 2', () => {
    expect(run(['--report', 'no/such.json']).code).toBe(2);
  });
});
