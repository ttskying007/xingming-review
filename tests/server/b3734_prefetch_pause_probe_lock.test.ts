/**
 * B3734 锁：分析期让路探针（实机 `probe_b3734_prefetch_pause.mjs` 的判据不能退化成空断言）
 *
 * 实测：分析开始后 2s 内 JS 请求 **0 个**（预热暂停），分析结束后 4s 内 **10 个**（预热恢复）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PROBE = () => fs.readFileSync(path.join(process.cwd(), 'scripts', 'probe_b3734_prefetch_pause.mjs'), 'utf8');

describe('B3734 预热暂停探针', () => {
  it('锁1：同时断言"分析期很少"与"结束后恢复"（缺一不可）', () => {
    const s = PROBE();
    expect(s).toContain('duringAnalysisJs');
    expect(s).toContain('afterAnalysisJs');
    expect(s).toContain('if (during > 6)');
    expect(s).toContain('if (after === 0)');
  });

  it('锁2：阈值不是 0（分析本身需要加载 chunk），且用窗口而非绝对值时长', () => {
    const s = PROBE();
    expect(s).not.toContain('during === 0');
    expect(s).toContain('t0 + 2000');
  });

  it('锁3：pageerror 计入失败（别只看请求数）', () => {
    expect(PROBE()).toContain('pageerrors');
  });
});
