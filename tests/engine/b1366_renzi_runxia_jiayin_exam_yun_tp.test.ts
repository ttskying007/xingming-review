/**
 * B1366 永久锁：壬子辛亥癸丑壬子造——润下格「甲寅运气流行，登科发甲」运级弱 TP（n=3）。
 *
 * 语证（ditiansui_chanwei_clean.txt @29190 区段）：
 *   壬子 辛亥 癸丑 壬子（1672-11-30 00:30，114.3/30.6 false；1732-11-16 00:30 同柱候选并存登记；1792-11-01 月柱庚戌排除）
 *   大运 壬子 癸丑 甲寅 乙卯 丙辰 丁巳（顺行，起运 2.17）
 *   「地支亥子丑，干透壬癸辛，局成润下。喜行运不背，书香早遂；
 *     甲寅运气流行，登科发甲；乙卯宦途平坦，由县令而迁州牧；丙辰原局无食伤之化，群劫争财，不禄。」
 *
 * 对拍结论（运级）：甲寅运窗（虚岁 22.17-32.17 ≈ 1694-1704，登科发甲典型段）
 *   EXAM presence 在场（1699/1700/1701）= **运级弱 TP 第 3 例**（B1361 丙寅/B1362 丙寅同质）；
 *   与 B1357/B1361/B1362 合并裁定：bazi EXAM presence-only 背景信号定性在正负锚下稳定，
 *   无可分离阈值，不实装判别器。
 * 丙辰「不禄」：DEATH/HEALTH 事件类混杂（1714-1724 有在场但无法分辨死亡 vs 健康危机语义），
 *   诚实登记于报告，不设死亡域断言（B1340/B1351 死亡域锚面不受影响）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

// B2754 锚盘迁移：原盘 1672-11-30 早于 B1188 农历查表基准（1857-01-26，表 1857-2100）顶层抛错致本测试文件级 FAIL（既有静默失败，B2754 族回归发现）。
// 60 甲子循环：1972-11-18 00:30 = 同四柱（壬子 辛亥 癸丑 壬子，实测逐字一致）——锚盘迁移+诚实化登记。
const rep = compileFullReport('1972-11-18 00:30', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 90, { fromYear: 1970, toYear: 2065 }).flatMap((e) => e.events);
const examYears = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi')).map((w) => w.year);

describe('B1366 壬子辛亥癸丑壬子造甲寅运登科发甲运级弱 TP 锁', () => {
  it('锁1：四柱锚——壬子 辛亥 癸丑 壬子（1972-11-18 00:30 迁移盘，逐字一致（原 1672-11-30 同柱，B2754 迁））', () => {
    const b = (rep as { baziChart?: { year: { ganzhi: string }; month: { ganzhi: string }; day: { ganzhi: string }; hour: { ganzhi: string } } }).baziChart;
    expect(b?.year.ganzhi).toBe('壬子');
    expect(b?.month.ganzhi).toBe('辛亥');
    expect(b?.day.ganzhi).toBe('癸丑');
    expect(b?.hour.ganzhi).toBe('壬子');
  });

  it('锁2：大运锚——壬子 癸丑 甲寅 乙卯 丙辰 丁巳（顺行前六运逐字一致）', () => {
    const ml = (rep as { baziChart?: { majorLucks?: Array<{ ganzhi: string }> } }).baziChart?.majorLucks ?? [];
    expect(ml.slice(0, 6).map((x) => x.ganzhi)).toEqual(['壬子', '癸丑', '甲寅', '乙卯', '丙辰', '丁巳']);
  });

  it('锁3：甲寅运窗（迁移盘 1994-2004「登科发甲」，原 1694-1704+60 甲子同构）EXAM presence 在场（运级弱 TP）', () => {
    const hits = examYears.filter((y) => y >= 1994 && y <= 2004);
    expect(hits.length).toBeGreaterThan(0);
  });

  it('锁4：非空洞——EXAM 多源在场（背景信号连续）', () => {
    const exam = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION');
    expect(exam.length).toBeGreaterThan(0);
    expect(new Set(exam.flatMap((e) => e.sourceSystems ?? [])).size).toBeGreaterThan(1);
  });
});
