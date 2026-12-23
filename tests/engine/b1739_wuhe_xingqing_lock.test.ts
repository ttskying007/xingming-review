/**
 * B1739 五合性情释义锁（《三命通会》论十干合 @sanming_tonghui.txt L367-380）
 * 覆盖：五组表完备/双序对称/非五合负例/接线锁/敏感分支登记锁。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWuheXingqing } from '../../src/engine/bazi/bazi_wuhe_xingqing';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mk(dayGan: string, monthGan: string): BaziChart {
  return {
    year: { gan: '甲', zhi: '子', hiddenGans: [] },
    month: { gan: monthGan, zhi: '寅', hiddenGans: [] },
    day: { gan: dayGan, zhi: '午', hiddenGans: [] },
    hour: { gan: '庚', zhi: '申', hiddenGans: [] },
  } as unknown as BaziChart;
}

describe('B1739 五合性情（《三命通会》论十干合）', () => {
  it('五组表完备：中正/仁义/威制/淫慝/无情', () => {
    expect(assessWuheXingqing(mk('甲', '己'))?.name).toBe('中正之合');
    expect(assessWuheXingqing(mk('乙', '庚'))?.name).toBe('仁义之合');
    expect(assessWuheXingqing(mk('丙', '辛'))?.name).toBe('威制之合');
    expect(assessWuheXingqing(mk('丁', '壬'))?.name).toBe('淫慝之合');
    expect(assessWuheXingqing(mk('戊', '癸'))?.name).toBe('无情之合');
  });

  it('双序对称：己日甲月/庚日乙月均可', () => {
    expect(assessWuheXingqing(mk('己', '甲'))?.pair).toBe('甲己');
    expect(assessWuheXingqing(mk('庚', '乙'))?.pair).toBe('乙庚');
  });

  it('性情句原文摘句锁', () => {
    expect(assessWuheXingqing(mk('甲', '己'))?.reading).toContain('尊崇重大');
    expect(assessWuheXingqing(mk('乙', '庚'))?.reading).toContain('果敢有守');
    expect(assessWuheXingqing(mk('丙', '辛'))?.reading).toContain('仪表威肃');
    expect(assessWuheXingqing(mk('丁', '壬'))?.reading).toContain('多情易动');
    expect(assessWuheXingqing(mk('戊', '癸'))?.reading).toContain('或好或丑');
  });

  it('非五合日干月干→null', () => {
    expect(assessWuheXingqing(mk('甲', '庚'))).toBeNull();
    expect(assessWuheXingqing(mk('丙', '壬'))).toBeNull();
  });

  it('敏感分支登记锁：女命/婚配/死绝带煞分支不入 reading', () => {
    for (const g of [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']] as const) {
      const r = assessWuheXingqing(mk(g[0], g[1]));
      expect(r?.reading).not.toContain('妇人');
      expect(r?.reading).not.toContain('娶');
      expect(r?.reading).not.toContain('死绝');
      expect(r!.registeredExclusions.length).toBeGreaterThan(0);
    }
    // 丁壬女命分支在 exclusions 明确登记
    expect(assessWuheXingqing(mk('丁', '壬'))!.registeredExclusions.join()).toContain('女命敏感句红线');
  });

  it('B1739 接线锁：comprehensive_report personality 附注', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_comprehensive_report.ts', import.meta.url), 'utf-8');
    expect(src).toContain("import { assessWuheXingqing } from './bazi_wuhe_xingqing.ts'");
    expect(src).toContain('相合为');
    expect(src).toContain('《三命通会》');
  });
});
