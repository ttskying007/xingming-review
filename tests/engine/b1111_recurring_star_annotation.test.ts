/**
 * B1111 永久测试：长驻星月层重复标注（recurringStar）
 *
 * 依据：果老星宗「镇星大约二十八月一宫」、星学大成「土星大约一年一宿
 * 二十八年一周天」——慢行星驻宫属流年尺度；同年同（星,宫,事件型）月窗
 * ≥10 → 流年驻宫月度重复采样，诚实标注。B1142 升级为有据降权（
 * 《星学大成》卷八流年流月诀，方向保持带内缩放）；本文件保留判定/方向/
 * 确定性锁；降权行为锁见 b1142。
 */
import { describe, it, expect } from 'vitest';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { getQizhengMonthlyEventWindows } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

interface Win { eventType?: string; probability?: number; recurringStar?: boolean; evidence?: string[] }

describe('B1111 长驻星月层重复标注（B1142 后保留判定/方向/确定性锁）', () => {
  const chart = generateAstroChart('1991-07-19 14:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女' as never) as never;
  const wins2024 = getQizhengMonthlyEventWindows(chart, 1991, 2024) as Win[];
  const wins2023 = getQizhengMonthlyEventWindows(chart, 1991, 2023) as Win[];

  it('案例 B 2024：B1129 太岁应期收窄后 PREGNANCY 窗全无（甲辰不填实不三合亥宫）', () => {
    const pg = wins2024.filter((w) => w.eventType?.startsWith('PREGNANCY'));
    expect(pg.length).toBe(0);
  });

  it('案例 B 2023（癸卯三合吊起亥宫应期年）：9 窗在场且 <10 阈值不触发长驻标注', () => {
    const pg = wins2023.filter((w) => w.eventType?.startsWith('PREGNANCY'));
    expect(pg.length).toBe(9);
    expect(pg.every((w) => w.recurringStar !== true)).toBe(true);
    expect(pg.every((w) => !(w.evidence ?? []).some((e) => e.startsWith('B1111')))).toBe(true);
  });

  it('B1111 标注机制哨兵：≥10 阈值回填逻辑保留（源码级）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('node:fs') as typeof import('node:fs');
    const src = fs.readFileSync('src/engine/qizheng/qizheng_monthly_transit.ts', 'utf-8');
    expect(src).toContain('B1111 标注回填');
    expect(src).toContain('w.recurringStar = true');
  });

  it('非长驻窗不标注（2024 婚窗 3 月 recurringStar 非真）', () => {
    const mf = wins2024.filter((w) => w.eventType === 'MARRIAGE_FORMATION');
    expect(mf.some((w) => w.month === 3 && w.recurringStar !== true)).toBe(true);
  });

  it('方向/确定性锁：应期窗方向保持量程（吉向 ≥0.5/凶向 <0.5）且两次运行确定性一致', () => {
    const sig = wins2023.filter((w) => w.eventType === 'PREGNANCY_SIGNAL');
    const loss = wins2023.filter((w) => w.eventType === 'PREGNANCY_LOSS');
    expect(sig.length).toBeGreaterThan(0);
    expect(loss.length).toBeGreaterThan(0);
    expect(sig.every((w) => (w.probability ?? 0) >= 0.5)).toBe(true);
    expect(loss.every((w) => (w.probability ?? 1) < 0.5)).toBe(true);
    const wins2 = getQizhengMonthlyEventWindows(chart, 1991, 2023) as Win[];
    expect(JSON.stringify(wins2.map((w) => [w.month, w.eventType, w.probability])))
      .toBe(JSON.stringify(wins2023.map((w) => [w.month, w.eventType, w.probability])));
  });
});
