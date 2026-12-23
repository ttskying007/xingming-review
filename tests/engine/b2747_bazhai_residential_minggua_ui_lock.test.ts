/**
 * B2747 永久锁：residential 八宅命卦星盘分列+UI 对照
 *
 * 背景（B2742 差距）：bazhai_residential.calculateBazhai positions 仅宅卦星序
 * （BAZHAI_TABLE[houseGua]），personalGua 只用于 isMatched 判定——命宅不配时
 * UI 无命卦吉方可看。修复：BazhaiResult.mingGuaPositions 分列（同 DIRECTION_ORDER）；
 * FengshuiHomeLayoutPanel 宅卦盘下加命卦盘对照行（不配时提示优先取命卦吉方）。
 * 语证：《八宅明镜》以命卦起游年为主断（与 B2742 bazhai.ts 命卦星分布同源口径）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazhai } from '../../src/engine/fengshui/yang/bazhai_residential.ts';

describe('B2747 residential 八宅命卦星盘分列', () => {
  it('锁1：mingGuaPositions 契约——离命（1940 女）三吉方=东生气/东南天医/北延年', () => {
    const r = calculateBazhai('子', 1940, 'female');
    expect(r.personalGua).toBe('离');
    expect(r.mingGuaPositions).toBeDefined();
    const star = (d: string) => r.mingGuaPositions!.find((p) => p.direction === d)!.starName;
    expect(star('东')).toBe('生气');
    expect(star('东南')).toBe('天医');
    expect(star('北')).toBe('延年');
    expect(star('西')).toBe('五鬼');
    expect(star('西北')).toBe('绝命');
  });

  it('锁2：宅卦盘与命卦盘分列互不污染（坎宅：东南生气；离命：东生气——同序独立）', () => {
    const r = calculateBazhai('子', 1940, 'female');
    expect(r.positions.find((p) => p.direction === '东南')!.starName).toBe('生气'); // 坎宅
    expect(r.mingGuaPositions!.find((p) => p.direction === '东南')!.starName).toBe('天医'); // 离命
    expect(r.positions).toHaveLength(8);
    expect(r.mingGuaPositions).toHaveLength(8);
  });

  it('锁3：UI 对照行源码锚——FengshuiHomeLayoutPanel 命卦盘渲染+不配提示', () => {
    const s = readFileSync('src/components/panels/FengshuiHomeLayoutPanel.tsx', 'utf-8');
    expect(s).toContain('命卦{auspicious.bazhai.personalGua}（{auspicious.bazhai.personalType}）吉凶方位对照');
    expect(s).toContain('宅命不配，宜优先取命卦吉方');
    expect(s).toContain('mingGuaPositions.map');
  });

  it('锁4：引擎源码锚——BAZHAI_TABLE[personalGua] 双表+mingGuaPositions 返回', () => {
    const s = readFileSync('src/engine/fengshui/yang/bazhai_residential.ts', 'utf-8');
    expect(s).toContain('const mingStarNames = BAZHAI_TABLE[personalGua];');
    expect(s).toContain('mingGuaPositions,');
    expect(s).toContain('B2747：命卦游年星序');
  });
});
