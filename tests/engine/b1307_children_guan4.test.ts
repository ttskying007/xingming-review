/**
 * B1307 永久测试：小儿关煞第四批（水火关 c069 实装 + 下情关 c090 / 金锁匙关 c091 补录）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan1_xiaoer_guansha_yuanwen.txt
 * （識典古籍 HY1442 卷一袁天罡小儿关煞类例，B1297 落盘）。
 * 锁：①判定矩阵（命中+不中）②柱位基准=时柱（卷末总纲「小兒之命當論時辰爲主」）
 * ③注册与接线一致性（method children:* 前缀）。
 */
import { describe, it, expect } from 'vitest';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function input(parts: {
  y?: [string, string]; m?: [string, string]; d?: [string, string]; h?: [string, string];
}): ShenshaCalcInput {
  const [yearGan = '甲', yearZhi = '子'] = parts.y ?? [];
  const [monthGan = '丙', monthZhi = '寅'] = parts.m ?? [];
  const [dayGan = '甲', dayZhi = '午'] = parts.d ?? [];
  const [hourGan = '甲', hourZhi = '子'] = parts.h ?? [];
  return { yearGan, yearZhi, monthGan, monthZhi, dayGan, dayZhi, hourGan, hourZhi };
}

function hasId(results: ShenshaResult[], id: string): boolean {
  return results.some((r) => r.id === id);
}

describe('B1307 小儿关煞第四批', () => {
  it('三条注册且接线一致（c069 实装/c090/c091 补录，method children:*）', () => {
    for (const id of ['c069', 'c090', 'c091']) {
      const d = SHENSHA_LIB.find((x) => x.id === id);
      expect(d, `${id} 应存在`).toBeDefined();
      expect(d!.method.startsWith('children:'), `${id} 应为 children:* 可算`).toBe(true);
    }
  });

  it('c069 水火关：春戌未/夏丑辰/秋丑戌/冬未辰（查时支）', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['甲', '戌'] }));
    expect(hasId(hit1, 'c069'), '春忌戌未，戌时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['戊', '午'], d: ['戊', '辰'], h: ['辛', '丑'] }));
    expect(hasId(hit2, 'c069'), '夏忌丑辰，丑时命中').toBe(true);
    const hit3 = calcShensha(input({ y: ['甲', '子'], m: ['壬', '子'], d: ['戊', '辰'], h: ['庚', '辰'] }));
    expect(hasId(hit3, 'c069'), '冬忌未辰，辰时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['丙', '子'] }));
    expect(hasId(miss, 'c069'), '春忌戌未，子时不中').toBe(false);
  });

  it('c090 下情关：春寅酉子/夏戌亥巳/秋申丑/冬子午（查时支）', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['壬', '子'] }));
    expect(hasId(hit1, 'c090'), '春忌寅酉子，子时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '申'], d: ['戊', '辰'], h: ['乙', '丑'] }));
    expect(hasId(hit2, 'c090'), '秋忌申丑，丑时命中').toBe(true);
    const hit3 = calcShensha(input({ y: ['甲', '子'], m: ['壬', '子'], d: ['戊', '辰'], h: ['庚', '午'] }));
    expect(hasId(hit3, 'c090'), '冬忌子午，午时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['壬', '子'], d: ['戊', '辰'], h: ['甲', '戌'] }));
    expect(hasId(miss, 'c090'), '冬忌子午，戌时不中').toBe(false);
  });

  it('c091 金锁匙关：正七申/二八酉/三九戌/四十亥/五十一子/六十二丑（月支序组查时支）', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['壬', '申'] }));
    expect(hasId(hit1, 'c091'), '正（寅）七月申，申时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['癸', '酉'] }));
    expect(hasId(hit2, 'c091'), '二（卯）八月酉，酉时命中').toBe(true);
    const hit3 = calcShensha(input({ y: ['甲', '子'], m: ['壬', '子'], d: ['戊', '辰'], h: ['甲', '子'] }));
    expect(hasId(hit3, 'c091'), '五十一月（子月）子，子时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['丙', '寅'] }));
    expect(hasId(miss, 'c091'), '正（寅）七月申，寅时不中').toBe(false);
  });
});
