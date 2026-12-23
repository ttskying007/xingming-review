/** B5565 —— moveInDate 必须在所有读 moveInYear 的流派生效（不只玄空） */
import { describe, it, expect } from 'vitest';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang/index';
import { resolveMoveInYear } from '../../src/engine/fengshui/yang/move_in';
import { calcYearFlyingStar } from '../../src/engine/fengshui/yang/liunian_data';

const INPUT = { sitting: '子', facing: '午', moveInDate: '2018-09-01', ownerBirthYear: 1990, gender: 'male' } as any;

const school = (r: any, s: string) => r.results.find((x: any) => x.school === s);

describe('B5565 入住日期全链', () => {
  it('① 解析器：moveInDate → 2018；moveInYear 优先', () => {
    expect(resolveMoveInYear(INPUT)).toBe(2018);
    expect(resolveMoveInYear({ ...INPUT, moveInYear: 2020 })).toBe(2020);
    expect(resolveMoveInYear({})).toBeUndefined();
  });
  it('② 玄空/大运/蒋氏/大卦 都按 2018 取 8 运', () => {
    const r: any = analyzeYangHouse(INPUT);
    expect(school(r, 'xuankong')?.details?.chart?.period).toBe(8);
    expect(school(r, 'dayuanyuan')?.details?.currentPeriod).toBe(8);
    expect(school(r, 'jiangxuankong')?.details?.period).toBe(8);
    expect(school(r, 'xuankongdagua')?.details?.currentPeriod).toBe(8);
  });
  it('③ 九星飞泊按 2018 取年星（不再按当前年）', () => {
    const r: any = analyzeYangHouse(INPUT);
    expect(school(r, 'jiuxingfeipo')?.details?.yearStar).toBe(calcYearFlyingStar(2018));
  });
});
