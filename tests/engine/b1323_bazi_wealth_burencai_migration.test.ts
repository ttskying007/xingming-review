/**
 * B1323 永久测试：八字迁移三刑修复 + 力不任财新判据
 * ① dayunYiMaChong 子串缺陷修复：'相刑' 漏 '三刑'（getBranchRelationText 子卯返「三刑」）
 *    → case A 2011 辛卯（戊寅驿马运内流年卯刑命局年支子）MIGRATION_EVENT 恢复。
 * ② 新判据 bazi_wealth_05：身弱财旺流年支本气再见财星 → WEALTH_LOSS
 *    （《渊海子平·论正财》「反喜财，又有见财，谓之财多。力不任财，祸患百出」）
 *    → case A 2007 丁亥（跳槽后几乎无经济来源）命中；2008/2019 比劫年归帮身担财门不误触。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { getBranchRelationText } from '../../src/engine/bazi/event_rule_common';

function baziYears(report: ReturnType<typeof compileFullReport>, type: string): number[] {
  return [...new Set(collectReportEventWindows(report).flatMap((e) => e.events)
    .filter((w) => w.eventType === type && w.sourceSystems?.includes('bazi'))
    .map((w) => w.year))].sort((a, b) => a - b);
}

describe('B1323 八字迁移三刑修复 + 力不任财判据', () => {
  const reportA = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');

  it('①关系文本「三刑」入迁移动象判读（缺陷回归锁）', () => {
    expect(getBranchRelationText('卯', '子')).toContain('刑');
    expect(baziYears(reportA, 'MIGRATION_EVENT')).toContain(2011);
  });

  it('②力不任财：2007 丁亥破财窗命中（真值：跳槽后几乎无经济来源）', () => {
    const wloss = baziYears(reportA, 'WEALTH_LOSS');
    expect(wloss).toContain(2007);
  });

  it('③比劫年归帮身担财门：2008 破财窗非力不任财（羊刃既有规则），2019 增益仍在', () => {
    const w08 = collectReportEventWindows(reportA).flatMap((e) => e.events)
      .filter((w) => w.year === 2008 && w.eventType === 'WEALTH_LOSS');
    expect(w08.some((w) => (w.evidence ?? []).some((s: string) => s.includes('力不任财')))).toBe(false);
    expect(baziYears(reportA, 'WEALTH_GAIN')).toContain(2019);
  });
}, 180_000);   // B3487：整盘/多命例推算并行分片下 30s 假超时（单跑 17s/6s/11s）
