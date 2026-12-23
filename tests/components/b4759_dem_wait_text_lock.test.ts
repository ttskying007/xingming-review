/**
 * B4759 —— DEM 等待文案三档（<5s / 5–15s / ≥15s），秒数与 elapsed 一致。
 */
import { describe, it, expect } from 'vitest';
import { describeDemWait } from '../../src/components/panels/yin/yin_progress_text';

describe('B4759 DEM 等待文案', () => {
  it('① <5s：普通说明，不标慢', () => {
    const t = describeDemWait(1200);
    expect(t.slow).toBe(false);
    expect(t.seconds).toBe(1);
    expect(t.message).toContain('正在获取高精度地形数据');
  });

  it('② 5–15s：报秒数并标慢', () => {
    const t = describeDemWait(9_400);
    expect(t.slow).toBe(true);
    expect(t.seconds).toBe(9);
    expect(t.message).toContain('已等 9s');
    expect(t.message).toContain('上游较慢');
  });

  it('③ ≥15s：预告"超时会换备用高程源，分析仍会完成"', () => {
    const t = describeDemWait(24_500);
    expect(t.slow).toBe(true);
    expect(t.seconds).toBe(24);
    expect(t.message).toContain('已等 24s');
    expect(t.message).toContain('备用高程源');
    expect(t.message).toContain('分析仍会完成');
  });

  it('④ 边界与脏值：5000 进慢档、0/负数/NaN 归零', () => {
    expect(describeDemWait(5_000).slow).toBe(true);
    expect(describeDemWait(4_999).slow).toBe(false);
    for (const bad of [0, -1, NaN, Infinity]) {
      const t = describeDemWait(bad as number);
      expect(t.seconds).toBe(0);
      expect(t.slow).toBe(false);
    }
  });

  it('⑤ 接线：runPass 里 DEM 阶段起 ticker，且在 finally 清理', () => {
    const s = require('node:fs').readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');
    expect(s).toContain('describeDemWait(Date.now() - __tDem)');
    expect(s).toContain('clearInterval(__demTicker)');
  });
});
