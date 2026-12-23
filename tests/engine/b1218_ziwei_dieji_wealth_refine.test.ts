/**
 * B1218 永久测试：紫微单忌判凶精化（叠忌核对）——126a 真值缺口收口
 *
 * 126a 登记（三系批算准确性审计报告 批次126）：案例 A 2019 加薪年紫微误判
 * WEALTH_LOSS——zw-wealth-003 原口径「流月财帛宫化忌+煞」单宫判凶，流月转宫
 * 扫过本命子女宫（化忌+地空）即年度凶窗，与真值「稳步加薪」冲突。
 *
 * B1218 精化（三合派通行断法归纳，developer_note 建模非古籍逐字）：
 *   - zw-wealth-003 升级为叠忌档：流月财帛忌煞 + 本命财帛宫亦临化忌（叠忌）→ 0.55；
 *   - 新增 zw-wealth-005 单忌轻档：无叠忌 → 0.34（< 0.4 引动线默认不出窗）。
 *
 * 案例 A 地面真值（docs/真实命例事件清单.md）：1984-12-10 10:00 男（甲子 丙子 戊寅 丁巳），
 * 本命财帛宫（卯）武曲七杀+擎羊铃星、四化=化科（无化忌）→ 2019 单忌不成实破。
 */
import { describe, it, expect } from 'vitest';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import {
  buildZiweiMonthlyEvents,
  ziweiReportToEventWindows,
} from '../../src/engine/ziwei/ziwei_monthly_event.ts';
import {
  evaluateTrigger,
  ZIWEI_EVENT_RULES,
} from '../../src/engine/ziwei/ziwei_event_rules.ts';

function caseAChart(): ReturnType<typeof calculateZiweiChart> {
  const ld = solarToLunarAccurate(new Date('1984-12-10T10:00:00+08:00'));
  return calculateZiweiChart({
    lunarYear: ld.year,
    lunarMonth: ld.month,
    lunarDay: ld.day,
    hour: 5, // 巳时
    yearGan: '甲',
    yearZhi: '子',
    gender: 'male',
    isLeapMonth: ld.isLeap,
  });
}

describe('B1218 紫微单忌判凶精化（叠忌核对）', () => {
  it('126a 真值锚：案例 A 2019 加薪年紫微不再产出 WEALTH_LOSS 年度凶窗', () => {
    const chart = caseAChart();
    const rep = buildZiweiMonthlyEvents(chart, 2019, { age: 35 });
    const wins = ziweiReportToEventWindows(rep as never) as Array<{ eventType: string }>;
    const types = wins.map(w => w.eventType);
    expect(types).not.toContain('WEALTH_LOSS');
    // 正向事件保留（紫微吉向窗仍存：财帛质地/事业质地类）
    expect(types.length).toBeGreaterThan(0);
  });

  it('案例 A 2019 单忌月层归 zw-wealth-005 轻档 0.34（低于引动线 0.4 被滤）', () => {
    const chart = caseAChart();
    // minProbability 下调后单忌轻档可见（诚实保留记录）
    const rep = buildZiweiMonthlyEvents(chart, 2019, { age: 35, minProbability: 0.3 });
    const w5 = (rep.months as unknown as Array<{ events: Array<{ ruleId: string; probability: number }> }>)
      .flatMap(m => m.events).filter(e => e.ruleId === 'zw-wealth-005');
    expect(w5.length).toBeGreaterThan(0);
    for (const e of w5) expect(e.probability).toBeCloseTo(0.34, 2);
    // 默认引动线下不出现
    const repDefault = buildZiweiMonthlyEvents(chart, 2019, { age: 35 });
    const none = (repDefault.months as unknown as Array<{ events: Array<{ ruleId: string }> }>)
      .flatMap(m => m.events).filter(e => e.ruleId === 'zw-wealth-005');
    expect(none.length).toBe(0);
  });

  it('zw-wealth-003 叠忌档：natalPalaceZihua 触发器按本命语义宫坐标核对', () => {
    const chart = caseAChart();
    const ctx = { chart, liunianGan: '己', liunianZhi: '亥', lunarMonth: 3, age: 35 } as never;
    // 案例 A 本命财帛宫四化=化科（无化忌）→ 叠忌不成立
    const noOverlap = evaluateTrigger({ type: 'natalPalaceZihua', palace: '财帛', zihua: ['化忌'] }, ctx);
    expect(noOverlap.hit).toBe(false);
    // 本命财帛实有化科 → 化科核对成立（触发器语义正确性对照）
    const keHit = evaluateTrigger({ type: 'natalPalaceZihua', palace: '财帛', zihua: ['化科'] }, ctx);
    expect(keHit.hit).toBe(true);
    expect(keHit.evidence[0]).toContain('本命财帛宫');
  });

  it('规则表结构：zw-wealth-003 含叠忌触发器；zw-wealth-005 无叠忌且 baseProb=0.34', () => {
    const w3 = ZIWEI_EVENT_RULES.find(r => r.id === 'zw-wealth-003')!;
    expect(w3.triggers.some(t => t.type === 'natalPalaceZihua')).toBe(true);
    expect(w3.baseProb).toBe(0.55);
    const w5 = ZIWEI_EVENT_RULES.find(r => r.id === 'zw-wealth-005')!;
    expect(w5.triggers.some(t => t.type === 'natalPalaceZihua')).toBe(false);
    expect(w5.baseProb).toBe(0.34);
    expect(w5.staticChartBasis).toBe(true);
  });
});
