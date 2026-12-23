/**
 * B1347 永久锁：千里命稿·天津李君造（丙申 癸巳 癸亥 甲寅）运级对拍。
 * 语证（docs/gj/txt/qianli_minggao.txt offset≈92926）：
 *  - 起运链「九岁甲午 / 十九乙未 / 廿九丙申 / 三九丁酉」；
 *  - 前运木火「宜其不劳多获」（跑马博弈胜多负少）；
 *  - 丙申运内「财虽无所盈亏。然家庭多故。殊苦精神之创痛焉」。
 * 判定：
 *  - 起运链 TP；前运财域 WEALTH_GAIN 在场 = 域级 TP（B1339 域族级口径）；
 *  - 丙申运家庭/婚域负向缺席 = **运级 FN 档案**（b990 体例；「家庭多故」语义偏泛，
 *    legal/health 男干在场但不判 TP——无配偶指向语证；未来翻转须显式更新本锁）。
 * 口径：useTrueSolarTime:false（B1340 裁定）；锚点 1896-05-10 04:00（天津）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

let rep: any;
beforeAll(async () => {
  rep = await compileFullReport('1896-05-10 04:00', 117.2, 39.13, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
}, 120_000);

describe('B1347 李君造运级对拍锁', () => {
  it('锁1 定锚：四柱与语证逐字一致（丙申 癸巳 癸亥 甲寅）', () => {
    const bc: any = rep.baziChart;
    const gz = (p: any) => `${p.gan}${p.zhi}`;
    expect(gz(bc.year)).toBe('丙申');
    expect(gz(bc.month)).toBe('癸巳');
    expect(gz(bc.day)).toBe('癸亥');
    expect(gz(bc.hour)).toBe('甲寅');
  });

  it('锁2 起运链 TP：九岁甲午@1905、十九乙未@1915、廿九丙申@1925', () => {
    const lucks: any[] = rep.baziChart.majorLucks;
    expect(lucks[0].ganzhi).toBe('甲午');
    expect(lucks[0].startYear).toBe(1905);
    expect(lucks[1].ganzhi).toBe('乙未');
    expect(lucks[2].ganzhi).toBe('丙申');
    expect(lucks[2].startYear).toBe(1925);
  });

  it('锁3 前运木火财域 TP：1905-1924 WEALTH_GAIN 域级在场（不劳多获）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const early = evs.filter((e) => (e.year ?? e.lunarYear) >= 1905 && (e.year ?? e.lunarYear) <= 1924);
    const wealthGains = early.filter((e) => String(e.type ?? e.eventType) === 'WEALTH_GAIN' && e.direction === 'auspicious');
    expect(wealthGains.length).toBeGreaterThanOrEqual(3);
  });

  it('锁4 FN 档案：丙申运（1925-1934）婚域负向缺席（家庭多故/精神创痛，无语证不实装）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1925 && (e.year ?? e.lunarYear) <= 1934);
    const negMarriage = decade.filter((e) => {
      const t = String(e.type ?? e.eventType ?? '');
      return t.startsWith('MARRIAGE') && t !== 'MARRIAGE_FORMATION';
    });
    expect(negMarriage).toHaveLength(0); // FN 现状档案
  });
});
