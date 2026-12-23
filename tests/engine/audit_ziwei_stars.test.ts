import { describe, it, expect } from 'vitest';
import { auditZiweiStars } from '../../src/engine/ziwei/audit_ziwei_stars';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { MISC_STAR_PROPERTIES, MISC_STAR_SCORES } from '../../src/engine/ziwei/ziwei_misc_stars.ts';

describe('auditZiweiStars', () => {
  it('给定命例星盘，统计杂曜安星覆盖与缺失清单', () => {
    const result = auditZiweiStars({
      palaces: [{ name: '命宫', mainStars: ['紫微'], auxStars: [], shaStars: [], miscStars: ['天刑', '红鸾'] }],
    } as any);
    expect(result.totalMisc).toBeGreaterThanOrEqual(2);
    expect(result.missingCount).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(result.missingStars)).toBe(true);
    expect(result.placed).toEqual(expect.arrayContaining(['天刑', '红鸾']));
    expect(result.missingStars).not.toContain('天刑');
    expect(result.missingStars).not.toContain('红鸾');
  });

  it('红鸾/天喜落入 auxStars 时仍计为已安（引擎分派顺序 aux 优先于 misc）', () => {
    const result = auditZiweiStars({
      palaces: [{ name: '父母宫', mainStars: [], auxStars: ['红鸾', '天喜'], shaStars: [], miscStars: [] }],
    } as any);
    expect(result.placed).toContain('红鸾');
    expect(result.placed).toContain('天喜');
    expect(result.missingStars).not.toContain('红鸾');
  });

  it('杂曜名落入 mainStars 时仍计为已安（四数组扫描，B232 后主杂目录无重名故用丧门/贯索验证）', () => {
    const result = auditZiweiStars({
      palaces: [{ name: '命宫', mainStars: ['丧门'], auxStars: [], shaStars: [], miscStars: ['贯索'] }],
    } as any);
    expect(result.placed).toContain('丧门');
    expect(result.placed).toContain('贯索');
    expect(result.missingStars).not.toContain('丧门');
    expect(result.missingStars).not.toContain('贯索');
  });

  it('校验函数可对空盘安全执行', () => {
    const result = auditZiweiStars({ palaces: [] } as any);
    expect(result.missingCount).toBeGreaterThanOrEqual(0);
  });
});

describe('T4 杂曜安星完整性（B267 后 5 颗：月空/天财/天耗/天赦/地解已移除）', () => {
  it('1990 庚午男命：7 颗杂曜全部安放（missingStars 不含）', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as any);
    const audit = auditZiweiStars(chart as any);
    const ten = ['天医', '金匮', '禄勋', '天德合', '月德合'];
    for (const star of ten) {
      expect(audit.missingStars).not.toContain(star);
    }
    expect(audit.missingStars).not.toContain('旬空'); // 1990庚午属甲子旬，旬空应为戌亥
    // 宫位级验证：表值错误/旬首公式偏移可被捕获
    expect(chart.palaces[10].miscStars).toContain('旬空'); // 戌宫
    expect(chart.palaces[11].miscStars).toContain('旬空'); // 亥宫
    expect(chart.palaces[3].miscStars).toContain('天医'); // B266：六月→协纪正月起戌顺行（戌亥子丑寅卯）→卯宫
    expect(chart.palaces[7].miscStars).toContain('月德合'); // B234 裁决：午年月德=年支本宫午(6)，六合→未(7)
    // B267：地解移除；天德合 天德(午→卯3)之六合→戌(10)
    expect(chart.palaces[2].miscStars).not.toContain('地解');
    expect(chart.palaces[10].miscStars).toContain('天德合');
  });

  it('天月德合已拆分为 天德合/月德合（属性表 + 评分表）', () => {
    const names = MISC_STAR_PROPERTIES.map(p => p.name);
    expect(names).toContain('天德合');
    expect(names).toContain('月德合');
    expect(names).not.toContain('天月德合');
    expect(MISC_STAR_SCORES['天德合']).toBe(5);
    expect(MISC_STAR_SCORES['月德合']).toBe(5);
    expect(MISC_STAR_SCORES['天月德合']).toBeUndefined();
  });

  it('天福星按年干安放（庚年→午宫）——防冗余条目/表值回归', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as any);
    const audit = auditZiweiStars(chart as any);
    // 天福不在缺失清单（引擎已安放）
    expect(audit.missingStars).not.toContain('天福');
    // 庚年 → 天福落午宫（地支宫索引 6）
    expect(chart.palaces[6].miscStars).toContain('天福');
  });
});
