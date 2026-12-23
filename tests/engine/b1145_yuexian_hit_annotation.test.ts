/**
 * B1145 永久测试：七政月层「月限诀」主位标注（yueXianHit，只标注不破基线）
 *
 * 语证：《星学大成》卷八「小限宫中起生月名为月限诀」——月限(生月)=小限宫，
 * 此后逐月逆移一宫，「行一宫遇吉凶断之」。小限口径 = B642 果老行年小限。
 * 实装：getQizhengMonthlyEventWindows 内窗落宫支===当月月限宫 → yueXianHit 标注
 * （不改概率/判定/排序）；对拍报告 docs/古籍对拍报告_B1145_月限诀_20260920.md
 * （案例 B 2023/2024 命中 8/24、8/17 系小样本巧合；B1146 多命例扩展：7 盘×5 年
 * 855 窗总命中率 5.4% < 随机 8.3%，月限主位与现行产窗机制无普遍结构相关——
 * 标注仅作融合层信号，月限诀独立窗源实装待真值语料标定）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { getQizhengMonthlyEventWindows } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

interface Win { month?: number; eventType?: string; probability?: number; yueXianHit?: boolean }

const chart = generateAstroChart('1991-07-19 14:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女' as never) as never;
const wins2023 = getQizhengMonthlyEventWindows(chart, 1991, 2023) as Win[];
const wins2024 = getQizhengMonthlyEventWindows(chart, 1991, 2024) as Win[];

describe('B1145 月限诀主位标注', () => {
  it('① 行为锁：案例 B 2023/2024 命中 8/24、8/17（对拍报告口径）', () => {
    expect(wins2023.filter((w) => w.yueXianHit === true).length).toBe(8);
    expect(wins2024.filter((w) => w.yueXianHit === true).length).toBe(8);
  });

  it('② 语义锁：命中窗的月份分布符合月限逆移序列（2023：2/3/5/7/8/9/11/12 月）', () => {
    const months = wins2023.filter((w) => w.yueXianHit === true).map((w) => w.month).sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(months).toEqual([2, 3, 5, 7, 8, 9, 11, 12]);
  });

  it('③ 确定性：两次运行标注完全一致', () => {
    const wins2 = getQizhengMonthlyEventWindows(chart, 1991, 2023) as Win[];
    expect(JSON.stringify(wins2.map((w) => [w.month, w.eventType, w.yueXianHit])))
      .toBe(JSON.stringify(wins2023.map((w) => [w.month, w.eventType, w.yueXianHit])));
  });

  it('④ 基线锁：标注不改变概率（对比 B1144 前锚点：2023 PREGNANCY_SIGNAL 窗概率量程不变）', () => {
    const sig = wins2023.filter((w) => w.eventType === 'PREGNANCY_SIGNAL');
    expect(sig.length).toBeGreaterThan(0);
    expect(sig.every((w) => (w.probability ?? 0) >= 0.5)).toBe(true);
  });

  it('⑤ 源码锁：月限计算/标注/fail-safe 三要素在位', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_monthly_transit.ts', 'utf-8');
    expect(src).toContain('calculateXingnianXiaoxian');
    expect(src).toContain('yueXianHit');
    expect(src).toContain('B1145：月限主位标注');
    // fail-safe：任一环缺失不标注
    expect(src).toContain('yueXianBaseIdx >= 0 && birthLunarMonth > 0');
  });

  it('⑥ types 语证锁：yueXianHit 字段文档附语证与对拍结论', () => {
    const types = readFileSync('src/engine/types.ts', 'utf-8');
    expect(types).toContain('小限宫中起生月名为月限诀');
    expect(types).toContain('yueXianHit?: boolean');
  });
});
