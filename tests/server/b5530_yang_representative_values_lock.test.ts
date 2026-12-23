/** B5530 —— 阳宅每派代表标量值必须出现在导出的 HTML（防「章节在、字段没渲染」） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const run = (args: string[]) => {
  try { return { code: 0, stdout: execFileSync(process.execPath, ['scripts/audit_yang_export_coverage.mjs', ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }) }; }
  catch (e: any) { return { code: e.status, stdout: String(e.stdout ?? '') }; }
};

describe('B5530 阳宅代表值覆盖', () => {
  it('① 真实报告：6 派代表值全部出现', () => {
    const r = run(['--gate', '--json']);
    expect(r.code).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.missingValues).toEqual([]);
    expect(j.staleRepresentatives).toEqual([]);
  });
  it('③ 代表字段被删除 → staleRepresentatives 记录（不判红）', () => {
    const src = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b5524_yang_report.json', 'utf8'));
    const mingli = src.results.find((x: any) => x.school === 'mingli');
    // B5559：不能删字段（会触发 B5554 字段总量棘轮）；改成非标量使代表值 stale
    // B5589：**也不能用"对象"造非标量** —— 通用摘要会展开成 `orphan=是`，被 rawKey 判据抓成"英文键名上纸"；
    //        用空数组（渲染成「共 0 项」）同样让代表值 stale，且不引入未登记键。
    mingli.details.dayMaster = [] as any;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangstal-'));
    try {
      const p = path.join(dir, 'r.json');
      fs.writeFileSync(p, JSON.stringify(src));
      const r = run(['--report', p, '--gate', '--json']);
      expect(r.code).toBe(0);
      expect(JSON.parse(r.stdout).staleRepresentatives).toContain('mingli.dayMaster');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('② 把代表值改成页面上不存在 → exit 1 并列出', () => {
    const src = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b5524_yang_report.json', 'utf8'));
    const mingli = src.results.find((x: any) => x.school === 'mingli');
    mingli.details.dayMaster = '<ZZZ>';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangval-'));
    try {
      const p = path.join(dir, 'r.json');
      fs.writeFileSync(p, JSON.stringify(src));
      const r = run(['--report', p, '--gate', '--json']);
      expect(r.code).toBe(1);
      expect(JSON.parse(r.stdout).missingValues).toContainEqual({ school: 'mingli', key: 'dayMaster', value: '<ZZZ>' });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
