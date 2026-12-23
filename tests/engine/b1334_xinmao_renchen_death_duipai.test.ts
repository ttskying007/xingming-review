/**
 * B1334 锁：滴天髓辛卯造/壬辰造年级死亡真值对拍（health 域 TP 池扩至 n=3）
 *
 * 来源：docs/gj/txt/ditiansui_chanwei_clean.txt @58388/@63168 附近：
 * ① 辛卯造（辛卯 戊戌 丙辰 己亥）：「甲午运木死于午，合巳化土，丁外艰；
 *    己巳年又冲去亥水，不禄。」定锚 1771-10-26 亥时（1651/1711 候选无解）。
 *    引擎大运 甲午@1807 涵 1809 己巳 ↔ 原文「甲午运…己巳年」直接互证。
 * ② 壬辰造（壬辰 壬子 壬子 癸卯）：「交丙运庚午年，水火交战而亡。」
 *    定锚 1772-12-15 卯时（1650-1850 唯一壬辰年子月壬子日）。
 *    引擎大运 丙辰@1809 涵 1810 庚午 ↔ 原文「交丙运庚午年」直接互证。
 *
 * 对拍结果：
 * - 1809（己巳）bazi HEALTH_EVENT 在场 = TP（域族级）；语义注记：证据为驿马/意外血光，
 *   真值为病亡（不禄）——域族命中、机理语义粗位，诚实登记。
 * - 1810（庚午）qizheng HEALTH_EVENT 在场 = TP（月孛过疾厄）。
 * - health 域 truth 池：TP n=3（风疾 1756、辛卯 1809、壬辰 1810）+ 琼林 1786 亡年 FN。
 * - FP 面口径（同 B1333 科名星标定结论）：两轴 HEALTH 年密度 ~59%/61%——health 族
 *   亦为通道级信号，不可作年级判别器；truth 池 n=3 不足以开标定，继续积累。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

function eventsOf(iso: string, hourStr: string, fromYear: number, toYear: number) {
  const rep = compileFullReport(`${iso} ${hourStr}`, 114.3, 30.6, {
    useTrueSolarTime: false,
  } as never, 'Asia/Shanghai', '男');
  return {
    rep,
    events: collectReportEventWindows(rep as never, 40, { fromYear, toYear }).flatMap((e) => e.events),
  };
}

// 模块级单次编译（历史命例全量 compile >30s，防默认 testTimeout）
const XINMAO = eventsOf('1771-10-26', '22:00', 1772, 1851);
const RENCHEN = eventsOf('1772-12-15', '06:00', 1773, 1852);

describe('B1334 辛卯造/壬辰造死亡年级真值对拍', () => {
  it('锁1：辛卯造大运甲午@1807 与原文「甲午运…己巳年不禄」互证', () => {
    const lucks = (XINMAO.rep as { baziChart: { majorLucks: Array<{ ganzhi: string; startYear: number }> } }).baziChart.majorLucks;
    expect(lucks.find((l) => l.ganzhi === '甲午')!.startYear).toBe(1807);
    expect(lucks.find((l) => l.ganzhi === '癸巳')!.startYear).toBe(1817); // 己巳 1809 < 癸巳起
  });

  it('锁2：辛卯造 1809（己巳）不禄真值年 bazi HEALTH 在场（TP，域族级+语义粗位注记）', () => {
    const hits = XINMAO.events.filter((w) => w.year === 1809 && w.eventType === 'HEALTH_EVENT');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((w) => w.sourceSystems?.includes('bazi'))).toBe(true);
  });

  it('锁3：壬辰造大运丙辰@1809 与原文「交丙运庚午年亡」互证', () => {
    const lucks = (RENCHEN.rep as { baziChart: { majorLucks: Array<{ ganzhi: string; startYear: number }> } }).baziChart.majorLucks;
    expect(lucks.find((l) => l.ganzhi === '丙辰')!.startYear).toBe(1809);
  });

  it('锁4：壬辰造 1810（庚午）亡年 qizheng HEALTH 在场（TP，月孛疾厄）', () => {
    const hits = RENCHEN.events.filter((w) => w.year === 1810 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('qizheng'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].evidence.join('')).toContain('疾厄');
  });
});
