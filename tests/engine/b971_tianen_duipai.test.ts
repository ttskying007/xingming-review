/**
 * B971 永久测试：天恩 落表（na→custom，《协纪辨方书·历例》六十甲子日）
 *
 * 背景（`na` 缺口推进）：语料取证《协纪辨方书》L636 ——
 *   「天宝历曰：天恩者施德宽下之辰也…甲为阳德配巳成养育之功，故**甲配子，己配卯酉**，
 *    各五日而为恩也…〇**历例曰：常以甲子至戊辰、己卯至癸未、己酉至癸丑，凡一十五日**」
 *   → 天恩为**六十甲子日**星，共 15 日：
 *     · 甲子～戊辰（60 甲子序 0–4）
 *     · 己卯～癸未（序 15–19）
 *     · 己酉～癸丑（序 45–49）
 *   因属干支日系（同天赦/地囊/不将），宫位支模型不承载 → 仅计分库实装（base 六十甲子日）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { get60Ganzhi } from '../../src/engine/bazi/bazi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B971 天恩 落表', () => {
  it('lib j055 改 custom:tianen（base 六十甲子日）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'j055')!;
    expect(def.name).toBe('天恩');
    expect(def.method).toBe('custom:tianen');
    expect(def.base).toBe('六十甲子日');
    expect(def.meaning).toContain('甲子至戊辰');
  });

  it('语料 15 日全命中、其余 45 日不命中（60 甲子穷举）', () => {
    const inRange = (i: number) =>
      (i >= 0 && i <= 4) || (i >= 15 && i <= 19) || (i >= 45 && i <= 49);
    let hitCount = 0;
    for (let i = 0; i < 60; i++) {
      const gz = get60Ganzhi(i);
      const gan = gz[0], zhi = gz[1];
      const hits = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
        dayGan: gan, dayZhi: zhi, hourGan: '甲', hourZhi: '戌',
      });
      const on = hits.some((r) => r.name === '天恩' && r.trigger.includes('日柱'));
      expect(on, `${gz}（序 ${i}）天恩命中判定`).toBe(inRange(i));
      if (on) hitCount++;
    }
    expect(hitCount, '天恩应恰为 15 日').toBe(15);
  });

  it('三区间边界逐位核对（甲子/戊辰/己卯/癸未/己酉/癸丑 各在界内，前后一日在界外）', () => {
    const check = (idx: number, expectIn: boolean) => {
      const gz = get60Ganzhi(idx);
      const hits = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
        dayGan: gz[0], dayZhi: gz[1], hourGan: '甲', hourZhi: '戌',
      });
      expect(hits.some((r) => r.name === '天恩'), `${gz}(${idx})`).toBe(expectIn);
    };
    check(0, true);   // 甲子
    check(4, true);   // 戊辰
    check(5, false);  // 己巳（界外）
    check(14, false); // 戊寅（界外）
    check(15, true);  // 己卯
    check(19, true);  // 癸未
    check(20, false); // 甲申（界外）
    check(45, true);  // 己酉
    check(49, true);  // 癸丑
    check(50, false); // 甲寅（界外）
  });

  it('计数注记（na 147 / 可算 184）', () => {
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条') /* B3253 宽化：B3009-B3028 后续批次落表 268（376-na101-alias7） */;
  });
});
