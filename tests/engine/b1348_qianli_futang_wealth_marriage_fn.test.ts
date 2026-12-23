/**
 * B1348 永久锁：千里命稿·绍兴馥堂先生造（甲申 戊辰 丁未 丙午）运级对拍。
 * 语证（docs/gj/txt/qianli_minggao.txt offset≈100500）：
 *   三岁己巳 / 十三庚午 / 廿三辛未 / 三三壬申…
 *   「运行壬申时。伤官见官。一內作地。**破财丧妻。备偿困顿**」。
 * 判定：
 *   - 起运链 TP（己巳@1887 / 壬申@1917）；
 *   - 壬申运（1917-1926）：财域亏损缺席 + 婚域丧偶缺席，且引擎整段吉向密集
 *     （CAREER_RISE/BIRTH）与语证「备偿困顿」极性相反 = **双域运级 FN 档案**
 *     （婚域负向累计第 4 例；b990 体例；B1243 红线不无据实装）。
 * 口径：useTrueSolarTime:false（B1340 裁定）；锚点 1884-04-27 12:00（绍兴）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

let rep: any;
beforeAll(async () => {
  rep = await compileFullReport('1884-04-27 12:00', 120.58, 30.0, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
}, 120_000);

describe('B1348 馥堂造壬申运双域对拍锁', () => {
  it('锁1 定锚：四柱与语证逐字一致（甲申 戊辰 丁未 丙午）', () => {
    const bc: any = rep.baziChart;
    const gz = (p: any) => `${p.gan}${p.zhi}`;
    expect(gz(bc.year)).toBe('甲申');
    expect(gz(bc.month)).toBe('戊辰');
    expect(gz(bc.day)).toBe('丁未');
    expect(gz(bc.hour)).toBe('丙午');
  });

  it('锁2 起运链 TP：三岁己巳@1887、三三壬申@1917', () => {
    const lucks: any[] = rep.baziChart.majorLucks;
    expect(lucks[0].ganzhi).toBe('己巳');
    expect(lucks[0].startYear).toBe(1887);
    expect(lucks[3].ganzhi).toBe('壬申');
    expect(lucks[3].startYear).toBe(1917);
  });

  it('锁3 FN 档案：壬申运（1917-1926）财域亏损缺席（破财，无语证不实装）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1917 && (e.year ?? e.lunarYear) <= 1926);
    const wealthLoss = decade.filter((e) => /WEALTH_LOSS|BANKRUPT|INVESTMENT_LOSS/.test(String(e.type ?? e.eventType ?? '')));
    expect(wealthLoss).toHaveLength(0); // FN 现状档案
  });

  it('锁4 FN 档案：壬申运婚域负向缺席（丧妻；婚域负向累计第 4 例）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1917 && (e.year ?? e.lunarYear) <= 1926);
    const negMarriage = decade.filter((e) => {
      const t = String(e.type ?? e.eventType ?? '');
      return t.startsWith('MARRIAGE') && t !== 'MARRIAGE_FORMATION';
    });
    expect(negMarriage).toHaveLength(0); // FN 现状档案
  });
});
