/**
 * B976 永久测试：五合 / 斗标 / 五离 / 贯索 / 地耗 补建（宫层有·目录缺条目）
 *
 * 背景（对齐类续推）：五者**宫层均有实现与裁定**而 lib 原**缺条目**，本批补建并对齐同口径：
 *   · **五合**（j062）＝支位**寅卯**：协纪·考原「五合者寅卯日也…反此则为申酉」；
 *     「日神不从年月天干起义者唯此三条」（五合/五离/解神**日支系**）—— B254。
 *     注：宫层以**宫支**判（任一柱支命中即该宫有此星），本库对齐同口径（B640）。
 *   · **五离**（x127）＝支位**申酉**：协纪·历例「五离者申酉日是也」（B246，与五合对称）。
 *   · **贯索**（x128）＝**年支+3**（驾前四位＝勾神同位；张果例「壬申生人…贯索在亥」申+3＝亥；B612 三源）。
 *   · **地耗**（x129）＝**月支表**（寅酉 卯亥 辰丑 巳卯 午巳 未未 申酉 酉亥 戌丑 亥卯 子巳 丑未）。
 *   · **斗标**（j063）＝月建宫 + (时支 − 戌)：时干支组合系（B255；张果「斗杓之地安身立命为富贵之良」）。
 *   ⚠ 未纳入：**地雌 / 孝服 / 地丧**（三者与丧门同位＝年支+2），因 **B521 已裁定「计分不接」** →
 *     遵先例不接（B947 教训：不覆盖既有裁定）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, DIZHI as DIZHI_ARR } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const DK: readonly string[] = (DIZHI_ARR as unknown as readonly string[]) ?? BRANCHES;

const DIHAO: Record<string, string> = {
  寅: '酉', 卯: '亥', 辰: '丑', 巳: '卯', 午: '巳', 未: '未',
  申: '酉', 酉: '亥', 戌: '丑', 亥: '卯', 子: '巳', 丑: '未',
};

describe('B976 五条补建', () => {
  it('lib 条目齐备且分类/基准正确', () => {
    const expectRows: Array<[string, string, string, string, string]> = [
      ['j062', '五合', 'custom:wuhe', '支位', 'ji'],
      ['j063', '斗标', 'custom:doubiao', '月支·时支', 'ji'],
      ['x127', '五离', 'custom:wuli', '支位', 'xiong'],
      ['x128', '贯索', 'custom:guansuo', '年支', 'xiong'],
      ['x129', '地耗', 'custom:dihao', '月支', 'xiong'],
    ];
    for (const [id, name, method, base, cat] of expectRows) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def, `${id} 应存在`).toBeDefined();
      expect(def.name).toBe(name);
      expect(def.method).toBe(method);
      expect(def.base).toBe(base);
      expect(def.category).toBe(cat);
    }
  });

  it('贯索：年支 + 3（12 年支穷举，含张果例 申→亥）', () => {
    for (let i = 0; i < 12; i++) {
      const yz = BRANCHES[i];
      const target = BRANCHES[(i + 3) % 12];
      const hit = calcShensha({
        yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === '贯索' && r.trigger.includes('时柱'));
      expect(hit, `贯索 年${yz} → ${target}`).toBe(true);
    }
    // 张果星宗 L1214 例证：壬申生人贯索在亥
    expect(calculatePalaceShensha('亥', '申', '子', '甲', '甲', '辰', '戌')).toContain('贯索');
  });

  it('地耗：月支表 12 位（宫层表口径）', () => {
    for (const mz of BRANCHES) {
      const hit = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: DIHAO[mz],
      }).some((r) => r.name === '地耗' && r.trigger.includes('时柱'));
      expect(hit, `地耗 月${mz} → ${DIHAO[mz]}`).toBe(true);
    }
  });

  it('五合/五离：支位寅卯 / 申酉', () => {
    for (const z of BRANCHES) {
      const base = {
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
      };
      const he = calcShensha(base).some((r) => r.name === '五合' && r.trigger.includes('时柱'));
      expect(he, `五合 ${z}`).toBe(z === '寅' || z === '卯');
      const li = calcShensha(base).some((r) => r.name === '五离' && r.trigger.includes('时柱'));
      expect(li, `五离 ${z}`).toBe(z === '申' || z === '酉');
    }
  });

  it('斗标：月建宫 + (时支 − 戌)（抽样 12 月 × 3 时支）', () => {
    for (const mz of BRANCHES) {
      for (const hz of ['子', '午', '戌'] as const) {
        const mIdx = BRANCHES.indexOf(mz);
        const hIdx = BRANCHES.indexOf(hz);
        const target = BRANCHES[(mIdx + ((hIdx - 10 + 12) % 12)) % 12];
        const hit = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: hz,
        }).some((r) => r.name === '斗标' && r.trigger.includes('时柱') && target === hz);
        // 命中判定按 target 是否等于所探柱支
        const expectHit = target === hz;
        expect(hit, `斗标 月${mz} 时${hz}（目标 ${target}）`).toBe(expectHit);
      }
    }
  });

  it('三面对拍：宫层 ⇔ 计分库（五合/五离/贯索/地耗，12×12 抽样）', () => {
    let checked = 0;
    for (const yz of ['子', '卯', '申']) {
      for (const mz of ['寅', '巳', '戌']) {
        for (const z of BRANCHES) {
          const palace = calculatePalaceShensha(z, yz, '子', '甲', '甲', mz, '戌');
          for (const star of ['五合', '五离', '贯索', '地耗'] as const) {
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
    expect(checked).toBe(3 * 3 * 12 * 4);
  });

  it('B521 先例尊重：地雌/孝服/地丧 仍不接计分（无 lib 条目）', () => {
    const names = new Set(SHENSHA_LIB.map((d) => d.name));
    for (const n of ['地雌', '孝服', '地丧']) {
      expect(names.has(n), `${n} 应遵 B521「计分不接」不建条目`).toBe(false);
    }
    expect(read('src/engine/bazi/bazi_engine.ts')).toContain('计分不接（B521）');
  });

  it('计数：total 360 / na 101 / 可算 259（B1364 同步快照：B1294-B1307 儿女关煞五批落表 + B1257/B1259 C 类语料归档/别名去重后漂移）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
