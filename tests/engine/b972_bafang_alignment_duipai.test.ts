/**
 * B972 永久测试：天哭/天狗/地火/月符/五虚/血支/血刃/天厄 对齐落表（na→custom）
 *
 * 背景（`na` 缺口「对齐类」续推）：八者宫层**均有实现与裁定**，本批 lib 对齐同口径：
 *   · 天哭 = 午上起子年逆数（星学大成流年诸煞歌「天哭还从午上寻」）
 *   · 天狗 = 太岁后二辰（年支 − 2）
 *   · 地火 = 月支表（寅戌卯酉辰申巳未午午未巳申辰酉卯戌寅亥丑子子丑亥）
 *   · 月符 = 正月起午顺行至生月（协纪「月符即月官符…以午起为首顺数轮宫走遇住生月中」）
 *   · 五虚 = 协纪·历例「春巳酉丑夏申子辰秋亥卯未冬寅午戌」（B246 勘误）
 *   · 血支 = 月建后一辰；血刃 = 戌起子年逆数（与天解同位，B240 双源）
 *   · 天厄 = 年支 + 7
 * 皆为**支位**星（与非干支日系不同），故宫层承载 ✓ 三面对拍适用。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const STARS = ['天哭', '天狗', '地火', '月符', '五虚', '血支', '血刃', '天厄'] as const;

describe('B972 八星对齐落表', () => {
  it('lib 八条目均改 custom:* 且 base 已勘正', () => {
    const expectBase: Record<string, string> = {
      天哭: '年支', 天狗: '年支', 地火: '月支', 月符: '月支',
      五虚: '月支', 血支: '月支', 血刃: '年支', 天厄: '年支',
    };
    for (const name of STARS) {
      const def = SHENSHA_LIB.find((d) => d.name === name)!;
      expect(def, `${name} 应在库中`).toBeDefined();
      expect(def.method.startsWith('custom:'), `${name} method`).toBe(true);
      expect(def.base, `${name} base`).toBe(expectBase[name]);
    }
  });

  it('三面对拍（抽样 5 年支 × 4 月支 × 8 星）：宫层命中位 ⇔ 计分库命中位', () => {
    let checked = 0;
    for (const yz of ['子', '寅', '辰', '午', '申']) {
      for (const mz of ['寅', '巳', '申', '亥']) {
        // 宫层：找出各星命中的宫支集合
        for (const star of STARS) {
          const palaceTargets = BRANCHES.filter((z) =>
            calculatePalaceShensha(z, yz, '子', '甲', '甲', mz, '戌').includes(star));
          // 计分库：同一组输入下，以时柱探针逐位验证（只探宫层给出的目标位 + 一个非目标位）
          for (const z of palaceTargets) {
            const hit = calcShensha({
              yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
              dayGan: '戊', dayZhi: '辰', hourGan: '甲', hourZhi: z,
            }).some((r) => r.name === star && r.trigger.includes('时柱'));
            expect(hit, `${star} 年${yz} 月${mz} 支${z} 计分应命中`).toBe(true);
            checked++;
          }
          // 非目标位（取一个不在集合内的支）应不命中
          const nonTarget = BRANCHES.find((z) => !palaceTargets.includes(z));
          if (nonTarget) {
            const miss = calcShensha({
              yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
              dayGan: '戊', dayZhi: '辰', hourGan: '甲', hourZhi: nonTarget,
            }).some((r) => r.name === star && r.trigger.includes('时柱'));
            expect(miss, `${star} 年${yz} 月${mz} 支${nonTarget} 不应命中`).toBe(false);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('语料/宫层表锚（逐星抽样）', () => {
    // 天哭：子年 → 午
    expect(calculatePalaceShensha('午', '子', '子', '甲', '甲', '寅', '戌')).toContain('天哭');
    // 血刃与天解同位（B240 双源）：子年 → 戌
    expect(calculatePalaceShensha('戌', '子', '子', '甲', '甲', '寅', '戌')).toContain('血刃');
    expect(calculatePalaceShensha('戌', '子', '子', '甲', '甲', '寅', '戌')).toContain('天解');
    // 五虚：春月（寅）→ 巳酉丑
    for (const z of ['巳', '酉', '丑']) {
      expect(calculatePalaceShensha(z, '子', '子', '甲', '甲', '寅', '戌'), `五虚 春 ${z}`).toContain('五虚');
    }
    // 月符：正月（寅）→ 午
    expect(calculatePalaceShensha('午', '子', '子', '甲', '甲', '寅', '戌')).toContain('月符');
  });

  it('计数注记（na 139 / 可算 192）', () => {
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条') /* B3253 宽化：B3009-B3028 后续批次落表 268（376-na101-alias7） */;
  });
});
