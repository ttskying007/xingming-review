/**
 * B1422：紫微静态年窗流年引动收敛锁（B372 静态标注的破坏性升级，治 B364 慢性双峰）。
 *
 * 背景（探针实测）：案例 A（1984-12-10 10:00）本命恰为科权禄拱（B1419 zw-study-004），
 * 静态规则无年锚 → 1984-2044 年年出 EXAM 年窗（61/61，FP 密度爆表，真值年 2002 仅 1/61）。
 * 修复：纯静态规则年窗仅在流年四化（流年干四化星）落格局宫域（触发宫+三方四正）时
 * 保留（应期引动），未引动年跳过；月层不受影响。真值年 2002 保留（探针复核）。
 * 顺带修 B1419 evidence 模板「本命命宫宫三方四正」重复字。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { isStaticYearActivated } from '../../src/engine/ziwei/ziwei_monthly_event';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { findStarPalaceInNatalChart, evaluateTrigger } from '../../src/engine/ziwei/ziwei_event_rules';
import { getSihuaFromGan } from '../../src/engine/ziwei/ziwei_flying_star';

describe('B1422 静态年窗流年引动收敛', () => {
  it('锁1：案例A EXAM 年窗收敛（61→<61）且真值年 2002 保留', () => {
    const rep = compileFullReport('1984-12-10 10:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const evs = collectReportEventWindows(rep, 60, { fromYear: 1984, toYear: 2044 })
      .flatMap(e => e.events as any[])
      .filter(e => e.eventType === 'EXAM_CERTIFICATION' && (e.sourceSystems || []).includes('ziwei'));
    const years = [...new Set(evs.map(e => e.year))];
    expect(years.length, '静态年窗应被引动条件收敛（改前 61/61）').toBeLessThan(61);
    expect(years.length).toBeGreaterThanOrEqual(1);
    expect(years.includes(2002), '真值科甲年 2002 不得被收敛误杀').toBe(true);
  }, 120_000); // B1450：compileFullReport 重计算在 shard 并发下 48-51s，提阈防误报

  it('锁2：evidence 文案修复（无「命宫宫」重复字）', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1934, lunarMonth: 11, lunarDay: 15, hour: 0,
      yearGan: '甲', yearZhi: '戌', gender: 'male', ziweiMode: 'sanhe',
    } as never) as never;
    const ctx = { chart, liunianGan: '甲', liunianZhi: '戌', lunarMonth: 11 } as never;
    const hit = evaluateTrigger(
      { type: 'natalSanfangSihuaGather', palace: '命宫', zihua: ['化禄', '化权', '化科'] } as never,
      ctx,
    );
    expect(hit.hit).toBe(true);
    expect(hit.evidence.join('')).not.toContain('命宫宫');
    expect(hit.evidence.join('')).toContain('本命命宫三方四正会齐');
  });

  it('锁3：isStaticYearActivated 语义（B1424 本宫+吉化口径：正例引动/负例不引动/宫域缺省放行）', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 12, lunarDay: 19, hour: 9,
      yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe',
    } as never) as never as { palaces: { name: string; dizhi: string }[] };
    const mingIdx = chart.palaces.findIndex(p => p.name === '命宫');
    const base = new Set([mingIdx]);
    // 逐干扫描：断言 helper 与独立复核一致（B1424 口径：禄/权/科吉化任一落触发本宫；忌不引动）
    let activatedByScan = false;
    for (const gan of ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']) {
      const sh = getSihuaFromGan(gan);
      const stars = [sh.lu, sh.quan, sh.ke].filter(Boolean) as string[];
      const hit = stars.some(s => base.has(findStarPalaceInNatalChart(chart, s)));
      expect(isStaticYearActivated(chart, gan, ['zw-study-004']), `${gan}干引动判定一致`).toBe(hit);
      if (hit) activatedByScan = true;
    }
    expect(activatedByScan).toBe(true);
    // B1424 收窄实证：壬干紫微化权落命宫本宫（真值年 2002 引动源）——以报告盘为准
    // （手算盘与报告盘排盘差异 B1422 已登记，锁1 已用报告盘断言收敛+2002）
    expect(isStaticYearActivated(chart, '壬', ['zw-study-004'])).toBe(
      base.has(findStarPalaceInNatalChart(chart, getSihuaFromGan('壬').quan)),
    );
    // 未知规则（无 palace 触发器）缺省命宫本宫 + 不存在的规则 id 同样按命宫域判定
    expect(isStaticYearActivated(chart, '甲', ['zw-unknown-999'])).toBe(
      isStaticYearActivated(chart, '甲', ['zw-study-004']),
    );
  });

  it('锁4：源码锁——收敛逻辑在 allStatic 分支 + continue 跳过 + helper 导出', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_monthly_event.ts', 'utf-8');
    expect(src.includes('isStaticYearActivated')).toBe(true);
    expect(src.includes('export function isStaticYearActivated')).toBe(true);
    expect(src.includes('B1422：静态年窗流年引动收敛')).toBe(true);
    expect(src.includes('if (!activated) continue;')).toBe(true);
  });
});
