/**
 * B927 永久测试：宫层三处补建——禄神（主名）/金舆/攀鞍
 *
 * 背景（B926 同型「整星缺失」扫描）：对照 柱层显示(39) / lib(329) / 宫层 三面星目，发现：
 *  ① **禄神**：lib j010（日干查，score 7）为主条、j011 禄勋 = `alias:禄神`；宫层旧仅有别名
 *     「禄勋」（且取年干+日干）——主名缺失且基准过宽。
 *  ② **金舆**：lib j016（日干查，score 5）有、柱层（金舆=禄神顺移两位）有；宫层无。
 *  ③ **攀鞍**：柱层（B630）有、宫层无（lib 亦无条目，B640 记「无漂移面」）。
 *
 * 语料：
 *  - 禄：通会「禄者，日干临官之地」（LU_MAP 甲寅/乙卯/丙巳/丁午/戊巳/己午/庚申/辛酉/壬亥/癸子）。
 *  - 金舆：禄神顺移两位（甲辰/乙巳/丙未/丁申/戊未/己申/庚戌/辛亥/壬丑/癸寅；lib 已注）。
 *  - 攀鞍：通会 L525「驿马后一辰为攀鞍，喻人乘马须加鞍也」+神峰 L1293 马前序列+珞琭子
 *    「攀鞍践禄者佩印乘轩」；位表 申子辰→丑、寅午戌→未、巳酉丑→戌、亥卯未→辰（年支或日支）。
 */
import { describe, it, expect } from 'vitest';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { calcShensha } from '../../src/engine/bazi/shensha_calc';

const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');

const LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const JINYU: Record<string, string> = {
  甲: '辰', 乙: '巳', 丙: '未', 丁: '申', 戊: '未', 己: '申', 庚: '戌', 辛: '亥', 壬: '丑', 癸: '寅',
};
/** 攀鞍（驿马后一辰）：三合组键 0=申子辰 1=巳酉丑 2=寅午戌 3=亥卯未 */
const PANAN = ['丑', '戌', '未', '辰'];

describe('B927: 宫层禄神（主名补建，日干查）', () => {
  it('十干逐位：宫层禄神命中位 = LU_MAP[日干]', () => {
    for (const g of GAN) {
      const pal = calculatePalaceShensha(LU[g], '子', '寅', g, '甲', '寅', '子');
      expect(pal.includes('禄神'), `${g}日 禄神@${LU[g]}`).toBe(true);
      expect(pal.includes('禄勋'), `${g}日 禄勋同现（alias）`).toBe(true);
    }
  });

  it('基准收窄：年干不再触发禄勋（旧年干+日干 → 日干）', () => {
    // 甲年、丙日：丙禄巳（日干位）；甲禄寅（年干位）——按新基准 寅 不应禄勋
    expect(calculatePalaceShensha('寅', '子', '寅', '丙', '甲', '寅', '子').includes('禄勋'), '年干禄位不应禄勋').toBe(false);
    expect(calculatePalaceShensha('巳', '子', '寅', '丙', '甲', '寅', '子').includes('禄勋')).toBe(true);
  });

  it('宫层 ↔ 计分 全等对拍（禄神，10 干 × 12 时支）', () => {
    for (const g of GAN) {
      for (const z of ZHI) {
        const a = calculatePalaceShensha(z, '子', '寅', g, '甲', '寅', '子').includes('禄神');
        const r = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
          dayGan: g, dayZhi: '寅', hourGan: '庚', hourZhi: z,
        } as any);
        const b = r.some((x) => x.name === '禄神' && x.trigger.includes('时柱'));
        expect(a, `${g}日 时${z}`).toBe(b);
      }
    }
  });
});

describe('B927: 宫层金舆补建（日干查）', () => {
  it('十干逐位命中 + 宫层↔计分全等对拍', () => {
    for (const g of GAN) {
      for (const z of ZHI) {
        const a = calculatePalaceShensha(z, '子', '寅', g, '甲', '寅', '子').includes('金舆');
        const r = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
          dayGan: g, dayZhi: '寅', hourGan: '庚', hourZhi: z,
        } as any);
        const b = r.some((x) => x.name === '金舆' && x.trigger.includes('时柱'));
        expect(a, `${g}日 时${z}`).toBe(b);
      }
    }
    // 逐干正位
    for (const g of GAN) {
      expect(calculatePalaceShensha(JINYU[g], '子', '寅', g, '甲', '寅', '子').includes('金舆'), `${g}日 金舆@${JINYU[g]}`).toBe(true);
    }
  });
});

describe('B927: 宫层攀鞍补建（年支/日支三合局）', () => {
  it('12 年支逐位：申子辰→丑、寅午戌→未、巳酉丑→戌、亥卯未→辰', () => {
    for (const yz of ZHI) {
      const key = ZHI.indexOf(yz) % 4;
      expect(calculatePalaceShensha(PANAN[key], yz, '寅', '甲', '甲', '寅', '子').includes('攀鞍'), `${yz}年 攀鞍@${PANAN[key]}`).toBe(true);
    }
  });

  it('日支系亦触发（双基准，与柱层 B630 同律）', () => {
    // 年支 子（申子辰→丑）、日支 寅（寅午戌→未）：宫位 未 应由日支触发
    expect(calculatePalaceShensha('未', '子', '寅', '甲', '甲', '寅', '子').includes('攀鞍')).toBe(true);
  });

  it('与柱层显示同表（B640）：宫层位 ⇔ 柱层 calculatePillarShensha 含攀鞍', async () => {
    const { calculatePillarShensha } = await import('../../src/engine/bazi/bazi_engine');
    for (const yz of ZHI) {
      const key = ZHI.indexOf(yz) % 4;
      const pos = PANAN[key];
      const pil = calculatePillarShensha(pos, yz, yz, '甲', '甲', '寅');
      expect(pil.includes('攀鞍'), `柱层 ${yz}年 ${pos}`).toBe(true);
      expect(calculatePalaceShensha(pos, yz, yz, '甲', '甲', '寅', '子').includes('攀鞍'), `宫层 ${yz}年 ${pos}`).toBe(true);
    }
  });
});