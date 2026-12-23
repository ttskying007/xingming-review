/**
 * B924 永久测试：勾神/绞杀 性别感知（宫层对齐 lib）+ 驾前默认口径保留
 *
 * 语料（两系）：
 * ①通会系（《三命通会》L691，B764 已实装 lib）：「阳男阴女命前三辰为勾、命后三辰为绞，
 *   阴男阳女命前三辰为绞、命后三辰为勾」——**性别而定**。
 * ②驾前系（B613 锚：张果例二位序/命理探源 L675/神峰流年星耀）：勾神@位三（年支+3）、
 *   绞杀@位十（年支+9≡−3），年支基准、**性别无关**。
 * 两系在阳男阴女下重合（+3/−3），阴男阳女下互换——B924 前宫层只实现驾前系，
 * 使阴男阳女盘显示位与计分位不一致（探针捕获）。
 *
 * 修复（B924）：calculatePalaceShensha 增可选 gender；提供时按通会判（与 lib
 * custom:goushen/jiaoshen 对齐）；未提供时沿用驾前默认（阳男阴女口径，向后兼容，
 * B613 守门不变）。processor 主报告链已贯通 gender。
 */
import { describe, it, expect } from 'vitest';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';

const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');
const YANG_GAN = ['甲', '丙', '戊', '庚', '壬'];

describe('B924: 宫层勾神/绞杀（提供 gender → 通会系）', () => {
  it('阳年男（甲子年男）：勾=+3、绞=+9（与驾前系重合）', () => {
    const yz = '子', y = ZHI.indexOf(yz);
    expect(calculatePalaceShensha(ZHI[(y + 3) % 12], yz, '寅', '甲', '甲', '寅', '子', 'male').includes('勾神')).toBe(true);
    expect(calculatePalaceShensha(ZHI[(y + 9) % 12], yz, '寅', '甲', '甲', '寅', '子', 'male').includes('绞杀')).toBe(true);
    expect(calculatePalaceShensha(ZHI[(y + 9) % 12], yz, '寅', '甲', '甲', '寅', '子', 'male').includes('勾神')).toBe(false);
  });

  it('阴年男（乙丑年男）：勾=−3（位十一）、绞=+3（互换）', () => {
    const yz = '丑', y = ZHI.indexOf(yz);
    expect(calculatePalaceShensha(ZHI[(y - 3 + 12) % 12], yz, '寅', '甲', '乙', '寅', '子', 'male').includes('勾神'), '阴男勾=−3').toBe(true);
    expect(calculatePalaceShensha(ZHI[(y + 3) % 12], yz, '寅', '甲', '乙', '寅', '子', 'male').includes('绞杀'), '阴男绞=+3').toBe(true);
  });

  it('阴年女（乙丑年女）：勾=+3、绞=−3（=阳男口径）', () => {
    const yz = '丑', y = ZHI.indexOf(yz);
    expect(calculatePalaceShensha(ZHI[(y + 3) % 12], yz, '寅', '甲', '乙', '寅', '子', 'female').includes('勾神')).toBe(true);
    expect(calculatePalaceShensha(ZHI[(y - 3 + 12) % 12], yz, '寅', '甲', '乙', '寅', '子', 'female').includes('绞杀')).toBe(true);
  });

  it('阳年女（甲子年女）：勾=−3、绞=+3（互换）', () => {
    const yz = '子', y = ZHI.indexOf(yz);
    expect(calculatePalaceShensha(ZHI[(y - 3 + 12) % 12], yz, '寅', '甲', '甲', '寅', '子', 'female').includes('勾神'), '阳女勾=−3').toBe(true);
    expect(calculatePalaceShensha(ZHI[(y + 3) % 12], yz, '寅', '甲', '甲', '寅', '子', 'female').includes('绞杀'), '阳女绞=+3').toBe(true);
  });
});

describe('B924: 宫层 ↔ lib 三面一致（提供 gender 时）', () => {
  const pairs: Array<[string, string]> = [['勾神', 'x055'], ['绞杀', 'x056']];
  for (const [name, id] of pairs) {
    it(`${name}(${id})：12 年支 × 2 性别 × 12 时支 全等对拍`, () => {
      for (const yz of ZHI) {
        const yg = YANG_GAN.includes('甲') && ZHI.indexOf(yz) % 2 === 0 ? '甲' : '乙';
        for (const g of ['male', 'female'] as const) {
          for (const z of ZHI) {
            const a = calculatePalaceShensha(z, yz, '寅', '甲', yg, '寅', '子', g).includes(name);
            const r = calcShensha({
              yearGan: yg, yearZhi: yz, monthGan: '丙', monthZhi: '寅',
              dayGan: '甲', dayZhi: '寅', hourGan: '甲', hourZhi: z, gender: g,
            } as ShenshaCalcInput);
            const b = r.some((x) => x.id === id && x.trigger.includes('时柱'));
            expect(a, `${name} 年${yz} ${g} 时${z}`).toBe(b);
          }
        }
      }
    });
  }
});

describe('B924: 向后兼容（未提供 gender → 驾前系默认）', () => {
  it('未传 gender 时维持 B613 驾前口径（勾+3/绞+9）', () => {
    for (const yz of ZHI) {
      const y = ZHI.indexOf(yz);
      expect(calculatePalaceShensha(ZHI[(y + 3) % 12], yz, '寅', '甲', '甲', '寅', '子').includes('勾神')).toBe(true);
      expect(calculatePalaceShensha(ZHI[(y + 9) % 12], yz, '寅', '甲', '甲', '寅', '子').includes('绞杀')).toBe(true);
    }
  });
});