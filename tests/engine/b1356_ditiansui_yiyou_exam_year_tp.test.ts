/**
 * B1356 永久锁：滴天髓 @63391 造科甲域年级 TP 第 2 例（辛丑 1781 入泮）。
 * 语证（ditiansui_chanwei_clean.txt @63391）：
 *   乙酉 辛巳 戊午 丙辰（1765-06-01 08:00，巳月末戊午日+辰时丙辰历法验证）
 *   「辛丑年入泮，后因运程不合，屡困秋闱」→ 辛丑 = 1765+16 = 1781 年级锚。
 * 对拍：1781 EXAM_CERTIFICATION（bazi：流年逢文昌/学堂/贵人）在场 = **年级 TP（科甲域第 2 例）**。
 * 附记：@19607 造（戊申 戊午 戊戌 戊午）语证年柱与历法冲突（1728/1788 午月均无戊戌日）
 *   ——语证冲突搁置不采（诚实化原则，需原文校勘）。
 * FP 泛化率池更新：琼林造（B1355）+ 本造两例均测得 EXAM 密集泛出 vs 语证稀疏，
 *   标定仍待 ≥2 例带负对照（「屡困秋闱」年份应无 EXAM——可作 FP 面反证锚）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1765-06-01 08:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 40, { fromYear: 1775, toYear: 1790 }).flatMap((e) => e.events);

describe('B1356 滴天髓乙酉戊午造科甲年级 TP 锁', () => {
  it('锁1：1781（辛丑）EXAM_CERTIFICATION bazi 在场（年级 TP 第 2 例）', () => {
    const hits = evs.filter((w) => w.year === 1781 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.map((h) => h.evidence.join('')).join('')).toMatch(/文昌|学堂/);
  });

  it('锁2：四柱复核——乙酉 辛巳 戊午 丙辰', () => {
    // B2454 修锁：原 /乙酉[\s\S]{0,80}辛巳.../ 序列化窗口按 B1356 时代紧凑 JSON 写定，
    // 此后神煞库扩容（301 神煞+注记）使年柱→月柱间距增至 ~313 字符，窗口击穿（代码对、锁旧）。
    // 改为直接断言四柱 ganzhi 字段，不再依赖序列化窗口宽度。
    const chart = (rep as unknown as { baziChart?: { year?: { ganzhi?: string }; month?: { ganzhi?: string }; day?: { ganzhi?: string }; hour?: { ganzhi?: string } } }).baziChart;
    expect(chart?.year?.ganzhi).toBe('乙酉');
    expect(chart?.month?.ganzhi).toBe('辛巳');
    expect(chart?.day?.ganzhi).toBe('戊午');
    expect(chart?.hour?.ganzhi).toBe('丙辰');
  });

  it('锁3：非空洞——同域多源在场（bazi+qizheng/huangji 等）', () => {
    const exam = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION');
    expect(exam.length).toBeGreaterThan(0);
    const systems = new Set(exam.flatMap((e) => e.sourceSystems ?? []));
    expect(systems.size).toBeGreaterThan(1);
  });
});
