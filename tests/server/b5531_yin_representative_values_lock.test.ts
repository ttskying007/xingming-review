/** B5531 —— 阴宅字段闸加「代表值」层：键出现 ≠ 值上纸 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const run = (args: string[]) => {
  try { return { code: 0, stdout: execFileSync(process.execPath, ['scripts/audit_yin_export_key_coverage.mjs', ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }) }; }
  catch (e: any) { return { code: e.status, stdout: String(e.stdout ?? '') }; }
};

describe('B5531 阴宅代表值覆盖', () => {
  it('① 真实报告：6 个代表值全部出现', () => {
    const r = run(['--gate', '--json']);
    expect(r.code).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.missingValues).toEqual([]);
    expect(j.staleRepresentatives).toEqual([]);
  });
  it('③ 代表字段被删除 → staleRepresentatives 记录（不判红）', () => {
    const src = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
    delete src.report.results[0].details.wangXiang;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yinstall-'));
    try {
      const p = path.join(dir, 'r.json');
      fs.writeFileSync(p, JSON.stringify(src));
      const r = run(['--report', p, '--gate', '--json']);
      expect(r.code).toBe(0);
      expect(JSON.parse(r.stdout).staleRepresentatives).toContain('wangXiang.type');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('② 代表值改到页面上不存在 → exit 1', () => {
    const src = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
    src.report.results[0].details.wangXiang.type = '<ZZZ>';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yinval-'));
    try {
      const p = path.join(dir, 'r.json');
      fs.writeFileSync(p, JSON.stringify(src));
      const r = run(['--report', p, '--gate', '--json']);
      expect(r.code).toBe(1);
      expect(JSON.parse(r.stdout).missingValues).toContainEqual({ label: 'wangXiang.type', value: '<ZZZ>' });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
