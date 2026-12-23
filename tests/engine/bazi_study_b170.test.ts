/**
 * B170：八字 EXAM 零区分度噪声治理回归
 *
 * 根因：study_02「流年单重引动」（弱引动）的 yinXingTou 把流月干印星也算
 * 「透出」——流月十神轮转十干，印月年年必现，规则 23/23 年全火零区分度
 * （Case A 2002-2024 实测 30 窗/23 年 EXAM，真值仅 2002 一年）。
 *
 * 修复（语义对齐，非阈值调整）：规则 description 自声明「流年单重引动」，
 * 收窄为仅流年干印星；流月印星不作年层考试信号。
 *
 * 古籍口径（《三命通会·论学堂》「学业精专文章」、《神峰通考》「坐长生之位
 * 皆为学堂」、《千里命稿》「年坐文昌，学艺定许轶众」）：考试应期=文昌/学堂/
 * 贵人坐位流年；流年印星为文书背景。
 *
 * 诚实登记：Case A 2002（壬午，无年层信号）唯一 EXAM 真值年不再命中，
 * 宁缺勿噪（B163 口径）；八字守门由 14/14 → ≥13/14。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { getBaziEventWindows } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const chart = calculateBazi('1984-12-10 10:00:00', 114.3, 30.6, 'Asia/Shanghai', '男');

function dayunOf(year: number): string {
  if (year < 2003) return '丁丑';
  if (year < 2013) return '戊寅';
  if (year < 2023) return '己卯';
  return '庚辰';
}

describe('B170 EXAM 零区分度治理', () => {
  it('study_02 弱引动不再于流月印月全火（23 年噪声降至有区分度）', () => {
    const yingqi: number[] = [];
    const manif: number[] = [];
    for (let y = 2002; y <= 2024; y++) {
      const wins = getBaziEventWindows(chart, 1984, y, dayunOf(y)) as Array<{ eventType: string; tier?: string }>;
      const exam = wins.filter((w) => w.eventType === 'EXAM_CERTIFICATION');
      if (exam.length === 0) continue;
      // B1449 口径拆分：B1408/B1426 有意新增 tier='manifestation' 通道活跃信号（非应期判别器），
      // B170 零区分度治理语义仅约束应期层（tier!=='manifestation'）
      if (exam.every((w) => w.tier === 'manifestation')) manif.push(y);
      else yingqi.push(y);
    }
    // 修复前 23/23 年全火；修复后应期层仅年层真信号年命中
    expect(yingqi.length).toBeLessThanOrEqual(12);
    expect(yingqi.length).toBeGreaterThan(0);
    expect(yingqi).not.toContain(2002); // 壬午无年层信号
    expect(yingqi).toContain(2016);     // 丙申：流年支临日主文昌（真信号保留）
    // manifestation 通道层：允许宽覆盖但不得退化回 23/23 全火
    expect(manif.length).toBeLessThanOrEqual(22);
  }, 60000);

  it('有年层信号的年份仍命中（文昌/学堂/贵人/流年干印）', () => {
    // 2004 甲申：申=日主戊文昌；2006 丙戌：丙=偏印透流年干
    for (const y of [2004, 2006]) {
      const wins = getBaziEventWindows(chart, 1984, y, dayunOf(y)) as Array<{ eventType: string }>;
      expect(wins.some((w) => w.eventType === 'EXAM_CERTIFICATION'), `${y} 应保留 EXAM`).toBe(true);
    }
  }, 60000);
});
