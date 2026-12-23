/**
 * B925 永久测试：天贵（天官贵人）表换锚——《三车一览》歌诀十干逐位（日干查）
 *
 * 背景：探针发现宫层「天贵」直接复用天乙贵人位（`tianyiGans.includes(palaceZhi)`，
 * 与天乙重复、无据）；lib 侧同样为「参考表 = 天乙贵人首字」（源码自注无据）——两面均
 * 无古籍起例。
 *
 * 语料（本轮取证）：《三车一览·论天官贵人》（docs/gj/txt/sanche_yilan_mingshu.txt
 * L830-838）歌诀 + 起例：
 *   「天官遁甲入羊群（甲→未）  乙贵清龙事可陈（乙→辰）
 *     丙见巳兮为官贵（丙→巳）  己共壬人酉戌寻（己→酉、壬→戌）
 *     戊用卯兮庚宜亥（戊→卯、庚→亥）  辛喜申兮丁爱寅（辛→申、丁→寅）
 *     六癸之人逢见午（癸→午）」
 *   起例：「天官者，谓官星所居之地，以本旬遁得支元是也。如甲人以辛为官星，
 *   本旬遁得辛未，所以未为天官贵」——**日干查**（官星克我者，以日主论）。
 *
 * 修复（B925）：lib `GAN_MAP.tiangui` 与宫层天贵同换锚为该表（日干查，与 lib base 一致）。
 */
import { describe, it, expect } from 'vitest';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { calcShensha, GAN_MAP } from '../../src/engine/bazi/shensha_calc';

const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');

/** 《三车一览·论天官贵人》十干表 */
const TIANGUAN: Record<string, string> = {
  甲: '未', 乙: '辰', 丙: '巳', 丁: '寅', 戊: '卯', 己: '酉', 庚: '亥', 辛: '申', 壬: '戌', 癸: '午',
};

describe('B925: lib 天贵表 = 三车一览天官贵人表（十干逐位）', () => {
  it('GAN_MAP.tiangui 十干全等语料表', () => {
    for (const g of GAN) {
      expect(GAN_MAP.tiangui[g], `${g} 天贵`).toEqual([TIANGUAN[g]]);
    }
  });

  it('旧「天乙首字参考表」负断言（甲→丑 应为甲→未）', () => {
    expect(GAN_MAP.tiangui['甲']).not.toEqual(['丑']);
    expect(GAN_MAP.tiangui['乙']).not.toEqual(['子']);
    expect(GAN_MAP.tiangui['丙']).not.toEqual(['亥']);
  });

  it('计分层：日干查，柱支=天官贵位则命中（甲日未/乙日辰/癸日午）', () => {
    for (const g of GAN) {
      const r = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
        dayGan: g, dayZhi: '寅', hourGan: '庚', hourZhi: TIANGUAN[g],
      } as any);
      expect(r.some((x) => x.name === '天贵' && x.trigger.includes('时柱')), `${g}日 天贵@${TIANGUAN[g]}`).toBe(true);
    }
  });
});

describe('B925: 宫层天贵同表（日干查）+ 宫层↔计分一致', () => {
  it('宫层：日干查十干逐位命中', () => {
    for (const g of GAN) {
      expect(calculatePalaceShensha(TIANGUAN[g], '子', '寅', g, '甲', '寅', '子').includes('天贵'), `${g}日 天贵@${TIANGUAN[g]}`).toBe(true);
    }
  });

  it('宫层不再等于天乙位（天乙 甲日=丑/未，天贵 甲日=未）', () => {
    // 天乙位 丑（非天官贵位）不应触发天贵
    expect(calculatePalaceShensha('丑', '子', '寅', '甲', '甲', '寅', '子').includes('天贵'), '甲日 丑 不应天贵').toBe(false);
  });

  it('宫层↔计分全等对拍（10 干 × 12 时支）', () => {
    for (const g of GAN) {
      for (const z of ZHI) {
        const a = calculatePalaceShensha(z, '子', '寅', g, '甲', '寅', '子').includes('天贵');
        const r = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
          dayGan: g, dayZhi: '寅', hourGan: '庚', hourZhi: z,
        } as any);
        const b = r.some((x) => x.name === '天贵' && x.trigger.includes('时柱'));
        expect(a, `${g}日 时${z}`).toBe(b);
      }
    }
  });
});

describe('B925: 语料锚锁', () => {
  it('源码载《三车一览·论天官贵人》歌诀与起例', async () => {
    const { readFileSync } = await import('node:fs');
    const calc = readFileSync(new URL('../../src/engine/bazi/shensha_calc.ts', import.meta.url), 'utf8');
    const eng = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf8');
    expect(calc).toContain('三车一览');
    expect(calc).toContain('天官遁甲入羊群');
    expect(eng).toContain('三车一览');
    expect(eng).toContain('以本旬遁得支元');
  });
});