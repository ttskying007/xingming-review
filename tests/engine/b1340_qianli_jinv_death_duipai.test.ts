/**
 * B1340 锁：千里命稿妓女造死亡真值对拍（health 池 n=6 增补）
 *
 * 来源：docs/gj/txt/qianli_minggao.txt @84500 附近：
 * 妓女造（乙巳 己卯 乙卯 丙子）：「惟刻行壬运，又逢壬年，用神损伤，十一月且为
 * 壬子，一片汪洋，丙火歼灭，恐防其寿…是妓已于壬申岁冬，服毒旅邸。」
 *
 * 定锚：1905-03-17 子时（乙巳年卯月；1845 候选扫除；1905→壬申 1932 岁 27 合理）。
 * 互证：引擎 壬午@1932 ↔ 原文「刻行壬运」+「壬申年」双壬同至（运年互证）。
 *
 * 口径裁定：useTrueSolarTime:false 下四柱=乙巳 己卯 乙卯 丙子 与语证一致（权威）；
 * 默认真太阳时口径日柱漂移为丙辰（与语证不符，不采用）。
 *
 * 对拍：1932 qizheng HEALTH TP（火星过疾厄）；bazi HEALTH 同年缺席 = FN 诚实登记
 * （useTrueSolarTime:false 口径下 bazi 侧未召回 1932 死亡年）。
 *
 * health truth 池 n=6：1756/1809/1810/1746/1718/1932（+琼林 1786 FN）。
 * 标定维持 B1336 裁定：presence-only 无阈值化量，B1333 式标定不适用。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

// 模块级单次编译（历史命例全量 compile >30s）
const rep = compileFullReport('1905-03-17 00:00', 121.47, 31.23, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '女') as {
  baziChart: { year: { gan: string; zhi: string }; month: { gan: string; zhi: string }; day: { gan: string; zhi: string }; hour: { gan: string; zhi: string }; majorLucks: Array<{ ganzhi: string; startYear: number }> };
};
const events = collectReportEventWindows(rep as never, 40, { fromYear: 1906, toYear: 1940 }).flatMap((e) => e.events);
const p = (x: { gan: string; zhi: string }) => x.gan + x.zhi;

describe('B1340 千里命稿妓女造 1932 服毒亡真值对拍', () => {
  it('锁1：定锚四柱乙巳 己卯 乙卯 丙子+壬午@1932 双壬互证', () => {
    const b = rep.baziChart;
    expect(`${p(b.year)} ${p(b.month)} ${p(b.day)} ${p(b.hour)}`).toBe('乙巳 己卯 乙卯 丙子');
    expect(b.majorLucks.find((l) => l.ganzhi === '壬午')!.startYear).toBe(1932);
  });

  it('锁2：1932（壬申）qizheng HEALTH 在场（TP，火星疾厄）', () => {
    const hits = events.filter((w) => w.year === 1932 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('qizheng'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].evidence.join('')).toContain('疾厄');
  });

  it('锁3：1932 bazi HEALTH 缺席（FN 诚实登记——useTrueSolarTime:false 权威口径）', () => {
    const bazi1932 = events.filter((w) => w.year === 1932 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('bazi'));
    expect(bazi1932.length).toBe(0);
  });
});
