import { describe, it, expect } from 'vitest';
import { runCalibration } from '../../src/engine/cross_system/event_calibration';
import type { FullXMSYReport } from '../../src/engine/types';

describe('事件回测校准集成（多体系）', () => {
  it('无 knownEvents 时返回默认因子 1.0 与说明', () => {
    const out = runCalibration({} as FullXMSYReport, []);
    expect(out.bazi.calibrationFactor).toBe(1.0);
    expect(out.factors.bazi).toBe(1.0);
    expect(out.factors.ziwei).toBe(1.0);
    expect(out.note).toContain('八字');
  });

  it('有八字 + scoring + 事件时运行实际校准', () => {
    const fake = {
      baziChart: {
        year: { ganzhi: '甲子' }, month: { ganzhi: '丙寅' },
        day: { gan: '甲', zhi: '子' }, hour: { ganzhi: '壬申' },
      },
      baziScoring: { dayunDetails: [] },
    } as unknown as FullXMSYReport;
    const events = [{ year: 2005, description: '结婚成家' }, { year: 2010, description: '添丁得子' }];
    const out = runCalibration(fake, events);
    // 无 dayunDetails 时引擎应降级不抛
    expect(out.bazi.calibrationFactor).toBeGreaterThanOrEqual(0.8);
    expect(out.bazi.calibrationFactor).toBeLessThanOrEqual(1.1);
  });

  it('校准输出含覆盖范围诚实说明', () => {
    const out = runCalibration({} as FullXMSYReport, []);
    expect(out.note).toContain('仅八字体系实现');
    expect(out.note).toContain('P2');
  });
});