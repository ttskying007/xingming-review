/**
 * B1432 永久测试：八字伤官见官·身弱不任财官新判据（bazi_wealth_06）
 * 真值：case A（男 1984-12-10 10:00，甲子 丙子 戊寅 丁巳，useTrueSolarTime=false）
 * 2005 乙酉年「借宿别人处，无生活来源，靠借钱度日」（WEALTH_LOSS / CAREER_BLOCK）。
 * 修复前缺口：2005 仅有 CAREER_BLOCK，WEALTH_LOSS 全 FN——
 *   乙正官（忌神）透干 + 酉本气辛伤官截脚 = 伤官见官，
 *   《渊海子平·论伤官》「伤官见官，为祸百端」，身弱不任财官 → 财源断续。
 * 判据收窄三重门：①流年干十神=正官 ②正官为忌神（isJiShenGan，喜用不判破财）
 *   ③流年支本气十神=伤官（ZHI_CANG_GAN[0]）。
 * 负例对照：2015 乙未（未本气己=劫财，非伤官截脚）、2025 乙巳（巳本气丙=偏印）不触发；
 * 2004/2007/2020 既有破财路径（wealth_04/wealth_05）不受影响。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

function baziWindows(report: ReturnType<typeof compileFullReport>, year: number, type: string) {
  // B2491：聚合结果按 report 引用缓存（原实现每次调用全量重聚合——5 个 it ×
  // 多年份 = compileFullReport 之外的隐形大头，全量跑 77s 并行 flake 根因）
  const cached = aggCache.get(report) ?? collectReportEventWindows(report);
  aggCache.set(report, cached);
  return cached.flatMap((e) => e.events)
    .filter((w) => w.year === year && w.eventType === type && w.sourceSystems?.includes('bazi'));
}
const aggCache = new Map<ReturnType<typeof compileFullReport>, ReturnType<typeof collectReportEventWindows>>();

describe('B1432 八字伤官见官·身弱不任财官判据', () => {
  const reportA = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');

  it('①case A 2005 乙酉破财窗召回（真值：借宿别人处、靠借钱度日）', () => {
    const wins = baziWindows(reportA, 2005, 'WEALTH_LOSS');
    expect(wins.length).toBeGreaterThan(0);
  }, 120_000); // b2771：compileFullReport 全链+首次引擎冷加载实测 >30s，对拍族先例 120s（b1344/b1347/b1348/b1349/b1351）

  it('②证据链锁定新判据：正官透出忌神 + 酉本气辛伤官截脚 + 伤官见官语证', () => {
    const wins = baziWindows(reportA, 2005, 'WEALTH_LOSS');
    const evs = wins.flatMap((w) => w.evidence ?? []).join(' | ');
    expect(evs).toContain('正官透出且为忌神');
    expect(evs).toContain('伤官截脚');
    expect(evs).toContain('伤官见官');
    expect(evs).toContain('《渊海子平·论伤官》「伤官见官，为祸百端」');
  });

  it('③判据规则单元：三重门逐一校验（正官/忌神/伤官本气）', async () => {
    const { CAREER_WEALTH_EVENT_RULES } = await import('../../src/engine/bazi/event_rules_career_wealth');
    const rule = CAREER_WEALTH_EVENT_RULES.find((r) => r.id === 'bazi_wealth_06');
    expect(rule).toBeDefined();
    expect(rule!.eventType).toBe('WEALTH_LOSS');
    // 三重门全开：戊日主，流年乙正官（忌神）+ 酉本气辛伤官
    const hit = rule!.check!({
      dayGan: '戊', yearGan: '乙', yearZhi: '酉',
      yongshen: { primaryYongShen: '火', jiShen: '木', chouShen: '金', xianShen: [], methodology: 'fufu', reasoning: 'probe', dayunInteraction: [] },
      wuxingStrength: { 火: 60, 土: 40, 金: 70, 木: 30, 水: 20 },
    } as never);
    expect(hit).toBe(true);
    // 门②负例：正官为喜用（忌神门关闭）→ 不判破财
    const yongFire = rule!.check!({
      dayGan: '戊', yearGan: '乙', yearZhi: '酉',
      yongshen: { primaryYongShen: '木', jiShen: '金', chouShen: '水', xianShen: [], methodology: 'fufu', reasoning: 'probe', dayunInteraction: [] },
      wuxingStrength: { 火: 60, 土: 40, 金: 70, 木: 30, 水: 20 },
    } as never);
    expect(yongFire).toBe(false);
    // 门③负例：乙卯（卯本气乙=正官，非伤官截脚）
    const noShang = rule!.check!({
      dayGan: '戊', yearGan: '乙', yearZhi: '卯',
      yongshen: { primaryYongShen: '火', jiShen: '木', chouShen: '金', xianShen: [], methodology: 'fufu', reasoning: 'probe', dayunInteraction: [] },
      wuxingStrength: { 火: 60, 土: 40, 金: 70, 木: 30, 水: 20 },
    } as never);
    expect(noShang).toBe(false);
  });

  it('④负例对照：2015 乙未 / 2025 乙巳 无新判据破财窗（非伤官截脚年不外溢）', () => {
    for (const y of [2015, 2025]) {
      const wins = baziWindows(reportA, y, 'WEALTH_LOSS');
      const evs = wins.flatMap((w) => w.evidence ?? []).join(' | ');
      expect(evs).not.toContain('伤官见官');
    }
  });

  it('⑤既有破财/增益路径回归：2004/2007/2020 破财在、2019 增益在', () => {
    for (const y of [2004, 2007, 2020]) {
      expect(baziWindows(reportA, y, 'WEALTH_LOSS').length).toBeGreaterThan(0);
    }
    expect(baziWindows(reportA, 2019, 'WEALTH_GAIN').length).toBeGreaterThan(0);
  });
});
