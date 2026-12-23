/**
 * B1783 蒋介石造对拍（参照 b1777 模式）：
 * 生 1887-10-31（浙江奉化 121.41E/29.66N，时辰不详取午时）
 * 四柱 丁亥 庚戌 己巳 庚午（权威命例记载一致 = TP）
 * 起运 己酉@1895 …丙午@1925（1926 北伐恰入丙午运）
 * 事件域：1926 北伐总司令 / 1927 南京建政 / 1936 西安事变 CAREER 全缺席 = FN 诚实登记（锁3 显式锁定防静默变绿，静默年阈值调优后应翻转并同步删锁）。
 * 空年（设计口径三带内）：1909,1913,1914,1923,1926,1935,1936,1950,1959,1964,1969。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

const rep = await compileFullReport('1887-10-31 12:00', 121.41, 29.66, { useTrueSolarTime: true }) as any;
const bc = rep.baziChart;
const gz = (p: any) => `${p.gan}${p.zhi}`;
const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : [];
const careerYears = evs.filter((e) => /CAREER/.test(String(e.type ?? e.eventType))).map((e) => e.year ?? e.lunarYear);

describe('B1783 蒋介石造对拍', () => {
  it('锁1 四柱 丁亥 庚戌 己巳 庚午（TP）', () => {
    expect(gz(bc.year)).toBe('丁亥');
    expect(gz(bc.month)).toBe('庚戌');
    expect(gz(bc.day)).toBe('己巳');
    expect(gz(bc.hour)).toBe('庚午');
  });

  it('锁2 起运链 含 丙午@1925（北伐前一年交运）', () => {
    const l = (bc.majorLucks ?? []).find((x: any) => x.startYear === 1925);
    expect(l?.ganzhi).toBe('丙午');
  });

  it('锁3 1926/1927/1936 CAREER 缺席 FN 显式锁（修复后应翻转并删锁）', () => {
    for (const y of [1926, 1927, 1936]) {
      expect(careerYears).not.toContain(y);
    }
  });

  it('锁4 静默年集合登记（设计口径三带内）', () => {
    const empty: number[] = [];
    for (let y = 1895; y <= 1975; y++) {
      if (!evs.some((e) => (e.year ?? e.lunarYear) === y)) empty.push(y);
    }
    expect(empty).toEqual([1909, 1913, 1914, 1923, 1926, 1935, 1936, 1950, 1959, 1964, 1969]);
  });
});
