/**
 * B986 永久测试：临日 / 六仪 / 续世 / 圣心 / 天后 / 要安 对齐落表（na→custom）
 *
 * 背景（`na` 余量归类后的**高置信路径**）：这六者在 lib 中仍为 `na`，但**宫层早已实现**
 * 且有批次锚 —— 属 B968/B972 同型「对齐类」，直接对齐即可（零新增裁定风险，B640 三面一致）：
 *   · **临日**（j047）：宫层 **B248** —— 协纪·明时总要逐月十二支。
 *   · **六仪**（j048）：宫层 —— 神枢经系逐月表。
 *   · **续世**（j049）：宫层 **B246** —— 协纪·历例「续世者正月丑…」。
 *   · **圣心**（j050）：宫层 **B246** —— 协纪·敬授民时「圣心者正月起亥…」。
 *   · **天后**（j051）：宫层 —— 协纪·历例「天后者正月起寅…」。
 *   · **要安**（j052）：宫层 **B253** —— 协纪·枢要历历例逐月明文。
 * 六者皆**月支→支位**表（宫位支模型承载）→ 三面对拍适用。
 *
 * 附：na 余量 53 条中，其余各条经语料粗扫多为**偶然同名**（非起例）→ 后续逐条判定
 *   「新裁落表 / 封档登记」，本批仅取宫层已实现的高置信 6 条。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const TABLES: Record<string, Record<string, string>> = {
  临日: { 寅: '辰', 卯: '午', 辰: '申', 巳: '戌', 午: '子', 未: '寅', 申: '辰', 酉: '午', 戌: '申', 亥: '戌', 子: '子', 丑: '寅' },
  六仪: { 寅: '辰', 卯: '卯', 辰: '寅', 巳: '丑', 午: '子', 未: '亥', 申: '戌', 酉: '酉', 戌: '申', 亥: '未', 子: '午', 丑: '巳' },
  续世: { 寅: '丑', 卯: '未', 辰: '寅', 巳: '申', 午: '卯', 未: '酉', 申: '辰', 酉: '戌', 戌: '巳', 亥: '亥', 子: '午', 丑: '子' },
  圣心: { 寅: '亥', 卯: '巳', 辰: '子', 巳: '午', 午: '丑', 未: '未', 申: '寅', 酉: '申', 戌: '卯', 亥: '酉', 子: '辰', 丑: '戌' },
  天后: { 寅: '寅', 卯: '巳', 辰: '申', 巳: '亥', 午: '寅', 未: '巳', 申: '申', 酉: '亥', 戌: '寅', 亥: '巳', 子: '申', 丑: '亥' },
  要安: { 寅: '寅', 卯: '申', 辰: '卯', 巳: '酉', 午: '辰', 未: '戌', 申: '巳', 酉: '亥', 戌: '午', 亥: '子', 子: '未', 丑: '丑' },
};

describe('B986 六条对齐落表', () => {
  it('lib 六条目改 custom 且 base 为月支', () => {
    const rows: Array<[string, string, string]> = [
      ['j047', '临日', 'custom:linri'], ['j048', '六仪', 'custom:liuyi'],
      ['j049', '续世', 'custom:xushi'], ['j050', '圣心', 'custom:shengxin'],
      ['j051', '天后', 'custom:tianhou'], ['j052', '要安', 'custom:yaoan'],
    ];
    for (const [id, name, method] of rows) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect([def.name, def.method, def.base, def.category]).toEqual([name, method, '月支', 'ji']);
    }
  });

  it('六表逐月逐位命中（12 月 × 12 支 × 6 星）', () => {
    for (const [name, table] of Object.entries(TABLES)) {
      for (const mz of BRANCHES) {
        const hit = (target: string) => calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
        }).some((r) => r.name === name && r.trigger.includes('时柱'));
        expect(hit(table[mz]), `${name} 月${mz} → ${table[mz]}`).toBe(true);
      }
    }
  });

  it('三面对拍：宫层 ⇔ 计分库（六星 × 12 月 × 12 支）', () => {
    let checked = 0;
    for (const mz of BRANCHES) {
      for (const z of BRANCHES) {
        const palace = calculatePalaceShensha(z, '子', '子', '甲', '甲', mz, '戌');
        for (const name of Object.keys(TABLES)) {
          const lib = calcShensha({
            yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
            dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
          }).some((r) => r.name === name && r.trigger.includes('时柱'));
          expect(palace.includes(name), `${name} 月${mz} 支${z}`).toBe(lib);
          checked++;
        }
      }
    }
    expect(checked).toBe(12 * 12 * 6);
  });

  it('计数：total 357 / na 132 / 可算 225', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
