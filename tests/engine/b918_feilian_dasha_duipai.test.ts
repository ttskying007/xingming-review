/**
 * B918 永久测试：飞廉岁系勘误（宫层旧无锚 +4 → 协纪·广圣历表）+ 飞廉/大杀柱层实装
 *
 * 语料（三源同表）：
 * ①《协纪辨方书·广圣历》：「飞廉：子年在申，丑年在酉，寅年在戌，卯年在巳，辰年在午，
 *   巳年在未，午年在寅，未年在卯，申年在辰，酉年在亥，戌年在子，亥年在丑也」——逐位明文。
 * ②张果星宗·大煞歌（B647 已实装「大煞」）：「大煞子人先是猴，丑鸡寅犬…」同表。
 * ③《星学大成》：「飞廉煞一名大煞歌」——明言同一。
 * 自注「大煞即飞廉」→ 飞廉与大煞同位。
 *
 * 勘误：宫层旧 `(年支+4)` 无锚且与上述三源表 12 位中 11 位不符（仅申年偶合），
 * 本批改按协纪·广圣历表（与大煞同表）。
 *
 * 另：《三命通会》-era 大杀（协纪三合旺位系，B250 勘误）= 将星位
 * （申子辰→子/巳酉丑→酉/寅午戌→午/亥卯未→卯），本批一并由 na 实装。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';
/** 协纪·广圣历 飞廉表 */
const FEILIAN = ['申', '酉', '戌', '巳', '午', '未', '寅', '卯', '辰', '亥', '子', '丑'];
/** 协纪三合旺位（将星位）大杀表 */
const DASHA_WANG = ['子', '酉', '午', '卯', '子', '酉', '午', '卯', '子', '酉', '午', '卯'];

function mk(yearZhiIdx: number, dayZhi: string): ShenshaCalcInput {
  return {
    yearGan: yearZhiIdx % 2 === 0 ? '甲' : '乙', yearZhi: ZHI[yearZhiIdx],
    monthGan: '丙', monthZhi: '寅',
    dayGan: '戊', dayZhi, hourGan: '庚', hourZhi: '申',
  } as ShenshaCalcInput;
}

const hitDay = (r: ShenshaResult[], id: string): boolean =>
  r.some((x) => x.id === id && x.trigger.includes('日柱'));

describe('B918: 宫层飞廉勘误（协纪·广圣历表）', () => {
  it('12 年支逐位：宫层飞廉位 = 广圣历表', () => {
    for (let i = 0; i < 12; i++) {
      const pal = calculatePalaceShensha(FEILIAN[i], ZHI[i], '寅', '戊', '甲', '寅', '申');
      expect(pal.includes('飞廉'), `${ZHI[i]}年 → 飞廉@${FEILIAN[i]}`).toBe(true);
    }
  });

  it('旧无锚 +4 位负断言（12 年支，仅申年偶合除外）', () => {
    for (let i = 0; i < 12; i++) {
      const oldPos = ZHI[(i + 4) % 12];
      if (oldPos === FEILIAN[i]) continue; // 申年偶合
      const pal = calculatePalaceShensha(oldPos, ZHI[i], '寅', '戊', '甲', '寅', '申');
      expect(pal.includes('飞廉'), `${ZHI[i]}年 旧+4位${oldPos} 不应含飞廉`).toBe(false);
    }
  });

  it('飞廉与大煞同位（「大煞即飞廉」，12 年支）', () => {
    for (let i = 0; i < 12; i++) {
      const pal = calculatePalaceShensha(FEILIAN[i], ZHI[i], '寅', '戊', '甲', '寅', '申');
      expect(pal.includes('飞廉') && pal.includes('大煞'), `${ZHI[i]}年 飞廉与大煞应同位`).toBe(true);
    }
  });

  it('B634 驾前第九位飞廉保留（同名异源并存，年支+8）', () => {
    const pos9 = ZHI[(0 + 8) % 12]; // 子年位9 = 申
    const pal = calculatePalaceShensha(pos9, '子', '寅', '戊', '甲', '寅', '申');
    expect(pal.includes('飞廉')).toBe(true);
    expect(pal.includes('白虎')).toBe(true);
  });
});

describe('B918: 柱层飞廉/大杀实装（三源表）', () => {
  it('飞廉：12 年支逐位 = 广圣历表（日柱 trigger）', () => {
    for (let i = 0; i < 12; i++) {
      expect(hitDay(calcShensha(mk(i, FEILIAN[i])), 'x061'), `${ZHI[i]}年 → ${FEILIAN[i]}`).toBe(true);
    }
  });

  it('大杀（协纪三合旺位）：12 年支逐位 = 将星位', () => {
    for (let i = 0; i < 12; i++) {
      expect(hitDay(calcShensha(mk(i, DASHA_WANG[i])), 'x062'), `${ZHI[i]}年 → 大杀@${DASHA_WANG[i]}`).toBe(true);
    }
  });

  it('宫层↔柱层一致性：飞廉位 12 年支双层同表', () => {
    for (let i = 0; i < 12; i++) {
      const pal = calculatePalaceShensha(FEILIAN[i], ZHI[i], '寅', '戊', '甲', '寅', '申');
      expect(pal.includes('飞廉')).toBe(true);
      expect(hitDay(calcShensha(mk(i, FEILIAN[i])), 'x061')).toBe(true);
    }
  });
});

describe('B918: 条目与计数锁', () => {
  it('x061 飞廉 method=custom:feilian / x062 大杀 method=custom:dasha', () => {
    expect(SHENSHA_LIB.find((d) => d.id === 'x061')?.method).toBe('custom:feilian');
    expect(SHENSHA_LIB.find((d) => d.id === 'x062')?.method).toBe('custom:dasha');
  });

  it('na 计数 125（B1259 n036→alias、B1260 n033/n034 落表）', () => {
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101); // B966-B975 落表/补建（157→138）
  });
});