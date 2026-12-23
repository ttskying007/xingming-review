/**
 * B1336 锁：辛丑造/壬寅造年级死亡真值对拍（health 域 truth 池 n=5 闭合）
 *
 * 来源：ditiansui_chanwei_clean.txt @118573/@118823：
 * ① 辛丑造（辛丑 辛丑 戊申 壬子）：「早游泮水，至亥运类聚北方，高攀秋桂；
 *    交戊戌通根燥土，夺去壬水，至丙寅年冲去申金壬水之根，体用两伤，不禄。」
 *    定锚 1722-01-08 子时（辛丑年丑月；1781 候选同查无更优）。
 *    引擎大运 戊戌@1743 涵 1746 丙寅 ↔ 原文「交戊戌…丙寅年不禄」直接互证。
 * ② 壬寅造（壬寅 辛亥 辛亥 壬辰）：「至甲寅运登科发甲；乙卯运出守黄堂；
 *    一交丙辰…又逢戊戌年冲动印绶…不禄。」定锚 1662-11-21 辰时
 *    （1722-11 立冬月界无解——辛亥日 1722-11-07 尚在庚戌月）。
 *    引擎大运 丙辰@1707、丁巳@1717：真值 1718 落丁巳运——起运尾数差一年
 *    （B1332 丁酉造同款边界注记），对拍不受影响。
 *
 * 对拍：1746 bazi HEALTH TP（驿马/流日应期——域族级，语义粗位注记同 B1334）；
 *       1718 qizheng HEALTH TP（火星过疾厄，本命庙旺 69 分）。
 *
 * health 域 truth 池闭合（n=5）：风疾 1756（qizheng）/辛卯 1809（bazi）/
 * 壬辰 1810（qizheng）/辛丑 1746（bazi）/壬寅 1718（qizheng）。
 * 标定说明：HEALTH 事件为 presence-only（无可阈值化连续量），B1333 科名星式
 * 阈值分离标定不适用；通道密度口径（两轴 ~60% 年覆盖）照 B1334 登记。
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
const XINCHOU = eventsOf('1722-01-08', '00:00', 1723, 1802);
const RENYIN = eventsOf('1662-11-21', '08:00', 1663, 1742);

describe('B1336 辛丑造/壬寅造死亡年级真值对拍（health 池 n=5 闭合）', () => {
  it('锁1：辛丑造四柱+大运戊戌@1743 与原文「交戊戌…丙寅年不禄」互证', () => {
    const lucks = (XINCHOU.rep as { baziChart: { majorLucks: Array<{ ganzhi: string; startYear: number }> } }).baziChart.majorLucks;
    expect(lucks.find((l) => l.ganzhi === '戊戌')!.startYear).toBe(1743);
    expect(lucks.find((l) => l.ganzhi === '丁酉')!.startYear).toBe(1753); // 1746 < 丁酉起
  });

  it('锁2：辛丑造 1746（丙寅）不禄真值年 bazi HEALTH 在场（TP，域族级+语义粗位注记）', () => {
    const hits = XINCHOU.events.filter((w) => w.year === 1746 && w.eventType === 'HEALTH_EVENT');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((w) => w.sourceSystems?.includes('bazi'))).toBe(true);
  });

  it('锁3：壬寅造 1718（戊戌）不禄真值年 qizheng HEALTH 在场（TP，火星疾厄）', () => {
    const hits = RENYIN.events.filter((w) => w.year === 1718 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('qizheng'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].evidence.join('')).toContain('疾厄');
  });

  it('锁4：壬寅造 甲寅@1687 登科运互证（原文「至甲寅运登科发甲」——运序同轴佐证定锚）', () => {
    const lucks = (RENYIN.rep as { baziChart: { majorLucks: Array<{ ganzhi: string; startYear: number }> } }).baziChart.majorLucks;
    expect(lucks.find((l) => l.ganzhi === '甲寅')!.startYear).toBe(1687);
    expect(lucks.find((l) => l.ganzhi === '乙卯')!.startYear).toBe(1697);
  });
});
