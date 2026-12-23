/** B5550 —— 择日候选日行为契约：非空/月内/0-100/降序/无重复/有流派 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

const run = () => JSON.parse(execFileSync(process.execPath, ['scripts/oracle/check_zeri_selection.mjs', '--gate', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }));

describe('B5550 择日候选日契约', () => {
  it('① 固定上下文输出结构合法', () => {
    const j = run();
    expect(j.candidates).toBeGreaterThan(0);
    expect(j.violationCount).toBe(0);
    expect(j.scoreMin).toBeGreaterThanOrEqual(0);
    expect(j.scoreMax).toBeLessThanOrEqual(100);
    expect(j.methods).toBeGreaterThan(0);
  });
});
