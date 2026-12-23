/**
 * B914/B919 永久测试：三丘/五墓（月建季节系）+ 三面口径一致性
 *
 * B919 口径统一（重要）：B914 原以「年命纳音本家墓」系实装计分，但柱层 B244/宫层
 * 显示面同用「神峰通考·三丘五墓歌」月建季节系——同名两派并存违反 B640 一致性。
 * B919 统一计分为月建季节系（与显示面同派），纳音系登记异说。
 *
 * 语料：
 * ①《神峰通考·三丘五墓》歌：「春丑夏龙秋即未，三冬逢犬是三丘，欲知五墓对宫是」
 *   ——寅卯辰→丑、巳午未→辰、申酉戌→未、亥子丑→戌；五墓=三丘对冲。
 * ②（异说登记不采）《三命通会》L5698「己巳木命得乙未日生，此是本家三丘」+
 *   《五行精纪》L3479「金人以丑为三丘五墓」——年命纳音本家墓系。
 * ③（异说登记）《五行精纪》L4197 引《三命纂要》「三丘男未申女丑寅、五墓男丑寅女申未」。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { calculatePalaceShensha, calculatePillarShensha } from '../../src/engine/bazi/bazi_engine';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';

/** 月建季节三丘位（神峰歌）：寅卯辰→丑、巳午未→辰、申酉戌→未、亥子丑→戌 */
function sanqiuOf(monthZhi: string): string {
  const mIdx = ZHI.indexOf(monthZhi);
  return ZHI[[1, 4, 7, 10][Math.floor(((mIdx - 2 + 12) % 12) / 3)]];
}

function mk(monthZhi: string, dayZhi: string): ShenshaCalcInput {
  return {
    yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi,
    dayGan: '戊', dayZhi, hourGan: '庚', hourZhi: '申',
  } as ShenshaCalcInput;
}

const hitDay = (r: ShenshaResult[], id: string): boolean =>
  r.some((x) => x.id === id && x.trigger.includes('日柱'));

describe('B919: 三丘（月建季节系）12 月支全扫', () => {
  it('神峰歌逐月：春丑夏龙秋未三冬犬', () => {
    const want: Record<string, string> = {
      '寅': '丑', '卯': '丑', '辰': '丑',
      '巳': '辰', '午': '辰', '未': '辰',
      '申': '未', '酉': '未', '戌': '未',
      '亥': '戌', '子': '戌', '丑': '戌',
    };
    for (const [m, pos] of Object.entries(want)) {
      expect(sanqiuOf(m), `${m}月三丘`).toBe(pos);
      expect(hitDay(calcShensha(mk(m, pos)), 'n031'), `${m}月 → 三丘@${pos}`).toBe(true);
    }
  });

  it('负断：非本季三丘位不命中（寅月日支未）', () => {
    expect(hitDay(calcShensha(mk('寅', '未')), 'n031')).toBe(false);
  });

  it('五墓 = 三丘对宫（神峰歌「欲知五墓对宫是」，12 月支）', () => {
    for (const m of ZHI.split('')) {
      const sq = sanqiuOf(m);
      const wm = ZHI[(ZHI.indexOf(sq) + 6) % 12];
      expect(hitDay(calcShensha(mk(m, wm)), 'n030'), `${m}月 → 五墓@${wm}`).toBe(true);
      expect(hitDay(calcShensha(mk(m, sq)), 'n030'), `${m}月 三丘位不应为五墓`).toBe(false);
    }
  });
});

describe('B919: 三面口径一致性（计分 ↔ 柱层显示 ↔ 宫层显示，B640）', () => {
  it('12 月支：三丘/五墓 计分位 ≡ 柱层显示位 ≡ 宫层显示位', () => {
    for (const m of ZHI.split('')) {
      const sq = sanqiuOf(m);
      const wm = ZHI[(ZHI.indexOf(sq) + 6) % 12];
      // 宫层
      expect(calculatePalaceShensha(sq, '子', '寅', '戊', '甲', m, '申').includes('三丘'), `${m}月宫层三丘@${sq}`).toBe(true);
      expect(calculatePalaceShensha(wm, '子', '寅', '戊', '甲', m, '申').includes('五墓'), `${m}月宫层五墓@${wm}`).toBe(true);
      // 柱层显示
      expect(calculatePillarShensha(sq, '子', '寅', '戊', '甲', m).includes('三丘'), `${m}月柱层三丘@${sq}`).toBe(true);
      expect(calculatePillarShensha(wm, '子', '寅', '戊', '甲', m).includes('五墓'), `${m}月柱层五墓@${wm}`).toBe(true);
      // 计分
      expect(hitDay(calcShensha(mk(m, sq)), 'n031')).toBe(true);
      expect(hitDay(calcShensha(mk(m, wm)), 'n030')).toBe(true);
    }
  });
});

describe('B919: 条目与计数锁', () => {
  it('n031 三丘=custom:sanqiuwumu / n030 五墓=custom:wumu（base 月支）', () => {
    const sq = SHENSHA_LIB.find((d) => d.id === 'n031');
    const wm = SHENSHA_LIB.find((d) => d.id === 'n030');
    expect(sq?.method).toBe('custom:sanqiuwumu');
    expect(sq?.base).toBe('月支');
    expect(wm?.method).toBe('custom:wumu');
    expect(wm?.base).toBe('月支');
  });

  it('异说登记锁：纳音系已不采（n031 meaning 注明）', () => {
    const d = SHENSHA_LIB.find((x) => x.id === 'n031');
    expect(d?.meaning).toContain('神峰通考');
    expect(d?.meaning).toContain('B640 一致性');
  });

  it('na 计数 101（B1449 对齐终态）/ alias 7（B1259 n036→alias 后再增 1：j011 禄勋等 B3253 登记口径）', () => {
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101); // B966-B975 落表/补建（157→138）
    expect(SHENSHA_LIB.filter((d) => d.method.startsWith('alias:')).length).toBe(7); // B3253 宽化：6→7（后续批次 alias 化 +1）
  });
});