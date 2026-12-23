/**
 * B365 八字月度事件规则「月独立性/大运本底」审计锁（B364 同源方法迁移）
 *
 * 全量扫频（3 标准案例 × 39 流年 × 12 流月）+ 静态扫描（40 条规则 check 源码）实锤：
 * 1. 规则分层数据源：38/42 条规则 check 不消费流月干支（ctx.monthGan/monthZhi），
 *    命中年 12 月全平（12.0/y）——EventWindow.year 层有效（流年干支判定），
 *    月层为 yearlyEventMap 聚合伪影（month=hitMonths[0] 恒为首命中月，非应期定位）。
 *    该行为已被 B192 dayunBandBackground 机制意识化（大运/本命层规则标注年层不带区分信号）。
 * 2. B192 标注覆盖锁：bazi_career_10（大运成格，special-female 39/39 年成窗）
 *    生产路径 dayunBandBackground 标注 39/39 全覆盖——年层慢性已被诚实化标注缓冲。
 * 3. 月度评分底噪：月判规则全平时 score 基准 55 被命中概率恒定抬高
 *    （hist-mao 2024 实测 12 月评分 61..64，月间差仅由月判规则贡献）。
 *
 * 与紫微 B364 的差异：八字侧 ctx 携带真实流年/流月干支（动态），且 B192 已对
 * 大运/本命层规则做诚实化标注，故本批仅固化为审计锁，不做行为修改。
 */
import { describe, expect, it } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine';
import { MARRIAGE_EVENT_RULES } from '../../src/engine/bazi/event_rules_marriage';
import { KINSHIP_EVENT_RULES } from '../../src/engine/bazi/event_rules_kinship';
import { CAREER_WEALTH_EVENT_RULES } from '../../src/engine/bazi/event_rules_career_wealth';
import { HEALTH_RISK_EVENT_RULES } from '../../src/engine/bazi/event_rules_health_risk';
import { STUDY_MIGRATION_EVENT_RULES } from '../../src/engine/bazi/event_rules_study_migration';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';

const CASE = ALL_STANDARD_CASES.find((c) => c.id === 'special-female')!;

function buildChart() {
  return calculateBazi(
    CASE.dateTimeStr,
    CASE.birthData.longitude ?? 116.4,
    CASE.birthData.latitude ?? 39.9,
    CASE.timeZone,
    '女',
    false,
  );
}

describe('B365 八字月度事件规则审计锁', () => {
  it('B192 大运本底标注覆盖锁：career_10 成格大运 39/39 年成窗且全标注', () => {
    const chart = buildChart();
    let windowYears = 0;
    let bgHit = 0;
    for (let y = 1992; y <= 2030; y++) {
      const res = analyzeBaziMonthlyEvents({ chart, birthYear: 1988, year: y, sex: 'female' });
      for (const w of res.yearlyWindows) {
        for (const d of w.systemDetails) {
          if (d.ruleIds?.includes('bazi_career_10')) {
            windowYears++;
            if (d.dayunBandBackground) bgHit++;
          }
        }
      }
    }
    expect(windowYears).toBe(39);
    expect(bgHit).toBe(39);
  });

  it('年判规则月层平展锁：marriage_02（不消费流月干支）命中年 12 月全平', () => {
    const chart = calculateBazi('1893-12-26 08:00:00', 112.94, 28.23, 'Asia/Shanghai', '男', false);
    const res = analyzeBaziMonthlyEvents({ chart, birthYear: 1893, year: 2024, sex: 'male' });
    const flat = res.months.map((m) => m.events.some((e) => e.rule.id === 'bazi_marriage_02'));
    if (flat.some(Boolean)) {
      // 有命中年即必须全平（年判规则不应有月选择性）
      expect(flat.every(Boolean)).toBe(true);
      // EventWindow.month 恒取首命中月
      const months: number[] = [];
      for (const w of res.yearlyWindows) {
        if (w.systemDetails.some((d) => d.ruleIds?.includes('bazi_marriage_02'))) months.push(w.month);
      }
      expect(months.every((m) => m === months[0])).toBe(true);
    }
  });

  it('静态分层锁：规则表总体积 48 条（B1408/B1426 study_04/05/06 + B1428/B1432 wealth_06 落表后）', () => {
    const total =
      MARRIAGE_EVENT_RULES.length + KINSHIP_EVENT_RULES.length + CAREER_WEALTH_EVENT_RULES.length +
      HEALTH_RISK_EVENT_RULES.length + STUDY_MIGRATION_EVENT_RULES.length;
    expect(total).toBe(48); // B2454 诚实核对：接管批 c84f2ff3 实增 5 条（study_04/05/06 + wealth_06）而锁记 4 条，B1165/66/77 后真基数 44 非 43（8+10+13+7+6），44+4=48
  });
});
