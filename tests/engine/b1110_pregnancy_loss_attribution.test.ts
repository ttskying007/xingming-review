/**
 * B1110 永久测试：案例 B 2024 子女域 PREGNANCY_LOSS ×12 归因锁
 *
 * B1109 发现：七政月层 2024 PREGNANCY_LOSS 12/12 月（真值成功生子）。
 * B1110 归因探针（computeMonthlyHits 男女宫明细）：
 *   - 土星全年驻男女宫（慢行星 ~1 宫/年，天文事实非 bug）；
 *   - 太阴每月过宫作伴曜 → B307「同日同宫 ≥2 颗」门槛月月满足；
 *   - 凶照翻转（B531）→ 每月 1 个 PREGNANCY_LOSS。
 * 判据本身有据（土计凶照男女宫主子息迟滞）；缺口在月层无「长驻星
 * 流年级状态」区分——月层重复计数，P2 登记（修复待设计裁决+依据）。
 *
 * 本锁固化归因事实：土星男女宫 12 月在场 + 每月伴曜非空。
 */
import { describe, it, expect } from 'vitest';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { computeMonthlyHits } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

describe('B1110 PREGNANCY_LOSS ×12 归因锁（土星长驻男女宫 × 太阴伴曜）', () => {
  const chart = generateAstroChart('1991-07-19 14:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女' as never) as never;

  it('土星 2024 全年 12 月驻男女宫且凶照', () => {
    let months = 0;
    for (let m = 1; m <= 12; m++) {
      const hit = (computeMonthlyHits(chart, 2024, m) as Array<{ star: string; house: string; effect: string; companions: string[] }>)
        .find((h) => h.star === '土星' && h.house === '男女');
      if (hit) { months++; expect(hit.effect).toBe('inauspicious'); }
    }
    expect(months).toBe(12);
  });

  it('每月土星男女宫命中均带伴曜（B307 汇聚门槛月月满足）', () => {
    for (let m = 1; m <= 12; m++) {
      const hit = (computeMonthlyHits(chart, 2024, m) as Array<{ star: string; house: string; companions: string[] }>)
        .find((h) => h.star === '土星' && h.house === '男女');
      expect(hit).toBeDefined();
      expect(hit!.companions.length).toBeGreaterThan(0);
      expect(hit!.companions).toContain('太阴');
    }
  });
});
