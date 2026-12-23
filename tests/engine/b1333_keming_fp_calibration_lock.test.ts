/**
 * B1333 锁：七政科名星判据 FP 面标定（n=5 校准批，负结果诚实登记）
 *
 * 背景：B1324 实装科名星判据时挂起「FP 候选面（案例 A 15/41）收紧待 n≥5」。
 * B1330-B1332 科名 TP 池已达 n=5（案例 A 2002、状元 1756、知县 1726、丁酉 1817、甲午 1813），
 * 本批执行标定。
 *
 * 标定数据（6 轴全扫，逐月得地比）：docs/古籍对拍报告_B1333_科名星FP面标定.md
 * - 6 轴（案例 A + 5 古例）共 480 年，科名触发 279 年：TP 5 年 / FP 274 年（57%）。
 * - TP 年最大月得地比：1.00 / 1.00 / 0.87 / 1.00 / **0.63（甲午造 1813）**。
 * - FP 年最大月得地比：min 0.55 / med 0.97 / max 1.00——与 TP 完全重叠。
 * - 全部候选阈值（0.6-1.0、年触发月数 ≥2/3/4）均先杀 TP 再减 FP，无可分离阈值。
 *
 * **裁定（B1243/B1327 同构）**：科名星判据为「年面通道/背景信号」，不构成年级判别器；
 * 阈值 0.5（多数日）维持不动；域级 presence-only 用途维持；FP 面按此口径诚实登记。
 * 本锁为护栏：防止未来「收紧阈值」改动丢 TP（尤其 0.63 的甲午造 1813）。
 */
import { describe, expect, it } from 'vitest';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getQizhengMonthlyEventWindowsRange } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';
import { kemingMonthVerdict, type KemingDaySample } from '../../src/engine/qizheng/qizheng_keming_exam.ts';
import type { SystemVersionConfig } from '../../src/engine/types.ts';

const CFG = {
  useTrueSolarTime: false, sourceEdition: 'tongji', siyuAlgorithm: 'analysis',
  mansionSystem: 'classical', dayNightPrecision: 'civil',
} as unknown as SystemVersionConfig;

function kemingRatios(iso: string, y0: number, y1: number) {
  const chart = generateAstroChart(iso, 114.3, 30.6, CFG, 'Asia/Shanghai', '男');
  const monthly = getQizhengMonthlyEventWindowsRange(chart as never, 1984, y0, y1)
    .filter((w: { eventType: string }) => w.eventType === 'EXAM_CERTIFICATION');
  const byYear = new Map<number, number[]>();
  for (const w of monthly as Array<{ year: number; evidence?: string[] }>) {
    // B1413：双通道（科名/科甲）合并单窗后，比池须按通道收窄回 B1324 科名通道，
    // 否则本锁原语义（科名通道 TP 下界 0.63）被科甲星高得地比污染（1813 实测混入 0.833）
    const isKemingChannel = (w.evidence ?? []).join('').includes('定科名星');
    if (!isKemingChannel) continue;
    const m = (w.evidence ?? []).join('').match(/得地 (\d+)\/(\d+)/);
    if (!m) continue;
    if (!byYear.has(w.year)) byYear.set(w.year, []);
    byYear.get(w.year)!.push(+m[1] / +m[2]);
  }
  return byYear;
}

describe('B1333 科名星 FP 面标定（负结果护栏）', () => {
  it('锁1：甲午造 1813（TP）月得地比 max≈0.63 —— 任何阈值 >0.63 将丢失该真值（禁止收紧越过此点）', () => {
    const byYear = kemingRatios('1774-02-17 01:30', 1775, 1854);
    const rs = byYear.get(1813)!;
    expect(rs.length).toBeGreaterThan(0);
    expect(Math.max(...rs)).toBeLessThan(0.70); // TP 下界锚点
    expect(Math.max(...rs)).toBeGreaterThan(0.5); // 判据阈值 0.5 必须保留
  }, 120_000); // b2771：80 年推演实测 32-40s（chart 6-7s + range 27-40s），30s 默认超时击碎护栏锁；对拍族先例 120s（b1344/b1347/b1348/b1349/b1351）

  it('锁2：纯月判读边界（0.5 多数日）——0.5 恰好触发（保留现状的语义锚）', () => {
    const half: KemingDaySample[] = Array.from({ length: 30 }, (_, i) =>
      ({ lon: 95, retro: i >= 15 })); // 15/30 顺行得地
    expect(kemingMonthVerdict('木星', half).fire).toBe(true);
  });

  it('锁3：案例 A 2002（TP）科名触发在场（B1324 锁同构复核，标定后不回归）', () => {
    const byYear = kemingRatios('1984-12-10 10:00:00', 1985, 2025);
    expect(byYear.has(2002)).toBe(true);
    expect(Math.max(...byYear.get(2002)!)).toBeGreaterThan(0.9);
  });
});
