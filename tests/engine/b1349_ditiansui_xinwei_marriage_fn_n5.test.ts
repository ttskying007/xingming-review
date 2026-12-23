/**
 * B1349 永久锁：滴天髓阐微·辛未 辛卯 乙未 戊寅（@34668）丁亥运对拍。
 * 语证：「一交丁亥，制煞会局，刑妻克子，破耗异常，犯事革名，忧郁而死」。
 * 判定：
 *   - 丁亥运@1842 在场；破耗=WEALTH_LOSS@1848 **TP（域级）**；革名=LEGAL_CONFLICT@1850
 *     + CAREER_BLOCK×4 **语义近域 TP（B1339 口径）**；
 *   - 刑妻=婚域负向**缺席 = FN（累计第 5 例，达标定评估门槛 n≥5）**。
 * 口径：useTrueSolarTime:false；锚点 1811-03-10 04:00（绍兴，嘉庆十六年）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

let rep: any;
beforeAll(async () => {
  rep = await compileFullReport('1811-03-10 04:00', 120.58, 30.0, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
}, 120_000);

describe('B1349 辛未乙未造丁亥运对拍锁', () => {
  it('锁1 定锚：四柱与语证逐字一致（辛未 辛卯 乙未 戊寅）', () => {
    const bc: any = rep.baziChart;
    const gz = (p: any) => `${p.gan}${p.zhi}`;
    expect(gz(bc.year)).toBe('辛未');
    expect(gz(bc.month)).toBe('辛卯');
    expect(gz(bc.day)).toBe('乙未');
    expect(gz(bc.hour)).toBe('戊寅');
  });

  it('锁2 丁亥运@1842 在场（第四步运）', () => {
    const lucks: any[] = rep.baziChart.majorLucks;
    const dh = lucks.find((l: any) => l.ganzhi === '丁亥');
    expect(dh).toBeTruthy();
    expect(dh.startYear).toBe(1842);
  });

  it('锁3 破耗/革名 TP：丁亥运内 WEALTH_LOSS + CAREER_BLOCK≥2 + LEGAL_CONFLICT 在场', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1842 && (e.year ?? e.lunarYear) <= 1851);
    expect(decade.some((e) => String(e.type ?? e.eventType) === 'WEALTH_LOSS' && e.direction === 'malefic')).toBe(true);
    expect(decade.filter((e) => String(e.type ?? e.eventType) === 'CAREER_BLOCK').length).toBeGreaterThanOrEqual(2);
    expect(decade.some((e) => String(e.type ?? e.eventType) === 'LEGAL_CONFLICT')).toBe(true);
  });

  it('锁4 FN 档案：丁亥运婚域负向缺席（刑妻；婚域负向累计第 5 例）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1842 && (e.year ?? e.lunarYear) <= 1851);
    const negMarriage = decade.filter((e) => {
      const t = String(e.type ?? e.eventType ?? '');
      return t.startsWith('MARRIAGE') && t !== 'MARRIAGE_FORMATION';
    });
    expect(negMarriage).toHaveLength(0); // FN 现状档案
    // 非空洞验证：婚域族过滤非空（1847 MARRIAGE_FORMATION 在场），排除锁体失效可能
    expect(decade.some((e) => String(e.type ?? e.eventType).startsWith('MARRIAGE'))).toBe(true);
  });
});
