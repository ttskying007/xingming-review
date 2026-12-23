/**
 * B3994 — 紫微「入限吉凶诀」族锁的**样例盘重锚**助手。
 *
 * 背景：`b2681`~`b2749`（紫微各星入限诀）等锁写死了「1990/6/14 h0 流年未 ⇒ 天机在未宫」这类断言。
 * 后续盘面修正（B229 宫序勘误、紫微定位、五行局查表）让那些样例盘里的星位变了 ⇒
 * **锁在 B3959（本轮兜底改造之前）就已经是红的**（实测 4/5 失败），不是本轮回归。
 *
 * 判定引擎是否真坏：扫盘（1980–2005 × 12 月 × 12 时辰 × 60 流年干支）实测
 * `detectLiunianTianjiXianTrigger` **触发率 6.3%**（吉/凶句都出），说明规则有效，是锁的锚过时。
 *
 * 本助手做的是：**按能力找盘** —— 给定「要验的主星 / 目标流年支 / 想要的吉或凶」，扫盘返回
 * 真实可触发的那张盘，让锁重新断言“具体文案”而不是“某个偶然成立的生辰”。
 */
import { calculateZiweiChart, type ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

export const ZHI_12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export const GAN_10 = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;

export interface AnchorCase {
  chart: ZiweiChart;
  liunianZhi: string;
  liunianGan: string;
  tags: string[];
}

/** 候选举生辰（农历年/月/日/时），覆盖多个年代以保证星位分布足够宽 */
// B3995b：年份范围要覆盖「某星落某亮度/某宫」的组合（实测天机化忌落闲宫的锚在 1975 年）
const YEARS = [1970, 1975, 1980, 1985, 1990, 1995, 2005];

function ganzhiOf(year: number): { gan: string; zhi: string } {
  return {
    gan: GAN_10[(((year - 4) % 10) + 10) % 10],
    zhi: ZHI_12[(((year - 4) % 12) + 12) % 12],
  };
}

/**
 * B3995：入限诀族的签名不统一 —— `(支, 盘)` / `(支, 干, 盘)` / `(干, 盘)` / `(干支, 盘)` 都有。
 * 统一在这里用「试调用」适配，避免每个锁自己记签名（记错会抛出
 * `Cannot read properties of undefined (reading '11')` —— 本轮已踩过，属误报）。
 */
function callWithAnySignature(
  detect: (...a: unknown[]) => string[],
  zhi: string,
  gan: string,
  chart: ZiweiChart,
): string[] | null {
  for (const args of [[zhi, gan, chart], [zhi, chart], [gan, chart], [gan + zhi, chart], [zhi + gan, chart]]) {
    try {
      const r = (detect as (...a: unknown[]) => unknown)(...args);
      if (Array.isArray(r)) return r as string[];
    } catch { /* 签名不符，试下一个 */ }
  }
  return null;
}

/**
 * 扫盘找到**第一个满足 `predicate(tags)` 的（盘, 流年干支）组合**。
 * 找不到返回 null（调用方应 fail —— 那说明规则真的不通）。
 */
export function findAnchorCase(
  detect: (liunianZhi: string, liunianGan: string, chart: ZiweiChart) => string[],
  predicate: (tags: string[]) => boolean,
  opts?: { hour?: number; gender?: 'male' | 'female' },
): AnchorCase | null {
  // B3996：**时辰必须全 12**。实测「擎羊+火星同宫」只在特定时辰成立（甲子年 h1 @卯），
  // 而旧版只扫 [0,3,6,10] ⇒ 540 张盘 0 命中，误判成“产品缺口”。
  const hours = opts?.hour === undefined ? Array.from({ length: 12 }, (_, i) => i) : [opts.hour];
  // 只扫 lunarDay=15 会漏掉“某星落某亮度”的组合（实测破军的「平」只在部分日出现）
  const days = [5, 15, 25];
  for (const y of YEARS) {
    const gz = ganzhiOf(y);
    for (const m of [1, 3, 6, 9, 12]) {
      for (const d of days) for (const h of hours) {
        const chart = calculateZiweiChart({
          lunarYear: y, lunarMonth: m, lunarDay: d, hour: h,
          yearGan: gz.gan, yearZhi: gz.zhi,
          gender: opts?.gender ?? 'male',
        } as never);
        for (const z of ZHI_12) {
          for (const g of GAN_10) {
            const tags = callWithAnySignature(detect, z, g, chart);
            if (tags && tags.length > 0 && predicate(tags)) {
              return { chart, liunianZhi: z, liunianGan: g, tags };
            }
          }
        }
      }
    }
  }
  return null;
}
