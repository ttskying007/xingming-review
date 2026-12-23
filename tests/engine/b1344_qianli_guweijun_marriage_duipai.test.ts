/**
 * B1344 永久锁：千里命稿顾维钧造（丁亥 癸丑 己亥 戊辰）——婚域运级对拍。
 * 语证（docs/gj/txt/qianli_minggao.txt offset≈84330）：
 *   「九岁壬子…廿九庚戌」起运链 + 「克妻独在于戍运」「内助虽得力。仍不免鼓盆兴欢」。
 * 裁定（B1243 红线延伸）：
 *   - 庚戌运（1916-1925）内引擎婚域负向事件（MARRIAGE_CONFLICT 族）缺席 = **运级 FN 档案**
 *     （b990 体例：现状 expect 0 落锁，未来使 FN 翻转的改动须显式更新本锁）。
 *   - 「克妻/鼓盆」为配偶死亡域（词表缺口，B1339 已登记），不无据实装。
 * 权威口径：useTrueSolarTime:false（B1340 裁定）；锚点 1888-01-29 08:00（嘉定）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

let rep: any;
beforeAll(async () => {
  rep = await compileFullReport('1888-01-29 08:00', 121.26, 31.38, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
}, 120_000);

describe('B1344 顾维钧造婚域运级对拍锁', () => {
  it('锁1 定锚：四柱与语证逐字一致（丁亥 癸丑 己亥 戊辰）', () => {
    const bc: any = rep.baziChart;
    const gz = (p: any) => `${p.gan}${p.zhi}`;
    expect(gz(bc.year)).toBe('丁亥');
    expect(gz(bc.month)).toBe('癸丑');
    expect(gz(bc.day)).toBe('己亥');
    expect(gz(bc.hour)).toBe('戊辰');
  });

  it('锁2 起运链与语证互证：九岁壬子@1896、廿九庚戌@1916', () => {
    const lucks: any[] = rep.baziChart.majorLucks;
    const gz = (l: any) => l.ganzhi;
    expect(lucks[0].startYear).toBe(1896);
    expect(gz(lucks[0])).toBe('壬子');
    const gx = lucks.find((l) => gz(l) === '庚戌');
    expect(gx).toBeTruthy();
    expect(gx.startYear).toBe(1916);
    expect(gx.startYear + 9).toBe(1925); // 戌运十年
  });

  it('锁3 FN 档案：庚戌运（1916-1925）婚域负向事件缺席（克妻运级 FN，无语证不实装）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : rep.eventInference?.events ?? [];
    const decade = evs.filter((e) => (e.year ?? e.lunarYear) >= 1916 && (e.year ?? e.lunarYear) <= 1925);
    const negMarriage = decade.filter((e) => {
      const t = String(e.type ?? e.eventType ?? '');
      return t.startsWith('MARRIAGE') && t !== 'MARRIAGE_FORMATION';
    });
    expect(negMarriage).toHaveLength(0); // FN 现状档案
  });
});
