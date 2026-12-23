/** B5518 —— 豁免失效（stale）在仓库根必须红，避免豁免变假账 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

describe('B5518 豁免失效', () => {
  it('① 仓库根：stale 0，--gate 通过', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_display_nan_risks.mjs', '--gate', '--json'], { encoding: 'utf8' });
    const j = JSON.parse(out);
    expect(j.gate.stale).toBe(0);
  });
  it('② 模拟仓库根：豁免不命中 → exit 1，stale 1', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nanstale-'));
    try {
      fs.writeFileSync(path.join(dir, 'package.json'), '{}');
      let code = 0, stdout = '';
      try {
        stdout = execFileSync(process.execPath, ['scripts/audit_display_nan_risks.mjs', '--gate', '--dir', dir, '--json'], { encoding: 'utf8' });
      } catch (e: any) { code = e.status; stdout = String(e.stdout ?? ''); }
      expect(code).toBe(1);
      expect(JSON.parse(stdout).gate.stale).toBe(1);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
