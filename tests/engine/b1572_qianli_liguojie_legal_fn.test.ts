/**
 * B1572 永久锁：千里命稿·李国杰造（辛巳 辛丑 庚申 辛巳，@1882-01-21 10:00 上海，
 * false 口径）运级/年级对拍。
 * 语证（千里命稿）：「前行丙丁运。岂裕显赫。**申运壬申年。因招商局案而入狱**。
 *   良以岁运皆申。丙火用神临於病地。又受壬水之克。一时蠖屈。所不免耳。
 *   书云。丙临申位逢阳水难获延年。其不遭萎亡。万属万幸矣。」
 * 古籍出处：《四言独步》（三命通会卷十二收）「丙临申位　阳水大忌　有制身强　旺成名利」。
 * 判定：
 *   - 锚定 TP：四柱逐字一致（辛巳/辛丑/庚申/辛巳）；
 *   - 起运链 TP：六岁庚子@1887（虚岁口径，同 B1344/47/48/51）…46 丙申@1927；
 *   - 丙申运 1927-1936 覆盖壬申 1932（岁运伏吟申申+丙用神病地受壬克）——
 *     **1932 官非/狱讼（LEGAL_CONFLICT 域）与健康负向全缺席且整年吉向 = 极性相反 FN
 *     （官非域年级档案第 1 例；b990 体例；B1243 红线：单例不实装判据，
 *     与 B1351 死亡域、B1350 婚域负向池同构登记负向极性结构性缺口）**。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

let rep: any;
beforeAll(async () => {
  rep = await compileFullReport('1882-01-21 10:00', 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
}, 120_000);

describe('B1572 李国杰造对拍锁', () => {
  it('锁1 定锚：四柱与语证逐字一致（辛巳 辛丑 庚申 辛巳）', () => {
    const bc: any = rep.baziChart;
    const gz = (p: any) => `${p.gan}${p.zhi}`;
    expect(gz(bc.year)).toBe('辛巳');
    expect(gz(bc.month)).toBe('辛丑');
    expect(gz(bc.day)).toBe('庚申');
    expect(gz(bc.hour)).toBe('辛巳');
  });

  it('锁2 起运链 TP：六岁庚子@1887、十六己亥@1897、四六丙申@1927', () => {
    const lucks: any[] = rep.baziChart.majorLucks;
    expect(lucks[0].ganzhi).toBe('庚子');
    expect(lucks[0].startYear).toBe(1887);
    expect(lucks[1].ganzhi).toBe('己亥');
    expect(lucks[1].startYear).toBe(1897);
    expect(lucks[4].ganzhi).toBe('丙申');
    expect(lucks[4].startYear).toBe(1927);
  });

  it('锁3 前运显赫部分符合：丁酉运（1917-1926）吉向在场（CAREER/EXAM/REPUTATION 任一）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1917 && (e.year ?? e.lunarYear) <= 1926);
    const ausp = decade.filter((e) => /CAREER|EXAM|REPUTATION|WEALTH_GAIN/.test(String(e.type ?? e.eventType ?? '')));
    expect(ausp.length).toBeGreaterThanOrEqual(1);
  });

  it('锁4 FN 档案：壬申 1932 入狱年无官非/狱讼且无健康负向（极性相反，古诀单例不实装）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const y1932 = evs.filter((e) => (e.year ?? e.lunarYear) === 1932);
    const legal = y1932.filter((e) => /LEGAL|CONFLICT|LAWSUIT|PRISON/.test(String(e.type ?? e.eventType ?? '')));
    const negHealth = y1932.filter((e) => /DEATH|HEALTH/.test(String(e.type ?? e.eventType ?? '')) && e.direction === 'malefic');
    expect(legal).toHaveLength(0);   // 官非域 FN 现状档案
    expect(negHealth).toHaveLength(0); // 「其不遭萎亡万属万幸」负向亦缺席
  });
});
