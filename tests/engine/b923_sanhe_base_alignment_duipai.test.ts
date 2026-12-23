/**
 * B923 永久测试：三合局系宫层基准对齐（年支·日支）+ 灾煞宫层补建
 *
 * 背景：探针发现宫层（calculatePalaceShensha）对三合局系星**仅取年支**，而
 * shensha_lib（base 年支·日支）与柱层显示面均取「年支或日支」——宫层为孤例：
 *   华盖 928 / 亡神 867 / 劫杀 867 / 灾煞 452 / 天煞 348 / 地煞 308 / 岁煞 1212 /
 *   咸池 348 / 将星 928 / 驿马 739 处（12×12×12 扫描）双侧不一致（宫层-only=0，
 *   即宫层 ⊊ lib，漏显日支系命中）；且**灾煞在宫层完全缺失**（宫层-only=0 且
 *   lib 有命中）。
 *
 * 修复（B923）：宫层引入 `inSanhe(targets)` 辅助（三合组键 = 支序 % 4：
 *   0=申子辰 1=巳酉丑 2=寅午戌 3=亥卯未），8 星改双基准 + 补建灾煞；与宫层自身
 *   天乙/三刑/孤辰寡宿/羊刃/驿马 的双基准律一致（B640 一致性）。
 *
 * 等价对拍法（本测试）：宫层 palaceZhi=z 命中 ⇔ lib 结果中 **时柱 trigger** 含该星
 * （年/月/日柱固定，仅时柱承载 z）。
 */
import { describe, it, expect } from 'vitest';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';

const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');

/** (宫层名, lib id) 对 */
const PAIRS: Array<[string, string]> = [
  ['华盖', 'j015'], ['亡神', 'x025'], ['劫杀', 'x023'], ['灾煞', 'x024'],
  ['天煞', 'x096'], ['地煞', 'x097'], ['岁煞', 'x098'], ['咸池', 'n001'],
  ['将星', 'j014'], ['驿马', 'j012'],
];

function libHourHit(input: ShenshaCalcInput, id: string): boolean {
  return calcShensha(input).some((x) => x.id === id && x.trigger.includes('时柱'));
}

describe('B923: 三合局系 宫层 ↔ 计分 三面一致（年支·日支）', () => {
  for (const [palaceName, libId] of PAIRS) {
    it(`${palaceName}(${libId})：12 年支 × 12 日支 × 12 时支 全等对拍`, () => {
      let checked = 0;
      for (const yz of ZHI) {
        for (const dz of ZHI) {
          for (const z of ZHI) {
            const a = calculatePalaceShensha(z, yz, dz, '甲', '甲', '寅', '子').includes(palaceName);
            const b = libHourHit({
              yearGan: '甲', yearZhi: yz, monthGan: '丙', monthZhi: '寅',
              dayGan: '甲', dayZhi: dz, hourGan: '甲', hourZhi: z,
            }, libId);
            expect(a, `${palaceName} 年${yz} 日${dz} 时${z}: 宫层=${a} 计分=${b}`).toBe(b);
            checked++;
          }
        }
      }
      expect(checked).toBe(1728);
    });
  }
});

describe('B923: 灾煞宫层补建（原完全缺失）', () => {
  it('灾煞：申子辰→午、寅午戌→子、巳酉丑→卯、亥卯未→酉（宫层命中）', () => {
    const want: Array<[string, string]> = [['申', '午'], ['子', '午'], ['辰', '午'], ['寅', '子'], ['午', '子'], ['戌', '子'], ['巳', '卯'], ['酉', '卯'], ['丑', '卯'], ['亥', '酉'], ['卯', '酉'], ['未', '酉']];
    for (const [yz, pos] of want) {
      expect(calculatePalaceShensha(pos, yz, '寅', '甲', '甲', '寅', '子').includes('灾煞'), `${yz}年 灾煞@${pos}`).toBe(true);
    }
  });

  it('灾煞：日支系亦触发（双基准）', () => {
    // 年支 子（申子辰→午），日支 寅（寅午戌→子）：宫位 子 应由日支触发
    expect(calculatePalaceShensha('子', '子', '寅', '甲', '甲', '寅', '子').includes('灾煞')).toBe(true);
  });
});

describe('B923: 双基准源码静态锁（防回归单基准）', () => {
  it('宫层三合局系 8 星不再使用 yearZhi-only 条件', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf8');
    const lines = src.split('\n');
    // 宫层区间
    const start = lines.findIndex((l) => l.includes('export function calculatePalaceShensha('));
    const palace = lines.slice(start).join('\n');
    // 亡神/劫杀/天煞/地煞/岁煞/华盖/咸池/将星 应通过 inSanhe 判定
    for (const name of ['亡神', '劫杀', '天煞', '地煞', '岁煞', '华盖', '咸池', '将星', '灾煞']) {
      const re = new RegExp(`inSanhe\\(\\[[^\\]]*\\]\\)\\) list\\.push\\("${name}"\\)`);
      expect(re.test(palace), `${name} 应使用 inSanhe 双基准`).toBe(true);
    }
    // 辅助函数存在
    expect(palace).toContain('const inSanhe = ');
    expect(palace).toContain('sanheKey');
  });
});