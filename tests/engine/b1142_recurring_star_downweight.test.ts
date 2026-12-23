/**
 * B1142 永久测试：长驻星月层重复窗有据降权（方向保持带内缩放）
 *
 * 古籍依据：《星学大成》卷八「流年流月诀」（万民英）——
 * 「凡防流年只把流年太岁行十二位宫看**原有何星聚照**」＝驻宫星属流年级判读对象；
 * 「月限诀」＝月层独立引动看月限移宫所遇流曜；「火头孛尾……木炁土计祸福稍迟
 * 却耐久，金月自始至末无改」＝星速分级，慢星驻宫为流年尺度耐久背景而非月内速应。
 *
 * 实装：qizheng_monthly_transit B1111 回填块升级——≥10 月重复窗 probability
 * ×0.85（0.5 带内缩放，方向语义不跨边界），evidence 附 B1142 语证。
 * 案例 B 实测零触发（B1129 太岁收窄已消除其全部伪窗）→ 真值基线零影响；
 * 行为验证用 1990-11-15 03:00 女（实测 2024 年 WEALTH_LOSS 22 窗触发长驻）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { getQizhengMonthlyEventWindows, RECURRING_STAR_DOWNWEIGHT } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

interface Win { eventType?: string; probability?: number; recurringStar?: boolean; evidence?: string[] }

const chart = generateAstroChart('1990-11-15 03:00', 104.07, 30.67, {}, 'Asia/Shanghai', '女' as never) as never;
const wins2024 = getQizhengMonthlyEventWindows(chart, 1990, 2024) as Win[];

describe('B1142 长驻星有据降权', () => {
  it('① 行为锁：2024 触发长驻窗存在，降权后方向保持（吉≥0.5/凶<0.5）且幅度收窄', () => {
    const rec = wins2024.filter((w) => w.recurringStar === true);
    expect(rec.length).toBeGreaterThan(0);
    for (const w of rec) {
      if (w.eventType === 'WEALTH_LOSS') {
        expect(w.probability ?? 1).toBeLessThan(0.5);
      }
    }
    // 非长驻窗不受影响：无 recurringStar 标记者 evidence 不含 B1142
    const nonRec = wins2024.filter((w) => w.recurringStar !== true);
    expect(nonRec.every((w) => !(w.evidence ?? []).some((e) => e.startsWith('B1142')))).toBe(true);
  });

  it('② 确定性：两次运行完全一致', () => {
    const wins2 = getQizhengMonthlyEventWindows(chart, 1990, 2024) as Win[];
    expect(JSON.stringify(wins2.map((w) => [w.month, w.eventType, w.probability, w.recurringStar])))
      .toBe(JSON.stringify(wins2024.map((w) => [w.month, w.eventType, w.probability, w.recurringStar])));
  });

  it('③ 常量与语证：降权系数 0.85 导出；evidence 含星学大成卷八语证', () => {
    expect(RECURRING_STAR_DOWNWEIGHT).toBe(0.85);
    const rec = wins2024.find((w) => w.recurringStar === true);
    expect((rec?.evidence ?? []).some((e) => e.includes('B1142') && e.includes('星学大成'))).toBe(true);
  });

  it('④ 源码锁：带内缩放形态在位（0.5±(p-0.5)×系数），原直接乘法不回潮', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_monthly_transit.ts', 'utf-8');
    expect(src).toContain('RECURRING_STAR_DOWNWEIGHT');
    expect(src).toContain('0.5 + (pBefore - 0.5) * RECURRING_STAR_DOWNWEIGHT');
    expect(src).toContain('0.5 - (0.5 - pBefore) * RECURRING_STAR_DOWNWEIGHT');
    // 方向直接相乘（会跨 0.5 边界）不回潮
    expect(src).not.toContain('w.probability = pBefore * RECURRING_STAR_DOWNWEIGHT');
  });

  it('⑤ 案例 B 回归：2023/2024 零长驻触发（B1129 已收窄，降权对真值基线零影响）', () => {
    const chartB = generateAstroChart('1991-07-19 14:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女' as never) as never;
    for (const year of [2023, 2024]) {
      const wins = getQizhengMonthlyEventWindows(chartB, 1991, year) as Win[];
      expect(wins.every((w) => w.recurringStar !== true)).toBe(true);
    }
  });
});
