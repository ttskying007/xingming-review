/**
 * B1361 永久锁：丙寅造科甲运级正负双向对拍——FP 面负锚验证第 2 例（B1357 延伸）。
 * 语证（ditiansui_chanwei_clean.txt @22330 区段）：
 *   壬申 甲辰 丙寅 丙申（1752-04-18 16:00，114.3/30.6 false；1692-05-02 同柱候选并存登记）
 *   大运 乙巳 丙午 丁未 戊申 己酉 庚戌（顺行，起运 5.62）
 *   「运走丙午，劫去申财，入学补廪登科；丁未合去壬水，三走春闱不捷」
 * 对拍结论（运级，原文无流年锚）：
 *   - 正锚：丙午运（≈1766-1776）EXAM presence 在场 = 弱 TP（背景信号与语证一致）；
 *   - 负锚：丁未运（≈1776-1786）「三走春闱不捷」但 EXAM presence 11 年连续在场 =
 *     **FP 面运级负锚实证第 2 例**——进一步坐实 B1357 裁定：bazi EXAM = 通道/背景
 *     信号（B193 分级语义）非「登科应期」判别器，presence-only 口径维持，不实装阈值。
 * 锁为行为护栏（B1357 体例）：正负双窗 presence 行为同时固化，防止未来改动破坏
 * 背景信号定性（若移除 presence，两锁同翻，须重新全组标定）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1752-04-18 16:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 40, { fromYear: 1760, toYear: 1790 }).flatMap((e) => e.events);
const examYears = new Set(evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi')).map((w) => w.year));

describe('B1361 丙寅造科甲运级正负双向锁', () => {
  it('锁1：四柱锚——壬申 甲辰 丙寅 丙申（1752-04-18 16:00，逐字一致）', () => {
    const b = (rep as { baziChart?: { year: { ganzhi: string }; month: { ganzhi: string }; day: { ganzhi: string }; hour: { ganzhi: string } } }).baziChart;
    expect(b?.year.ganzhi).toBe('壬申');
    expect(b?.month.ganzhi).toBe('甲辰');
    expect(b?.day.ganzhi).toBe('丙寅');
    expect(b?.hour.ganzhi).toBe('丙申');
  });

  it('锁2：正锚——丙午运窗（1766-1776「入学补廪登科」）EXAM presence 在场（弱 TP）', () => {
    const hits = [...examYears].filter((y) => y >= 1766 && y <= 1776);
    expect(hits.length).toBeGreaterThan(0);
  });

  it('锁3：负锚——丁未运窗（1776-1786「三走春闱不捷」）EXAM presence 仍连续在场（FP 负锚实证，护栏）', () => {
    const hits = [...examYears].filter((y) => y >= 1776 && y <= 1786);
    expect(hits.length).toBeGreaterThan(5); // 背景信号行为护栏：若判据改为判别器，本锁翻转须重新标定
  });
});
