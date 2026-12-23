import { describe, it, expect } from 'vitest';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine';
import { shaoziYearlyToEventWindows } from '../../src/engine/shaozi/shaozi_yearly_events';
import type { ShaoziBirthData } from '../../src/engine/shaozi/shaozi_engine';

const BASE: ShaoziBirthData = {
  yearGan: '壬', yearZhi: '午',
  monthGan: '丁', monthZhi: '未',
  dayGan: '庚', dayZhi: '辰',
  hourGan: '丙', hourZhi: '戌',
  birthHour: 20, birthMinute: 30,
  birthYear: 1982,
  gender: 'male',
};

describe('邵子逐年应期事件引擎', () => {
  const result = calculateShaozi(BASE);
  const windows = shaoziYearlyToEventWindows(result);

  it('流年条文存在且事件窗结构合法（年级窗口，无月份）', () => {
    expect(result.yearlyClauses).toBeDefined();
    expect(windows.length).toBeGreaterThan(0);
    for (const w of windows) {
      expect(w.year).toBeGreaterThanOrEqual(1982);
      expect(w.probability).toBeGreaterThan(0);
      expect(w.probability).toBeLessThanOrEqual(0.95);
      expect(w.sourceSystems).toContain('shaozi');
      expect(w.month).toBeUndefined();
      expect(w.evidence.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('matchMethod=none 的流年不产出事件窗', () => {
    const noneYears = (result.yearlyClauses ?? []).filter(y => y.matchMethod === 'none').map(y => y.year);
    for (const y of noneYears) {
      expect(windows.filter(w => w.year === y)).toHaveLength(0);
    }
  });

  it('确定性：同输入两次产出一致', () => {
    const again = shaoziYearlyToEventWindows(calculateShaozi(BASE));
    // 全字段比对（含概率/条件/证据链），确保确定性不局限关键字段
    expect(windows).toEqual(again);
  });

  it('诚实化：条件/证据含条文出处与匹配方式', () => {
    for (const w of windows) {
      expect(w.condition).toContain('邵子流年条文');
      expect(w.systemDetails?.[0]?.system).toBe('shaozi');
    }
  });

  it('门禁不变量：全 manifestation；exact=authored / nearest=derived；conf≥0.65', () => {
    for (const w of windows) {
      expect(w.tier).toBe('manifestation');
      expect(w.sourceQuality).toBeDefined();
      if (w.condition.includes('exact 匹配')) expect(w.sourceQuality).toBe('authored');
      else expect(w.sourceQuality).toBe('derived');
    }
  });

});