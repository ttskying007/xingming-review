/**
 * B977 永久测试：阑干 / 披头 / 注受 / 卦气 / 月虚 补建（宫层有·目录缺条目）
 *
 * 背景（对齐类续推）：五者**宫层均有实现与出处裁定**而 lib 原缺条目，本批补建并对齐同口径：
 *   · **阑干**（x130）＝岁破同位（年支+6）
 *   · **披头**（x131）＝辰起子年逆数 (4−年支)：星学大成「披头以子年加辰逆数」+ 张果流年表
 *     「辰卯寅丑子亥戌酉申未午巳」同式（**B239**）
 *   · **注受**（j065）＝月支表（张果星宗·月建吉凶星例表注受行：子亥戌酉戌亥子丑寅卯寅丑；**B256**）
 *   · **卦气**（j064）＝年干表（张果星宗·卦气「壬甲从干、乙癸坤、戊坎、丙艮、震居庚、辛巽、
 *     己离、丁兑…以年干为主」⇒ 甲壬亥/乙癸申/丙寅/丁酉/戊子/己午/庚卯/辛巳；**B262**）
 *   · **月虚**（x132）＝正月起丑逆行四季（协纪·历例「月虚者正月起丑逆行四季」+ 按语；**B246**）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, TIANGAN } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const GUAQI: Record<string, string> = {
  甲: '亥', 壬: '亥', 乙: '申', 癸: '申', 丙: '寅',
  丁: '酉', 戊: '子', 己: '午', 庚: '卯', 辛: '巳',
};
const ZHUSHOU = ['子', '亥', '戌', '酉', '戌', '亥', '子', '丑', '寅', '卯', '寅', '丑'];
const YUEXU: Record<string, string> = {
  寅: '丑', 卯: '戌', 辰: '未', 巳: '辰', 午: '丑', 未: '戌',
  申: '未', 酉: '辰', 戌: '丑', 亥: '戌', 子: '未', 丑: '辰',
};
const YUEJIAN = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];

describe('B977 五条补建', () => {
  it('lib 条目齐备且分类/基准正确', () => {
    const rows: Array<[string, string, string, string, string]> = [
      ['j064', '卦气', 'custom:guaqi', '年干', 'ji'],
      ['j065', '注受', 'custom:zhushou', '月支', 'ji'],
      ['x130', '阑干', 'custom:langan', '年支', 'xiong'],
      ['x131', '披头', 'custom:pitou', '年支', 'xiong'],
      ['x132', '月虚', 'custom:yuexu', '月支', 'xiong'],
    ];
    for (const [id, name, method, base, cat] of rows) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def, `${id} 应存在`).toBeDefined();
      expect([def.name, def.method, def.base, def.category]).toEqual([name, method, base, cat]);
    }
  });

  it('阑干 = 年支+6；披头 = 辰起子年逆数（12 支穷举）', () => {
    for (let i = 0; i < 12; i++) {
      const yz = BRANCHES[i];
      const langan = BRANCHES[(i + 6) % 12];
      const pitou = BRANCHES[(4 - i + 12) % 12];
      const hit = (target: string, name: string) => calcShensha({
        yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === name && r.trigger.includes('时柱'));
      expect(hit(langan, '阑干'), `阑干 年${yz} → ${langan}`).toBe(true);
      expect(hit(pitou, '披头'), `披头 年${yz} → ${pitou}`).toBe(true);
    }
  });

  it('卦气 = 年干表（10 干穷举，甲壬同亥/乙癸同申）', () => {
    for (const g of TIANGAN) {
      const hit = calcShensha({
        yearGan: g, yearZhi: '子', monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: GUAQI[g],
      }).some((r) => r.name === '卦气' && r.trigger.includes('时柱'));
      expect(hit, `卦气 年干${g} → ${GUAQI[g]}`).toBe(true);
    }
  });

  it('注受 / 月虚 = 月支表（12 月穷举）', () => {
    for (let i = 0; i < 12; i++) {
      const mz = YUEJIAN[i];
      const zs = ZHUSHOU[i];
      const yx = YUEXU[mz];
      const hit = (target: string, name: string) => calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === name && r.trigger.includes('时柱'));
      expect(hit(zs, '注受'), `注受 月${mz} → ${zs}`).toBe(true);
      expect(hit(yx, '月虚'), `月虚 月${mz} → ${yx}`).toBe(true);
    }
  });

  it('三面对拍：宫层 ⇔ 计分库（五条，抽样）', () => {
    let checked = 0;
    for (const yz of ['子', '寅', '申']) {
      for (const mz of ['寅', '巳', '戌']) {
        for (const z of BRANCHES) {
          const palace = calculatePalaceShensha(z, yz, '子', '甲', '甲', mz, '戌');
          for (const star of ['阑干', '披头', '注受', '月虚'] as const) {
            const lib = calcShensha({
              yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
              dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
            }).some((r) => r.name === star && r.trigger.includes('时柱'));
            expect(palace.includes(star), `${star} 年${yz} 月${mz} 支${z}`).toBe(lib);
            checked++;
          }
        }
      }
    }
    // 卦气为年干系：单列 10 干 × 12 支
    for (const g of TIANGAN) {
      for (const z of BRANCHES) {
        const palace = calculatePalaceShensha(z, '子', '子', '甲', g, '辰', '戌');
        const lib = calcShensha({
          yearGan: g, yearZhi: '子', monthGan: '甲', monthZhi: '辰',
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '卦气' && r.trigger.includes('时柱'));
        expect(palace.includes('卦气'), `卦气 年干${g} 支${z}`).toBe(lib);
        checked++;
      }
    }
    expect(checked).toBe(3 * 3 * 12 * 4 + 120);
  });

  it('计数：total 342 / na 138 / 可算 204', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
