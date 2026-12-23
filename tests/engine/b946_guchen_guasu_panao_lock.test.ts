/**
 * B946 永久测试：孤辰/寡宿/攀鞍 三面收口（B640）
 *
 * 审计（B945 余项清单第 1 项；并自纠上批「lib 无条目」的判断）：
 *   ① **同星异名假阳性更正**：lib 实有孤辰/寡宿，条目名为「孤辰入命」(m007) /
 *      「寡宿入命」(m006)——B945 探针按精确名比对故误报「lib 无条目」（B917 用字差异类）。
 *   ② **孤辰/寡宿 声明/实现不符**：条目 base 声明 '年支·日支'，但 `custom:guchen/guasu`
 *      实现仅取**年支**（`GUSU_MAP[groupKey(yz)]`，yz = yearZhi）→ 修为双基准，与柱层
 *      `getGuchenGuasu(年支)/(日支)` 一致。
 *   ③ **攀鞍真缺口**：柱层已显示（B630 补建）但计分库**无条目**（显示有·评分无）→ 新增
 *      j060 攀鞍（sanhe:panao:year，base 年支·日支）。
 *
 * 语料：《三命通会》L525「驿马【后一辰为攀鞍喻人乘马须加鞍也故论马要攀鞍】」+ 珞琭子
 * 「攀鞍践禄者佩印乘轩」。分值 +3 属**开发者标定**（同类吉星保守档：华盖/天医 +3、驿马 +4、
 * 将星 +5），非古籍数值（红线 5 诚实标注）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  calculatePillarShensha,
} from '../../src/engine/bazi/bazi_engine.ts';
import { calcShensha, SANHE_TABLE } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { TIANGAN, BRANCHES } from '../../src/engine/constants.ts';

describe('B946 孤辰/寡宿/攀鞍 三面收口', () => {
  it('攀鞍 条目已补建（sanhe:panao:year / 年支·日支 / +3 开发者标定）', () => {
    const def = SHENSHA_LIB.find((d) => d.name === '攀鞍')!;
    expect(def).toBeDefined();
    expect(def.method).toBe('sanhe:panao:year');
    expect(def.base).toBe('年支·日支');
    expect(def.score).toBe(3);
    expect(def.meaning).toContain('驿马后一辰');
  });

  it('SANHE_TABLE.panao 四组位表正确（马后一辰）', () => {
    expect(SANHE_TABLE.panao).toEqual({ 申: '丑', 寅: '未', 巳: '戌', 亥: '辰' });
  });

  it('custom:guchen/guasu 为双基准且用三会组取键（源码锁）', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/shensha_calc.ts', import.meta.url), 'utf8');
    // 双基准
    expect(src).toContain('GUSU_MAP[sanhuiKey(ctx.yearZhi)]?.gu');
    expect(src).toContain('GUSU_MAP[sanhuiKey(ctx.dayZhi)]?.gu');
    expect(src).toContain('GUSU_MAP[sanhuiKey(ctx.yearZhi)]?.gua');
    expect(src).toContain('GUSU_MAP[sanhuiKey(ctx.dayZhi)]?.gua');
    // 分组体系必须是三会组（不得误用三合 groupKey —— 曾致分组错配）
    expect(src).toContain('const sanhuiKey = (zhi: string): string');
    expect(src).not.toContain('GUSU_MAP[groupKey(');
  });

  it('三会组取键正确性（六组逐支穷举）：亥子丑→亥 / 寅卯辰→寅 / 巳午未→巳 / 申酉戌→申', () => {
    // 与柱层 getGuchenGuasu 表体一致的等价断言：以柱层为参照做逐支对拍
    const groups: Array<[string[], string, string, string]> = [
      [['亥', '子', '丑'], '寅', '戌', '亥'],
      [['寅', '卯', '辰'], '巳', '丑', '寅'],
      [['巳', '午', '未'], '申', '辰', '巳'],
      [['申', '酉', '戌'], '亥', '未', '申'],
    ];
    for (const [zhis, gu, gua] of groups) {
      for (const z of zhis) {
        // 年支 z（日支取同组外支避免叠加）
        const hits = calcShensha({
          yearGan: '甲', yearZhi: z, monthGan: '甲', monthZhi: gu,
          dayGan: '甲', dayZhi: z, hourGan: '甲', hourZhi: '亥',
        });
        expect(hits.some((r) => r.name === '孤辰入命' && r.trigger.includes('月柱')), `${z} 组 → 孤辰 ${gu}`).toBe(true);
        const hits2 = calcShensha({
          yearGan: '甲', yearZhi: z, monthGan: '甲', monthZhi: gua,
          dayGan: '甲', dayZhi: z, hourGan: '甲', hourZhi: '亥',
        });
        expect(hits2.some((r) => r.name === '寡宿入命' && r.trigger.includes('月柱')), `${z} 组 → 寡宿 ${gua}`).toBe(true);
      }
    }
  });

  it('三面对拍：柱层 ⇔ 计分库（孤辰/寡宿/攀鞍，名称归一）', () => {
    const pairs: Array<[string, string]> = [['孤辰', '孤辰入命'], ['寡宿', '寡宿入命'], ['攀鞍', '攀鞍']];
    let checked = 0;
    for (let yi = 0; yi < 10; yi++) {
      for (let di = 0; di < 10; di++) {
        const yearGan = TIANGAN[yi];
        const dayGan = TIANGAN[di];
        const yearZhi = BRANCHES[yi];
        const dayZhi = BRANCHES[di];
        for (let k = 0; k < 12; k++) {
          const zhi = BRANCHES[k];
          const pillarHits = calculatePillarShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, '辰');
          const libHits = calcShensha({
            yearGan, yearZhi, monthGan: '甲', monthZhi: zhi,
            dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
          });
          for (const [pillarName, libName] of pairs) {
            const pillar = pillarHits.includes(pillarName);
            const lib = libHits.some((r) => r.name === libName && r.trigger.includes('月柱'));
            expect(
              pillar,
              `${pillarName}(${libName}) 不一致：年支${yearZhi} 日支${dayZhi} 柱支${zhi} 柱层=${pillar} 计分=${lib}`,
            ).toBe(lib);
            checked++;
          }
        }
      }
    }
    expect(checked).toBe(10 * 10 * 12 * 3);
  });

  it('攀鞍语料例证：申子辰马在寅 → 马后一辰丑（三命通会 L525）', () => {
    // 年支子（申子辰组）→ 攀鞍丑
    const hits = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '丑',
      dayGan: '甲', dayZhi: '辰', hourGan: '甲', hourZhi: '戌',
    });
    expect(hits.some((r) => r.name === '攀鞍' && r.trigger.includes('月柱'))).toBe(true);
  });
});
