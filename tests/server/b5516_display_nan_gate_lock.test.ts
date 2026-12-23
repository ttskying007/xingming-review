/** B5516 —— 显示层 NaN 清单闸门：只允许已分诊条目；新风险必须红 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const run = (dir: string, extra: string[] = []) =>
  execFileSync(process.execPath, ['scripts/audit_display_nan_risks.mjs', '--gate', '--dir', dir, '--json', ...extra], { encoding: 'utf8' });

describe('B5516 显示层 NaN 闸门', () => {
  it('① 仓库当前只有 1 条已豁免，--gate 通过', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_display_nan_risks.mjs', '--gate', '--json'], { encoding: 'utf8' });
    const j = JSON.parse(out);
    expect(j.gate.unsafe).toBe(0);
    expect(j.gate.safe).toBe(1);
  });
  it('② 新风险出现 → 退出 1，并打印未豁免行', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nangate-'));
    try {
      fs.mkdirSync(path.join(dir, 'src/components/visualizations'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/components/visualizations/new.tsx'),
        "const x = `${(v ?? 0) * 100}%`;\n");
      let code = 0, stdout = '';
      try { stdin: undefined; stdout = run(dir); } catch (e: any) { code = e.status; stdout = String(e.stdout ?? ''); }
      expect(code).toBe(1);
      const j = JSON.parse(stdout);
      expect(j.gate.unsafe).toBe(1);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
