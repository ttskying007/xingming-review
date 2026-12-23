/**
 * B961 永久测试：八字流月「节气月」语义勘正 + 格局转换评分诚实标注
 *
 * 审计（红线 5 合规扫描：含「近似/估算/简化」表述但缺诚实标注的模块）：
 *   33 个文件命中该扫描，逐个核查后绝大多数属**已用其它措辞说明**（「局限」「原理注释」
 *   「B326 休眠孤库标注」「降级路径已在报告注明」等）✓；仅两处确需修正：
 *     ① `bazi_liuyue.LiuyueAnalysis.month` 注释写「农历近似」✗——实际由**五虎遁月**
 *        按 **节气月** 推出（`month=1` 即寅月/立春起，`MONTH_ZHI[0]='寅'`），与农历月无关；
 *        错误注释会误导消费方按农历月解释。
 *     ② `pattern_transition.estimateScoreChange` 为**开发者标定启发式**（转换类型×格局
 *        等级折算分值），原文无红线 5 标注 ✗。
 *
 * 修复：① 勘正 `month` 字段注释为节气月序并注明与五虎遁同序；② 为 `estimateScoreChange`
 * 补开发者标定注记（非古籍数值、仅用于排序/演示）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeLiuyue } from '../../src/engine/bazi/bazi_liuyue.ts';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine.ts';
import { TIANGAN } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 最小盘：仅需日主与年干（五虎遁以年干定正月天干） */
function mkChart(yearGan: string, dayGan: string): BaziChart {
  return {
    year: { gan: yearGan, zhi: '子' }, month: { gan: '甲', zhi: '寅' },
    day: { gan: dayGan, zhi: '子' }, hour: { gan: '甲', zhi: '子' },
    luckDirection: '顺', luckStartAge: 1, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B961 流月「节气月」语义', () => {
  it('month 注释已勘正为节气月序（非农历月）', () => {
    const s = read('src/engine/bazi/bazi_liuyue.ts');
    expect(s).toContain('节气月');
    expect(s).toContain('五虎遁');
    expect(s).not.toContain('月份（1-12，农历近似）');
  });

  it('行为：12 个流月按节气月序（1=寅月）且天干合五虎遁', () => {
    // 五虎遁以**流年天干**定正月（甲己之年丙作首）：2025 → 乙年 → 正月天干 = (2*1+2)%10 = 4 → 戊
    const arr = analyzeLiuyue(mkChart('甲', '甲') as never, 2025);
    expect(arr.length, '应产出 12 个流月').toBe(12);
    expect(arr[0].month).toBe(1);
    expect(arr[0].monthGanZhi).toBe('戊寅');
    expect(arr[11].month).toBe(12);
    expect(arr[11].monthGanZhi).toBe('己丑');
    for (let i = 0; i < 12; i++) {
      expect(arr[i].monthGanZhi[0], `第${i + 1}月天干`).toBe(TIANGAN[(4 + i) % 10]);
    }
  });
});

describe('B961 格局转换评分诚实标注', () => {
  it('estimateScoreChange 已补开发者标定注记（红线 5）', () => {
    const s = read('src/engine/pattern_transition.ts');
    expect(s).toContain('开发者标定');
    expect(s).toContain('红线 5');
    expect(s).toContain('非古籍数值');
  });
});

describe('B961 红线 5 合规扫描（防回归）', () => {
  it('三系范围内含近似表述的关键文件均带说明性标注', () => {
    const files = [
      'src/engine/bazi/bazi_reverse_birth.ts',      // 「局限：…近似」+ 说明
      'src/engine/bazi/bazi_sishi_wangxiang.ts',    // 「段长…近似（节气月长 29.4~31.4 天…）」
      'src/engine/siyu_verification.ts',            // 降级近似 + 报告注明
      'src/engine/fortune_engine.ts',               // 「简化版阳历→农历近似」+ B556/B589 注
      'src/engine/bazi/bazi_daily_window.ts',       // B326 休眠孤库诚实标注 + 近似原理
    ];
    for (const f of files) {
      const s = read(f);
      expect(
        /局限|诚实|标注|注记|休眠|B\d{3}|简化版|原理|降级|approximate|体检/.test(s),
        `${f} 缺说明性标注`,
      ).toBe(true);
    }
  });
});
