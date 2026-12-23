/**
 * B1351 永久锁：千里命稿·蒋邦彦造（庚辰 己卯 壬寅 辛丑 @94121）对拍。
 * 语证：「八岁庚辰/十八辛巳/廿八壬午/三八癸未/四八甲申…早登乡榜。
 *   壬运入仁版。历膺浙江财政厅长。温州关监督…甲子年后随张宗昌服官鲁垣。
 *   **戊辰年甲子月。被宗昌遣人潜杀于寓邸**」（史实 1928-12 蒋邦彦被刺 ✓）。
 * 判定：
 *   - 起运链 TP（庚辰@1887 虚岁八岁口径，与 B1344/47/48 一致）；
 *   - 壬午运（1907-1916）财权：WEALTH_GAIN×2 = 语义近域部分符合（CAREER_RISE 缺席诚实登记）；
 *   - 戊辰 1928 死亡年：死亡/重疾**缺席且整年吉向 = 极性相反 FN（死亡域年级档案；
 *     b990 体例；B1243 红线不无据实装——比劫刃/七杀攻身判据无标定不开）**。
 * 口径：useTrueSolarTime:false；锚点 1880-03-14 02:00（杭州）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

let rep: any;
beforeAll(async () => {
  rep = await compileFullReport('1880-03-14 02:00', 120.16, 30.29, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
}, 120_000);

describe('B1351 蒋邦彦造对拍锁', () => {
  it('锁1 定锚：四柱与语证逐字一致（庚辰 己卯 壬寅 辛丑）', () => {
    const bc: any = rep.baziChart;
    const gz = (p: any) => `${p.gan}${p.zhi}`;
    expect(gz(bc.year)).toBe('庚辰');
    expect(gz(bc.month)).toBe('己卯');
    expect(gz(bc.day)).toBe('壬寅');
    expect(gz(bc.hour)).toBe('辛丑');
  });

  it('锁2 起运链 TP：八岁庚辰@1887、廿八壬午@1907、四八甲申@1927', () => {
    const lucks: any[] = rep.baziChart.majorLucks;
    expect(lucks[0].ganzhi).toBe('庚辰');
    expect(lucks[0].startYear).toBe(1887);
    expect(lucks[2].ganzhi).toBe('壬午');
    expect(lucks[2].startYear).toBe(1907);
    expect(lucks[4].ganzhi).toBe('甲申');
    expect(lucks[4].startYear).toBe(1927);
  });

  it('锁3 壬午运财权部分符合：1907-1916 WEALTH_GAIN≥1（CAREER_RISE 缺席=诚实差距并存）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1907 && (e.year ?? e.lunarYear) <= 1916);
    expect(decade.filter((e) => String(e.type ?? e.eventType) === 'WEALTH_GAIN').length).toBeGreaterThanOrEqual(1);
  });

  it('锁4 FN 档案：戊辰 1928 死亡年无死亡/重疾负向且整年吉向（极性相反，无语证不实装）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const y1928 = evs.filter((e) => (e.year ?? e.lunarYear) === 1928);
    const negHealth = y1928.filter((e) => /DEATH|HEALTH/.test(String(e.type ?? e.eventType ?? '')) && e.direction === 'malefic');
    expect(negHealth).toHaveLength(0); // FN 现状档案
  });
});
