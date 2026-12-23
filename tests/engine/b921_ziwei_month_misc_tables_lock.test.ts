/**
 * B921 永久测试：紫微四张月系杂曜表零测试覆盖收口（解神/天巫/天月/阴煞）
 *
 * 背景：紫微杂曜表覆盖率扫描发现 4 张月系表 `JIESHEN_TABLE / TIANWU_TABLE /
 * TIANYUE_MISC_TABLE / YINSHA_TABLE` 在 tests/ 中**零直接引用**（B438 覆盖的是
 * 破碎/孤辰寡宿/蜚廉/天厨/天福等其他表）。本批补锁，防静默漂移。
 *
 * 语料（源码注记已载，B236 勘误轮定稿）：
 * ①解神：协纪辨方书·歷例「正二月申三四月戌五六月子七八月寅九十月辰十一十二月午」
 *   （两月一宫，非逐月顺行）+ iztro getMonthlyStarIndex 同式。
 * ②天巫：安天巫诀「正五九月在巳，二六十月在申，三七十一在寅，四八十二在亥」
 *   + iztro 同式（旧「年支三合局」类比推测 B236 废置）。
 * ③天月：安天月诀「一犬二蛇三在龙，四虎五羊六兔宫，七猪八羊九在虎，十马冬犬腊寅中」
 *   + iztro 同式（旧「戌宫起正月逐月顺行」B236 废置）。
 * ④阴煞：安阴煞诀「正七月在寅，二八月在子，三九月在戌，四十月在申，五十一在午，
 *   六十二在辰」+ iztro 同式。
 *
 * 注：SANTAI_TABLE / BAZUO_TABLE 已在源码标注「[废弃·批次61]」，正确实现在
 * ziwei_engine 杂曜段（依赖左辅/右弼宫+生日，无法静态查表）——故不纳入本锁。
 */
import { describe, it, expect } from 'vitest';
import {
  JIESHEN_TABLE, TIANWU_TABLE, TIANYUE_MISC_TABLE, YINSHA_TABLE,
} from '../../src/engine/ziwei/ziwei_misc_stars';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const idx = (z: string): number => ZHI.indexOf(z);

/** 诀→表（逐月，month-1 索引） */
const JIESHEN_YUE = [8, 8, 10, 10, 0, 0, 2, 2, 4, 4, 6, 6];       // 申申戌戌子子寅寅辰辰午午
const TIANWU_YUE = [5, 8, 2, 11, 5, 8, 2, 11, 5, 8, 2, 11];       // 巳申寅亥（四循环）
const TIANYUE_YUE = [10, 5, 4, 2, 7, 3, 11, 7, 2, 6, 10, 2];      // 戌巳辰寅未卯亥未寅午戌寅
const YINSHA_YUE = [2, 0, 10, 8, 6, 4, 2, 0, 10, 8, 6, 4];        // 寅子戌申午辰（六循环）

describe('B921: 四张月系杂曜表值锁（与诀逐字对应）', () => {
  it('解神：正二月申、三四月戌、五六月子、七八月寅、九十月辰、十一十二月午', () => {
    expect(JIESHEN_TABLE).toEqual(JIESHEN_YUE);
    for (let m = 1; m <= 12; m++) {
      expect(ZHI[JIESHEN_TABLE[m - 1]], `${m}月解神`).toBe(ZHI[JIESHEN_YUE[m - 1]]);
    }
  });

  it('天巫：正五九月巳、二六十月申、三七十一月寅、四八十二月亥', () => {
    expect(TIANWU_TABLE).toEqual(TIANWU_YUE);
    expect(ZHI[TIANWU_TABLE[0]]).toBe('巳');
    expect(ZHI[TIANWU_TABLE[1]]).toBe('申');
    expect(ZHI[TIANWU_TABLE[2]]).toBe('寅');
    expect(ZHI[TIANWU_TABLE[3]]).toBe('亥');
  });

  it('天月：一犬二蛇三龙四虎五羊六兔七猪八羊九虎十马冬犬腊寅', () => {
    expect(TIANYUE_MISC_TABLE).toEqual(TIANYUE_YUE);
    const want = ['戌', '巳', '辰', '寅', '未', '卯', '亥', '未', '寅', '午', '戌', '寅'];
    want.forEach((z, i) => expect(ZHI[TIANYUE_MISC_TABLE[i]], `${i + 1}月天月`).toBe(z));
  });

  it('阴煞：正七月寅、二八月子、三九月戌、四十月申、五十一月午、六十二月辰', () => {
    expect(YINSHA_TABLE).toEqual(YINSHA_YUE);
    for (let m = 1; m <= 12; m++) {
      expect(ZHI[YINSHA_TABLE[m - 1]], `${m}月阴煞`).toBe(ZHI[YINSHA_YUE[m - 1]]);
    }
  });
});

describe('B921: 运行时落宫（消费索引 month-1 端到端）', () => {
  const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: '庚', yearZhi: '午', gender: 'male' };

  function starPalace(chart: ReturnType<typeof calculateZiweiChart>, star: string): number {
    for (const p of chart.palaces) {
      if (p.mainStars.includes(star) || p.auxStars.includes(star) || p.shaStars.includes(star) || p.miscStars.includes(star)) return p.index;
    }
    return -1;
  }

  it('农历六月：解神@子(0)/天巫@申(8)/天月@卯(3)/阴煞@辰(4)（表[5] 端到端）', () => {
    const chart = calculateZiweiChart(BJ as any);
    expect(starPalace(chart, '解神'), '解神').toBe(JIESHEN_YUE[5]);
    expect(starPalace(chart, '天巫'), '天巫').toBe(TIANWU_YUE[5]);
    expect(starPalace(chart, '天月'), '天月').toBe(TIANYUE_YUE[5]);
    expect(starPalace(chart, '阴煞'), '阴煞').toBe(YINSHA_YUE[5]);
  });

  it('农历正月：解神@申(8)/天巫@巳(5)/天月@戌(10)/阴煞@寅(2)（表[0] 端到端）', () => {
    const chart = calculateZiweiChart({ ...BJ, lunarMonth: 1 } as any);
    expect(starPalace(chart, '解神')).toBe(idx('申'));
    expect(starPalace(chart, '天巫')).toBe(idx('巳'));
    expect(starPalace(chart, '天月')).toBe(idx('戌'));
    expect(starPalace(chart, '阴煞')).toBe(idx('寅'));
  });
});

describe('B921: 三台/八座 正确路径验证（engine 杂曜段，非废弃静态表）', () => {
  const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: '庚', yearZhi: '午', gender: 'male' };

  function starPalace(chart: ReturnType<typeof calculateZiweiChart>, star: string): number {
    for (const p of chart.palaces) {
      if (p.mainStars.includes(star) || p.auxStars.includes(star) || p.shaStars.includes(star) || p.miscStars.includes(star)) return p.index;
    }
    return -1;
  }
  const mod = (n: number, m: number): number => ((n % m) + m) % m;

  it('三台=左辅宫+(日-1)顺行 / 八座=右弼宫-(日-1)逆行（《全书》安三台八座二星诀）', () => {
    const chart = calculateZiweiChart(BJ as any);
    const zuofu = starPalace(chart, '左辅');
    const youbi = starPalace(chart, '右弼');
    expect(zuofu, '左辅应安放').toBeGreaterThanOrEqual(0);
    expect(youbi, '右弼应安放').toBeGreaterThanOrEqual(0);
    expect(starPalace(chart, '三台')).toBe(mod(zuofu + BJ.lunarDay - 1, 12));
    expect(starPalace(chart, '八座')).toBe(mod(youbi - (BJ.lunarDay - 1), 12));
  });

  it('生日变化驱动三台/八座位移（非静态月表）', () => {
    const c1 = calculateZiweiChart({ ...BJ, lunarDay: 1 } as any);
    const c2 = calculateZiweiChart({ ...BJ, lunarDay: 5 } as any);
    expect(starPalace(c1, '三台')).toBe(starPalace(c1, '左辅'));
    expect(starPalace(c2, '三台')).toBe(mod(starPalace(c2, '左辅') + 4, 12));
  });
});

describe('B921: 废弃表不纳入锁（防误用）', () => {
  it('SANTAI_TABLE/BAZUO_TABLE 源码标注 [废弃·批次61]（正确实现在 engine 杂曜段）', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../../src/engine/ziwei/ziwei_misc_stars.ts', import.meta.url), 'utf8');
    expect(src).toContain('[废弃·批次61]');
    expect(src).toContain('勿再使用');
  });
});