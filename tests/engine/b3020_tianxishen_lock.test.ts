/**
 * B3020 锁：天喜神（四时系）j077（《三命通会》L705）
 *
 * 语料锚（docs/gj/sanming_tonghui.html 剥标签行号）：
 * - L705「此外又有天喜神春戌夏丑秋辰冬未遇者主欢欣」——月支三会方定季节：
 *   寅卯辰春→戌 / 巳午未夏→丑 / 申酉戌秋→辰 / 亥子丑冬→未；四柱任一支命中
 *   （「遇者」通行解，柱位原文未明言=诚实注记）。
 * - 与 j022 天喜（红鸾系 (21-yIdx)%12 年支婚恋义）撞名另义分条——j022/j077 并存
 *   互不干扰（B3017 挂账裁决清偿）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const mk = (o: Partial<ShenshaCalcInput>): ShenshaCalcInput =>
  ({ yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '庚', dayZhi: '子', hourGan: '壬', hourZhi: '子', gender: 'male', ...o } as ShenshaCalcInput);
const has = (r: { id: string }[], id: string) => r.map((x) => x.id).includes(id);
const sc = (r: { id: string; score: number }[], id: string) => r.find((x) => x.id === id)!.score;

describe('B3020 天喜神四时系 j077（L705）', () => {
  it('春月（寅卯辰）四柱见戌 → 命中 +2', () => {
    // 默认月支寅=春，时柱换戌
    const r = calcShensha(mk({ hourZhi: '戌', hourGan: '甲' }));
    expect(has(r, 'j077')).toBe(true);
    expect(sc(r, 'j077')).toBe(2);
  });
  it('夏月（午）四柱见丑 → 命中', () => {
    const r = calcShensha(mk({ monthZhi: '午', monthGan: '庚', dayZhi: '丑', dayGan: '癸' }));
    expect(has(r, 'j077')).toBe(true);
  });
  it('秋月（酉）四柱见辰 → 命中', () => {
    const r = calcShensha(mk({ monthZhi: '酉', monthGan: '癸', dayZhi: '辰', dayGan: '壬' }));
    expect(has(r, 'j077')).toBe(true);
  });
  it('冬月（子月）四柱见未 → 命中', () => {
    const r = calcShensha(mk({ monthZhi: '子', monthGan: '丙', dayZhi: '未', dayGan: '辛' }));
    expect(has(r, 'j077')).toBe(true);
  });
  it('春月四柱无戌（子子子+时辰换寅）→ 不命中', () => {
    // 默认月支寅=春目标戌；柱支=子/子/寅——日柱换寅避开戌
    const r = calcShensha(mk({ dayZhi: '寅', dayGan: '甲', hourZhi: '卯', hourGan: '丁' }));
    expect(has(r, 'j077')).toBe(false);
  });
  it('季节错配（春月见辰=秋喜）→ 不命中', () => {
    const r = calcShensha(mk({ dayZhi: '辰', dayGan: '壬' }));
    expect(has(r, 'j077')).toBe(false);
  });
});

describe('B3020 与 j022 天喜并存（撞名另义）', () => {
  it('j022 红鸾系仍在库且判据独立（年支口径）', () => {
    const e = SHENSHA_LIB.find((x) => x.id === 'j022')!;
    expect(e.name).toBe('天喜');
    expect(e.method).toBe('tianxi:year');
    const e77 = SHENSHA_LIB.find((x) => x.id === 'j077')!;
    expect(e77.name).toBe('天喜神');
    expect(e77.method).toBe('custom:tianxishen');
    expect(e77.meaning).toContain('撞名另义');
    expect(e77.meaning).toContain('春戌夏丑秋辰冬未');
  });
});
