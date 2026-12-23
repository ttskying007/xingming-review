/**
 * B2575 锁：喜用忌四维用神·调候维度穷通宝鉴真值对拍（A 方向·FN/FP 审计）
 *
 * 方法：真实排盘 4 例（日干×月支由万年历定，非虚构）直调 getQiongtongYongShen +
 * analyzeYongShenDims 对拍：
 *   辛金午月 → QT 壬主己辅 → dims 调候=水(壬)/土(己) ✓
 *   庚金子月 → QT 丁主甲辅 → dims 调候=火(丁)/木(甲) ✓
 *   壬水申月 → QT 戊主丁辅 → dims 调候=土(戊)/火(丁) ✓
 *   庚金申月 → QT 丁主甲辅 → dims 调候=火(丁)/木(甲) ✓
 * 融合逻辑（buildTiaohouDim）：th.applicable 主推 + QT secondaryYongShen 辅补，
 * 五行映射 getElement(干) 与主用神一致——4/4 通过零 FN/FP。
 *
 * 锁：①QT 表 4 例主/辅存续；②dims 调候五行与 QT 主/辅一致；③辅用补充进 desc。
 */
import { describe, expect, it } from 'vitest';
import { getQiongtongYongShen } from '../../src/engine/bazi/bazi_qiongtong.ts';
import { analyzeYongShenDims } from '../../src/engine/bazi/bazi_yongshen.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine.ts';

describe('B2575 调候维度穷通宝鉴对拍锁', () => {
  const cases: Array<{ dt: string; dayGan: string; monthZhi: string; primary: string; secondary: string; expectEls: string[] }> = [
    { dt: '1990-06-15T12:00:00', dayGan: '辛', monthZhi: '午', primary: '壬', secondary: '己', expectEls: ['水', '土'] },
    { dt: '1992-12-20T12:00:00', dayGan: '庚', monthZhi: '子', primary: '丁', secondary: '甲', expectEls: ['火', '木'] },
    { dt: '1988-08-25T12:00:00', dayGan: '壬', monthZhi: '申', primary: '戊', secondary: '丁', expectEls: ['土', '火'] },
    { dt: '1994-09-01T12:00:00', dayGan: '庚', monthZhi: '申', primary: '丁', secondary: '甲', expectEls: ['火', '木'] },
  ];

  it('QT 表 4 例主/辅存续（穷通宝鉴口径）', () => {
    for (const c of cases) {
      const qt = getQiongtongYongShen(c.dayGan, c.monthZhi);
      expect(qt, `${c.dayGan}${c.monthZhi}`).toBeTruthy();
      expect(qt!.primaryYongShen).toBe(c.primary);
      expect(qt!.secondaryYongShen).toBe(c.secondary);
    }
  });

  it('dims 调候五行与 QT 主/辅一致（4/4 零 FN/FP）', () => {
    for (const c of cases) {
      const chart = generateAstroChart(c.dt, 116.4, 39.9, 'XMSY_V1_GUJI' as never, 'Asia/Shanghai', '男', '未婚');
      const baziChart = (chart as unknown as { bazi: BaziChart }).bazi;
      expect(baziChart.day.gan).toBe(c.dayGan);
      expect(baziChart.month.zhi).toBe(c.monthZhi);
      const dims = analyzeYongShenDims(baziChart, calculateBaziScoring(baziChart));
      const th = dims.find(d => d.key === 'tiaohou');
      expect(th, '调候维度').toBeTruthy();
      for (const el of c.expectEls) {
        expect(th!.yongShen).toContain(el);
      }
    }
  });

  it('辅用补充进 desc（穷通宝鉴出处可读）', () => {
    const chart = generateAstroChart('1990-06-15T12:00:00', 116.4, 39.9, 'XMSY_V1_GUJI' as never, 'Asia/Shanghai', '男', '未婚');
    const baziChart = (chart as unknown as { bazi: BaziChart }).bazi;
    const dims = analyzeYongShenDims(baziChart, calculateBaziScoring(baziChart));
    const th = dims.find(d => d.key === 'tiaohou')!;
    expect(th.desc).toContain('穷通宝鉴辅以己');
  });
});
