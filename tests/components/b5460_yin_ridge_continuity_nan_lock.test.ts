/**
 * B5460 —— 山脊连续性 NaN 未被 `!= null` 拦住（主脉行 + 分支徽标）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5460 山脊连续性', () => {
  it('① 两处均用 isFinite，且不再有 != null 单独守卫', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Number.isFinite(Number(mainVein.ridgeContinuity))');
    expect(src).toContain('Number.isFinite(Number(v.ridgeContinuity))');
    expect(src).not.toContain('{v.ridgeContinuity != null && (');
    expect(src).not.toContain('{mainVein.ridgeContinuity != null &&');
  });
});
