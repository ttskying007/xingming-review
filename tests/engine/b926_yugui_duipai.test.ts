/**
 * B926 永久测试：玉贵（玉堂贵人）表勘正 + 宫层天乙贵人补建
 *
 * 背景：宫层「玉贵」旧复用 `tianyiGans`（天乙贵人**双位**），使 玉贵 ≡ 天乙贵人（完全重复、
 * 无据）；lib 侧 `GAN_MAP.yugui` 旧表实为张果天乙诀（昼贵）而误标「玉堂」。B926 按 B627
 * 语料定案（张果星宗 L460-470 重勘）勘正为**玉堂诀 = 阴贵/夜贵表**
 * （甲丑/乙子/丙亥/丁酉/戊未/己申/庚未/辛午/壬巳/癸卯）；并补建宫层缺失的**天乙贵人**
 * （旧以玉贵兼充，实为张冠李戴）。
 *
 * 语料：本地语料无「玉贵/玉堂贵人」独立起例（通会仅散文「玉贵人头上带官星」提及）；
 * 与 B618「玉贵 defer」登记一致——本轮维持「参考表」性质（诚实标注），仅做宫层↔lib
 * 对齐（B640 一致性）。
 */
import { describe, it, expect } from 'vitest';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { calcShensha, GAN_MAP } from '../../src/engine/bazi/shensha_calc';

const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');

/** 玉堂贵人表（B627 语料定案·张果玉堂诀 = 阴贵/夜贵）：甲丑/乙子/丙亥/丁酉/戊未/己申/庚未/辛午/壬巳/癸卯 */
const YUGUI: Record<string, string> = {
  甲: '丑', 乙: '子', 丙: '亥', 丁: '酉', 戊: '未', 己: '申', 庚: '未', 辛: '午', 壬: '巳', 癸: '卯',
};

describe('B926: 宫层玉贵 = 玉堂贵人表（日干查）', () => {
  it('十干逐位：宫层玉贵命中位 = 表位', () => {
    for (const g of GAN) {
      expect(calculatePalaceShensha(YUGUI[g], '子', '寅', g, '甲', '寅', '子').includes('玉贵'), `${g}日 玉贵@${YUGUI[g]}`).toBe(true);
    }
  });

  it('不再等于天乙双位（甲日 丑 为天乙阳贵、非玉贵位）', () => {
    expect(calculatePalaceShensha('未', '子', '寅', '甲', '甲', '寅', '子').includes('玉贵'), '甲日 未（昼贵）不应玉贵').toBe(false);
    // 且 玉贵 与 天乙 不再完全重合：天乙双位中仅一位为玉贵（甲日 丑 为夜贵=玉贵）
    const pal = calculatePalaceShensha('丑', '子', '寅', '甲', '甲', '寅', '子');
    expect(pal.includes('玉贵')).toBe(true);
    expect(pal.includes('天乙贵人'), 'B926 宫层补建天乙贵人').toBe(true);
    expect(calculatePalaceShensha('丑', '子', '寅', '甲', '甲', '寅', '子').includes('天乙贵人'), '甲日丑为天乙阳贵').toBe(true);
  });

  it('关系锁（参考表渊源）：玉贵位 ∈ 天乙位（十干）', () => {
    for (const g of GAN) {
      const tianyi = GAN_MAP.tianyi[g] ?? [];
      expect(tianyi, `${g} 玉贵位${YUGUI[g]} 应属天乙位[${tianyi}]`).toContain(YUGUI[g]);
    }
  });
});

describe('B926: 宫层 ↔ 计分 全等对拍', () => {
  it('10 干 × 12 时支：宫层玉贵命中 ⇔ lib 时柱 trigger', () => {
    for (const g of GAN) {
      for (const z of ZHI) {
        const a = calculatePalaceShensha(z, '子', '寅', g, '甲', '寅', '子').includes('玉贵');
        const r = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
          dayGan: g, dayZhi: '寅', hourGan: '庚', hourZhi: z,
        } as any);
        const b = r.some((x) => x.name === '玉贵' && x.trigger.includes('时柱'));
        expect(a, `${g}日 时${z}`).toBe(b);
      }
    }
  });
});

describe('B926: 宫层天乙贵人补建（原完全缺失）', () => {
  const TIANYI: Record<string, string[]> = {
    甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
    乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'],
    壬: ['卯', '巳'], 癸: ['卯', '巳'], 辛: ['午', '寅'],
  };

  it('十干双位：宫层天乙贵人命中位 = 通会表（日干查）', () => {
    for (const g of GAN) {
      for (const p of TIANYI[g]) {
        expect(calculatePalaceShensha(p, '子', '寅', g, '甲', '寅', '子').includes('天乙贵人'), `${g}日 天乙@${p}`).toBe(true);
      }
    }
  });

  it('宫层 ↔ 计分 全等对拍（10 干 × 12 时支）', () => {
    for (const g of GAN) {
      for (const z of ZHI) {
        const a = calculatePalaceShensha(z, '子', '寅', g, '甲', '寅', '子').includes('天乙贵人');
        const r = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
          dayGan: g, dayZhi: '寅', hourGan: '庚', hourZhi: z,
        } as any);
        const b = r.some((x) => x.name === '天乙贵人' && x.trigger.includes('时柱'));
        expect(a, `${g}日 时${z}`).toBe(b);
      }
    }
  });
});

describe('B926: 语料定案锚锁（B627 张果玉堂诀）', () => {
  it('源码载张果玉堂诀（阴贵表）与 B627 定案引据', async () => {
    const { readFileSync } = await import('node:fs');
    const calc = readFileSync(new URL('../../src/engine/bazi/shensha_calc.ts', import.meta.url), 'utf8');
    const eng = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf8');
    expect(calc).toContain('玉堂贵人 = 阴贵/夜贵');
    expect(calc).toContain('张果星宗 L460-470');
    expect(eng).toContain('玉堂诀');
    expect(eng).toContain('B627');
  });
});