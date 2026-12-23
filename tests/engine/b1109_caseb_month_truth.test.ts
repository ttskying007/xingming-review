/**
 * B1109 永久测试：案例 B 月层真值对拍（2023 外婆去世 / 2024 结婚生子）
 *
 * 地面真值（docs/真实命例事件清单.md 案例 B，年粒度）：
 * 2023 外婆去世（PARENT_EVENT）；2024 结婚 + 生子（男孩）。
 *
 * B1109 探针实测（月层原始层）：
 * - 七政 2023：PARENT_EVENT 9 月 md=23 / 10 月 md=1 —— 命中（与 b376 年层
 *   冷却压制结论互补：月层原始层在场）；
 * - 七政 2024：MARRIAGE_FORMATION 3/4/5 月、PREGNANCY_SIGNAL 2/3/4 月——
 *   婚/孕正窗在场；但 PREGNANCY_LOSS 全年 12 窗（每月一窗）vs 真值成功
 *   生子——**子女域月层特异性低**（PREGNANCY_SIGNAL 凶照翻转 = B531 方向
 *   语义设计正确行为 × 月层长驻凶星逐月过宫噪声），P2 登记，不擅改；
 * - 八字月层：2023/2024 各仅 3 窗（召回窄），无 PARENT/婚窗/子嗣窗。
 *
 * 本锁固化现状分布；规则变动须显式更新并关联依据。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { getQizhengMonthlyEventWindows } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

interface Win { month?: number; eventType?: string; monthDay?: number }

describe('B1109 案例 B 月层真值对拍（现状锁）', () => {
  const bazi = calculateBazi('1991-07-19 14:00', 116.4, 39.9, 'Asia/Shanghai', '女', false) as never;
  const qz = generateAstroChart('1991-07-19 14:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女' as never) as never;

  it('七政 2023：PARENT_EVENT 月层不再由吉照产出（B1125 方向语义定案）', () => {
    // B1125：PARENT_EVENT 跨体系固有负型（尊长刑伤）——七政 INHERENT_NEGATIVE
    // 凶照引动才产出；原「9/10 月在场」实为吉曜过父母宫的吉照伪窗
    // （B536 HEALTH_EVENT 同型病灶：吉照疾厄出健康事件 p=0.72）。召回职责
    // 移交紫微 zw-parent-002（流年化忌入本命父母宫凶向召回，b1125 锁）。
    const wins = getQizhengMonthlyEventWindows(qz, 1991, 2023) as Win[];
    const parent = wins.filter((w) => w.eventType === 'PARENT_EVENT');
    expect(parent.every((w) => w.probability < 0.5), '凶照产出窗必须凶向').toBe(true);
  });

  it('七政 2024：婚窗在场（3/4/5 月）；B1129 太岁应期收窄后 PREGNANCY 窗全无（甲辰不填实不三合亥宫）', () => {
    const wins = getQizhengMonthlyEventWindows(qz, 1991, 2024) as Win[];
    const mf = wins.filter((w) => w.eventType === 'MARRIAGE_FORMATION');
    expect(mf.some((w) => [3, 4, 5].includes(w.month ?? -1))).toBe(true);
    const pg = wins.filter((w) => w.eventType?.startsWith('PREGNANCY'));
    expect(pg.length).toBe(0);
  });

  it('八字月层：2023/2024 无 PARENT/婚窗（召回窄现状）；登记锁在台账', () => {
    const r23 = analyzeBaziMonthlyEvents({ chart: bazi, birthYear: 1991, year: 2023, dayunGanZhi: '', sex: 'female' }) as { yearlyWindows?: Win[] };
    const r24 = analyzeBaziMonthlyEvents({ chart: bazi, birthYear: 1991, year: 2024, dayunGanZhi: '', sex: 'female' }) as { yearlyWindows?: Win[] };
    const all = [...(r23.yearlyWindows ?? []), ...(r24.yearlyWindows ?? [])];
    expect(all.every((w) => w.eventType !== 'PARENT_EVENT')).toBe(true);
    expect(all.every((w) => w.eventType !== 'MARRIAGE_FORMATION')).toBe(true);
    const led = readFileSync(new URL('../../docs/问题发现台账.md', import.meta.url), 'utf-8');
    expect(led).toContain('B1109');
    expect(led).toContain('子女域月层特异性');
  });
});
