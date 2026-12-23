/** B5544 —— 外部几何恒等式：天梁/天相、武曲/天相、红鸾/天喜 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

const run = () => {
  const stdout = execFileSync(process.execPath, ['scripts/oracle/check_ziwei_geometry.mjs', '--gate', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  return JSON.parse(stdout);
};

describe('B5544 紫微几何恒等式', () => {
  it('① 64 盘全部满足天梁/武曲/红鸾恒等式', () => {
    const j = run();
    expect(j.charts).toBe(64);
    expect(j.violationCount).toBe(0);
    expect(j.unreachableCount).toBe(0);
    expect(j.liangDeltas).toEqual([1]);
    expect(j.wuDeltas.every((d: number) => d % 2 === 0)).toBe(true);
  });
});
