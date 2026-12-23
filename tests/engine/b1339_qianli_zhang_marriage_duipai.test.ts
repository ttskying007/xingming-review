/**
 * B1339 锁：千里命稿张君造婚域真值对拍（婚域古籍 truth 首批）
 *
 * 来源：docs/gj/txt/qianli_minggao.txt @92200 附近：
 * 张君造（辛丑 辛丑 丁酉 丙午），韦千里评：「四岁庚子…廿四戊戌…及至二十四岁，
 * 识同学某女士，由恋爱而成婚…谍於庚午年，女忽弱於博弈…由高楼跳下而坠死於非命。」
 *
 * 定锚：1902-01-14 午时（辛丑年丑月；1841/1961 候选扫除）。
 * 互证：引擎起运 庚子@1905 = 4 岁 ↔ 原文「四岁庚子」直接互证；
 *       戊戌@1925 涵 24 岁（1925/1926）与庚午 1930。
 *
 * 对拍：
 * - 成婚（24 岁，虚/周岁 1925-1926 边界两可）：1925 MARRIAGE_FORMATION bazi+qizheng
 *   双系在场、1926 qizheng 金星过夫妻在场 = TP（双年双系覆盖，边界注记）。
 * - 庚午 1930 妻坠亡：MARRIAGE_CONFLICT（bazi 婚恋通道活跃）在场 = 语义最近命中
 *   （域族级 TP——婚变方向正确）；「配偶死亡」精细事件类型引擎词表不存在
 *   = 诚实登记词表缺口（实装需先立语证，参照 B1243 红线）。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1902-01-14 12:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as {
  baziChart: { majorLucks: Array<{ ganzhi: string; startYear: number }> };
};
const events = collectReportEventWindows(rep as never, 40, { fromYear: 1906, toYear: 1981 }).flatMap((e) => e.events);

describe('B1339 千里命稿张君造婚域真值对拍', () => {
  it('锁1：定anchor四柱起运——庚子@1905（四岁）与原文互证', () => {
    expect(rep.baziChart.majorLucks.find((l) => l.ganzhi === '庚子')!.startYear).toBe(1905);
    expect(rep.baziChart.majorLucks.find((l) => l.ganzhi === '戊戌')!.startYear).toBe(1925);
  });

  it('锁2：成婚真值（24 岁 1925/1926）MARRIAGE_FORMATION 双年覆盖（TP）', () => {
    const m1925 = events.filter((w) => w.year === 1925 && w.eventType === 'MARRIAGE_FORMATION');
    const m1926 = events.filter((w) => w.year === 1926 && w.eventType === 'MARRIAGE_FORMATION');
    expect(m1925.length).toBeGreaterThan(0);
    expect(m1925.some((w) => w.sourceSystems?.includes('bazi'))).toBe(true);
    expect(m1926.some((w) => w.sourceSystems?.includes('qizheng'))).toBe(true);
  });

  it('锁3：庚午 1930 妻坠亡——MARRIAGE_CONFLICT 语义最近命中（域族级 TP）+配偶死亡词表缺口诚实注记', () => {
    const mc = events.filter((w) => w.year === 1930 && w.eventType === 'MARRIAGE_CONFLICT');
    expect(mc.length).toBeGreaterThan(0);
    expect(mc.some((w) => w.sourceSystems?.includes('bazi'))).toBe(true);
    // 诚实化断言：引擎婚域词表无配偶死亡类型（如有则本锁需升级为精确 TP 检验）
    const types = new Set(events.map((w) => w.eventType));
    expect([...types].some((t) => /SPOUSE_DEATH|SPOUSE_LOSS/.test(t))).toBe(false);
  });
});
