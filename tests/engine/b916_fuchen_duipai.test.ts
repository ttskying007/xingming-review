/**
 * B916 永久测试：浮沉煞实装（柱层）+ 宫层双计算器一致性
 *
 * 语料锚（双源同式）：
 * ①《三命通会》：「浮沉煞【血刃同】从戌上起子逆行至本生年住却从年宫数看在何宫，
 *   只在财帛宫名串[骨]…」
 * ②《星学大成》歌：「血刃浮沉及解神，戌上分明」+ 张果星宗流年表
 *   「戌酉申未午巳辰卯寅丑子亥」（子年→戌、丑年→酉…亥年→亥）。
 *
 * 背景：本规则宫层（bazi_engine calculatePalaceShensha）已由 B239 对拍勘误实装，
 * 但 shensha_lib x088 浮沉仍为 na（柱层不计分）——双计算器不对称（B640 主题）。
 * 本批次柱层对齐：method na → custom:fuchen（评分 -2 按 lib 原声明生效）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { calculatePalaceShensha, calculatePillarShensha } from '../../src/engine/bazi/bazi_engine';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';
/** 浮沉位（戌起子年逆数）：子→戌、丑→酉… */
const fuchenOf = (yearZhiIdx: number): string => ZHI[(10 - yearZhiIdx + 12) % 12];

function mk(yearZhiIdx: number, dayZhiIdx: number): ShenshaCalcInput {
  const yz = ZHI[yearZhiIdx];
  const yearGan = yearZhiIdx % 2 === 0 ? '甲' : '乙'; // 阳支配阳干
  return {
    yearGan, yearZhi: yz, monthGan: '丙', monthZhi: '寅',
    dayGan: '戊', dayZhi: ZHI[dayZhiIdx], hourGan: '庚', hourZhi: '申',
  } as ShenshaCalcInput;
}

const hitDay = (r: ShenshaResult[], id: string): boolean =>
  r.some((x) => x.id === id && x.trigger.includes('日柱'));

describe('B916: 浮沉柱层命中（张果表全扫）', () => {
  it('12 年支全扫：张果表「戌酉申未午巳辰卯寅丑子亥」逐位对拍', () => {
    const want = '戌酉申未午巳辰卯寅丑子亥';
    for (let i = 0; i < 12; i++) {
      const target = ZHI.indexOf(want[i]);
      expect(hitDay(calcShensha(mk(i, target)), 'x088'), `${ZHI[i]}年 → 浮沉${want[i]} 应命中`).toBe(true);
    }
  });

  it('负断：邻位不命中（子年 日支酉）', () => {
    expect(hitDay(calcShensha(mk(0, ZHI.indexOf('酉'))), 'x088')).toBe(false);
  });

  it('与宫层 B239 规则一致（双计算器一致性）：宫层命中位 ≡ 柱层命中位', () => {
    for (let i = 0; i < 12; i++) {
      const yz = ZHI[i];
      const pos = fuchenOf(i);
      // 宫层：palaceZhi = 浮沉位 → 含「浮沉」
      const palaceHit = calculatePalaceShensha(pos, yz, '寅', '戊', '甲', '寅', '申');
      expect(palaceHit.includes('浮沉'), `宫层 ${yz}年 ${pos} 应含浮沉`).toBe(true);
      // 宫层负断
      const other = ZHI[(i + 3) % 12];
      if (other !== pos) {
        const palaceMiss = calculatePalaceShensha(other, yz, '寅', '戊', '甲', '寅', '申');
        expect(palaceMiss.includes('浮沉'), `宫层 ${yz}年 ${other} 不应含浮沉`).toBe(false);
      }
      // 柱层：日支 = 浮沉位 → 命中
      expect(hitDay(calcShensha(mk(i, ZHI.indexOf(pos))), 'x088')).toBe(true);
    }
  });

  it('柱层显示面不对称登记：calculatePillarShensha 未含「浮沉」（待办，非本批范围）', () => {
    // 本批仅做「计分（shensha_calc）↔ 宫层（calculatePalaceShensha）」对齐；
    // bazi_engine calculatePillarShensha（柱层显示面）另有其表，本批扫描确认未含浮沉
    // ——柱层显示缺口登记台账（后续批次评估补齐）。
    for (let i = 0; i < 12; i++) {
      const yz = ZHI[i];
      const pos = fuchenOf(i);
      const r = calculatePillarShensha(pos, yz, pos, '戊', '甲', '寅');
      expect(r.includes('浮沉'), `${yz}年 柱层显示面当前未含浮沉（已登记）`).toBe(false);
    }
  });
});

describe('B916: 浮沉条目与计数锁', () => {
  it('x088 浮沉 method=custom:fuchen、base=年支、score=-2 不变', () => {
    const d = SHENSHA_LIB.find((x) => x.id === 'x088');
    expect(d?.method).toBe('custom:fuchen');
    expect(d?.base).toBe('年支');
    expect(d?.score).toBe(-2);
  });

  it('na 计数 125（B1259 n036→alias、B1260 n033/n034 落表）', () => {
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101); // B966-B975 落表/补建（157→138）
  });
});