/**
 * B980 永久测试：吞陷 / 天吏 / 月廉 补建（宫层有·目录缺条目）
 *
 * · **吞陷**（x141）＝年支→支组：三命 / 神峰 / 精纪三源歌诀（猪犬羊逢虎、马牛遇虎、
 *   鼠见犬来、猴逢犬难、龙来龙上…）。**有限实现**：蛇猴相会 / 兔赶蛇 / 牛到牛宫三句
 *   歧义**保持不臆造**（红线 4）⇒ 仅 9 键，**寅 / 卯 / 巳 三年支不判**（测试显式锁定该边界）。
 * · **天吏**（x142）＝正月起酉逆行四仲：协纪·历例「天吏者正月起酉逆行四仲」+ 曹震圭
 *   三合死气例（**B246**）。
 * · **月廉**（x143）＝正月起申顺数至生月：张果星宗·月廉歌「月廉正月起于申顺数至本生」+
 *   月建吉凶星例表（正申二酉三戌…腊未）（**B256**）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const TUNXIAN: Record<string, string[]> = {
  亥: ['寅'], 戌: ['寅'], 未: ['寅'], 午: ['寅'], 丑: ['寅'],
  子: ['戌'], 申: ['戌'], 酉: ['戌'], 辰: ['辰'],
};
const TIANLI: Record<string, string> = {
  寅: '酉', 卯: '午', 辰: '卯', 巳: '子', 午: '酉', 未: '午',
  申: '卯', 酉: '子', 戌: '酉', 亥: '午', 子: '卯', 丑: '子',
};
const YUEJIAN = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];

describe('B980 吞陷 / 天吏 / 月廉 补建', () => {
  it('lib 三条目齐备（分类 xiong / base 正确）', () => {
    const rows: Array<[string, string, string, string]> = [
      ['x141', '吞陷', 'custom:tunxian', '年支'],
      ['x142', '天吏', 'custom:tianli', '月支'],
      ['x143', '月廉', 'custom:yuelian', '月支'],
    ];
    for (const [id, name, method, base] of rows) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def, `${id} 应存在`).toBeDefined();
      expect([def.name, def.method, def.base, def.category]).toEqual([name, method, base, 'xiong']);
    }
  });

  it('吞陷：9 键命中判定；寅/卯/巳 三年支**不判**（歧义句不臆造，红线 4）', () => {
    for (const yz of BRANCHES) {
      const targets = TUNXIAN[yz] ?? [];
      for (const z of BRANCHES) {
        const hit = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: '辰',
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '吞陷' && r.trigger.includes('时柱'));
        expect(hit, `吞陷 年${yz} 支${z}`).toBe(targets.includes(z));
      }
      if (!TUNXIAN[yz]) {
        // 显式锁定「不判」边界
        expect(['寅', '卯', '巳']).toContain(yz);
      }
    }
  });

  it('天吏 / 月廉：12 月支逐位', () => {
    for (const mz of BRANCHES) {
      const hit = (target: string, name: string) => calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === name && r.trigger.includes('时柱'));
      expect(hit(TIANLI[mz], '天吏'), `天吏 月${mz} → ${TIANLI[mz]}`).toBe(true);
      const mIdx = YUEJIAN.indexOf(mz);
      expect(hit(BRANCHES[(8 + mIdx) % 12], '月廉'), `月廉 月${mz}`).toBe(true);
    }
  });

  it('三面对拍：宫层 ⇔ 计分库（三星，抽样）', () => {
    let checked = 0;
    for (const yz of ['子', '丑', '辰', '午']) {
      for (const mz of ['寅', '酉']) {
        for (const z of BRANCHES) {
          const palace = calculatePalaceShensha(z, yz, '子', '甲', '甲', mz, '戌');
          for (const star of ['吞陷', '天吏', '月廉'] as const) {
            const lib = calcShensha({
              yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
              dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
            }).some((r) => r.name === star && r.trigger.includes('时柱'));
            expect(palace.includes(star), `${star} 年${yz} 月${mz} 支${z}`).toBe(lib);
            checked++;
          }
        }
      }
    }
    expect(checked).toBe(4 * 2 * 12 * 3);
  });

  it('计数：total 353 / na 138 / 可算 215', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
    // 有限实现注记在案
    expect(SHENSHA_LIB.find((d) => d.id === 'x141')!.meaning).toContain('不臆造');
  });
});
